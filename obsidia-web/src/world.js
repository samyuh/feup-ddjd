import { atmosphere, daylight } from './atmosphere'
import { impacts } from './combat'
import { landscape, surface } from './landscape'
import * as T from 'three'
import { terrain } from './collision'
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'

import hero from '../models/mc_animation.fbx?url'
import pet from '../models/companion_animation.fbx?url'
import spider from '../models/mobspider_animation_fire.fbx?url'
import boss from '../models/fire_boss_animation.fbx?url'
import { levels, colors, agathe, objective, ready } from './campaign'
import airSpider from '../models/mobspider_animation_air.fbx?url'
import airBoss from '../models/air_boss_animation.fbx?url'
const files = import.meta.glob(
  '../models/{Islands,items}/**/*.fbx',
  { query: '?url', import: 'default', eager: true },
)
const urls = Object.fromEntries(
  Object.entries(files).map(([k, v]) => [k.split('/').pop().slice(0, -4), v]),
)
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(57, 1, 0.045, 1100)
const renderer = new T.WebGLRenderer({ antialias: false })
renderer.shadowMap.enabled = true
renderer.shadowMap.type = T.PCFShadowMap
renderer.toneMapping = T.ACESFilmicToneMapping
renderer.toneMappingExposure = 1.04
document.body.prepend(renderer.domElement)
let ultra = false
export function resolution(use4K) {
  ultra = use4K
  resize()
}
function resize() {
  const scale = ultra
    ? 3840 / Math.max(innerWidth, innerHeight)
    : devicePixelRatio
  const limit = Math.min(
    renderer.capabilities.maxTextureSize,
    renderer
      .getContext()
      .getParameter(renderer.getContext().MAX_RENDERBUFFER_SIZE),
  )
  renderer.setDrawingBufferSize(
    innerWidth,
    innerHeight,
    Math.min(scale, limit / Math.max(innerWidth, innerHeight)),
  )
  renderer.domElement.style.width = '100%'
  renderer.domElement.style.height = '100%'
  camera.aspect = innerWidth / innerHeight
  camera.updateProjectionMatrix()
}
resize()
window.addEventListener('resize', resize)
const v = (...a) => new T.Vector3(...a)
const tex = new T.TextureLoader()
const [sky, stone, face, veins, panorama] = await Promise.all(
  [
    '/skylight.jpg',
    '/stone.jpg',
    '/maps/agathe.webp',
    '/maps/galena.webp',
    '/firmament.jpg',
  ].map((u) => tex.loadAsync(u)),
)
sky.colorSpace = T.SRGBColorSpace
sky.mapping = T.EquirectangularReflectionMapping
scene.environment = sky

panorama.colorSpace = T.SRGBColorSpace
panorama.wrapS = T.RepeatWrapping
// Sample the bake directly to retain its full resolution at the horizon.
const heavens = new T.Mesh(
  new T.SphereGeometry(1, 64, 32),
  new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    uniforms: { panorama: { value: panorama }, sunlight: { value: daylight } },
    vertexShader: `varying vec3 direction;
 void main(){
 direction=position;
 gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);
 gl_Position.z=gl_Position.w;
 }`,
    fragmentShader: `uniform sampler2D panorama;
 uniform vec3 sunlight;
 varying vec3 direction;
 void main(){
 vec3 d=normalize(direction);

 vec2 uv=vec2(atan(d.z,d.x)*.159154943+.5,asin(clamp(d.y,-1.,1.))*.318309886+.5);
 vec2 dx=dFdx(uv),dy=dFdy(uv);
 dx.x-=round(dx.x);
 dy.x-=round(dy.x);
 vec3 clouds=textureGrad(panorama,uv,dx,dy).rgb;
 float mu=max(dot(d,sunlight),0.);
 float disc=smoothstep(.99965,.99974,mu);
 vec3 glare=vec3(1.,.59,.23)*(disc*18.+pow(mu,540.)*2.+pow(mu,39.)*.64);
 gl_FragColor=vec4(clouds*(.55+clouds*clouds*1.1)+glare,1.);
 #include <colorspace_fragment>
 }`,
  }),
)
heavens.frustumCulled = false
scene.add(heavens)
scene.environmentIntensity = 0.25

stone.wrapS = stone.wrapT = T.RepeatWrapping
stone.anisotropy = 8
const sun = new T.DirectionalLight(0xffce88, 5.85)
sun.castShadow = true
Object.assign(sun.shadow.camera, {
  left: -25,
  right: 25,
  bottom: -25,
  top: 25,
  near: 1,
  far: 115,
})
sun.shadow.mapSize.set(4096, 4096)
sun.shadow.radius = 3.8
sun.shadow.normalBias = 0.016
sun.shadow.bias = -0.00009
scene.add(sun, sun.target, new T.HemisphereLight(0xc0caff, 0xbf8862, 0.48))
const render = atmosphere(renderer, camera, sun)
const manager = new T.LoadingManager()
// The FBXs are geometry and animation sources only. All displayed materials
// come from the browser texture set, so skip the legacy Unity texture loads.
class EmbeddedMaterial extends T.Loader {
  load() {
    return new T.Texture()
  }
}
manager.addHandler(/^\.(png|tga|jpg)$/i, new EmbeddedMaterial())
const cache = new Map()
function load(url) {
  if (!cache.has(url)) cache.set(url, new FBXLoader(manager).loadAsync(url))
  return cache.get(url)
}
let root, player, companion, grass, level
let solid = [],
  physics,
  rides = [],
  switches = [],
  foes = [],
  items = [],
  mixers = [],
  gates = [],
  blocks = [],
  effects = [],
  cores = []
const ray = new T.Raycaster()
const materials = new Map()
function material(name) {
  if (materials.has(name)) return materials.get(name)
  let m
  if (/crystal|obsidian|emission|passage|agate|galena/.test(name)) {
    const dark = /obsidian/.test(name)
    const c = dark
      ? 0x231c39
      : /air|active/.test(name)
        ? 0x44eaff
        : /fire/.test(name)
          ? 0xff5929
          : /switch/.test(name)
            ? 0xffcb62
            : /agate/.test(name)
              ? 0xffbeec
              : 0x7538d4
    m = new T.MeshPhysicalMaterial({
      color: c,
      roughness: dark ? 0.28 : 0.15,
      metalness: dark ? 0.62 : 0.35,
      clearcoat: 1,
      flatShading: true,
      emissive: c,
      emissiveIntensity: dark
        ? 0.06
        : /passage|active|switch/.test(name)
          ? 2
          : 0.24,
      envMapIntensity: 1.75,
      side: T.DoubleSide,
    })
    if (!dark) {
      m.onBeforeCompile = (shader) => {
        shader.uniforms.mineral = { value: stone }
        shader.vertexShader =
          'varying vec3 localPos;\n' +
          shader.vertexShader.replace(
            '#include <begin_vertex>',
            '#include <begin_vertex>\nlocalPos=position;',
          )
        shader.fragmentShader =
          'uniform sampler2D mineral; varying vec3 localPos;\n' +
          shader.fragmentShader.replace(
            '#include <opaque_fragment>',
            `
 vec2 cut=(localPos.xy+localPos.z*vec2(.43,.64))*.004;
 float n=texture2D(mineral,cut).r;
 float strata=texture2D(mineral,cut*.27+vec2(n*.19)).r;
 float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
 float vein=smoothstep(.19,.255,strata+n*.24);
 outgoingLight=outgoingLight*(.62+vein*.52)+diffuse*(rim*1.1+vein*.19)+vec3(.76,.71,1.)*(rim*.23+pow(vein,8.)*.035);
 #include <opaque_fragment>`,
          )
      }
    }
    if (name === 'crystal') {
      m.transparent = true
      m.opacity = 0.92
      m.emissiveIntensity = 0.1
      m.color.set(0x592f88)
      m.side = T.FrontSide
      m.roughness = 0.085
      m.metalness = 0.6
    }
    if (name === 'agate') {
      m.emissiveMap = face
      m.emissive.set(0xffdcff)
      m.emissiveIntensity = 4
    }
    if (name === 'galena') {
      m.emissiveMap = veins
      m.emissiveIntensity = 2.4
    }
  } else {
    m = surface(name)
  }
  materials.set(name, m)
  return m
}
async function model(
  name,
  p = [0, 0, 0],
  q = [0, 0, 0, 1],
  size = 1,
  distant = false,
) {
  const original = await load(urls[name])
  const group = clone(original)
  group.scale.multiplyScalar(0.01 * size)
  group.position.fromArray(p)
  group.quaternion.fromArray(q)
  group.traverse((o) => {
    if (!o.isMesh) return
    if (/col+ider|collision/i.test(o.name)) {
      o.visible = false
      return
    }
    const paint = (a) => material(a.name || 'stone')
    o.material = Array.isArray(o.material)
      ? o.material.map(paint)
      : paint(o.material)
    o.castShadow = o.receiveShadow = true
    if (distant) return
    if (o.name.includes('passage')) gates.push(o)
    if (/pure_|corrupted_|obsidian$/.test(o.name)) cores.push(o)
  })
  root.add(group)
  group.updateMatrixWorld(true)
  return group
}
// Analytic falloff is independent of render resolution.
function softSpot(shader) {
  shader.defines = { ...shader.defines, USE_UV: 1 }
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <map_fragment>',
    `
 float radius=length(vUv-.5)*2.;
 diffuseColor.a*=pow(max(1.-radius,0.),2.5);
 `,
  )
}
const contactGeometry = new T.PlaneGeometry(1, 1)
const contactMaterial = new T.MeshBasicMaterial({
  onBeforeCompile: softSpot,
  color: 0x100923,
  transparent: true,
  opacity: 0.81,
  depthWrite: false,
  polygonOffset: true,
  polygonOffsetFactor: -1,
})
function contact(size) {
  const patch = new T.Mesh(contactGeometry, contactMaterial)
  patch.rotation.x = -Math.PI / 2
  patch.scale.setScalar(size)
  root.add(patch)
  return patch
}
function shade(actor, x, y, z) {
  actor.patch.position.set(x, y + 0.028, z)
  actor.patch.visible = actor.m.visible && Number.isFinite(y)
}
const aura = new T.PointLight(0xb685ff, 1.4, 3)
scene.add(aura)

function glow(m, color, size) {
  const light = new T.Sprite(
    new T.SpriteMaterial({
      onBeforeCompile: softSpot,
      color,
      transparent: true,
      blending: T.AdditiveBlending,
      opacity: 0.38,
      depthWrite: false,
    }),
  )
  light.scale.set(size / m.scale.x, size / m.scale.y, 1)
  light.position.y = 15
  m.add(light)
}
async function actor(url, scale, p, paint) {
  const raw = await load(url),
    m = clone(raw)
  root.add(m)
  m.scale.setScalar(scale)
  m.position.fromArray(p)
  m.traverse((o) => {
    if (!o.isMesh) return
    o.frustumCulled = false
    o.castShadow = o.receiveShadow = true
    o.material = Array.isArray(o.material)
      ? o.material.map(paint)
      : paint(o.material)
  })
  const mixer = new T.AnimationMixer(m)
  mixers.push(mixer)
  let action
  function play(key, speed = 1) {
    const clip = raw.animations.find((c) => c.name.endsWith(key))
    if (!clip || action?.getClip() === clip) return
    action?.fadeOut(0.12)
    action = mixer.clipAction(clip).reset().fadeIn(0.12).play()
    action.timeScale = speed
  }
  play(url === pet ? 'float_slow' : '_idle')
  mixer.update(0.2)
  return { m, play, patch: contact(scale > 0.015 ? 5 : 1.55) }
}
function collision(group) {
  group.traverse((o) => {
    if (
      !o.isMesh ||
      !o.visible ||
      /passage|obsidian|pure_|corrupted_/.test(o.name)
    )
      return
    solid.push(o)
  })
}
function clear() {
  if (!root) return
  effects.forEach((f) => f.m.material.dispose())
  root.traverse((o) => {
    o.skeleton?.dispose()
    if (o.isSprite) o.material.dispose()
  })
  grass.dispose()
  scene.remove(root)
}
export async function build(s) {
  clear()
  root = new T.Group()
  scene.add(root)
  solid = []

  rides = []
  switches = []
  foes = []
  items = []
  mixers = []
  gates = []
  blocks = []
  effects = []
  cores = []
  level = levels[s.isle - 1]
  const pos = [s.x, s.y, s.z]
  const [island, g, a] = await Promise.all([
    model('island' + s.isle),
    actor(hero, 0.011, pos, (m) =>
      material(m.name.includes('obsidian') ? 'obsidian' : 'galena'),
    ),
    actor(pet, 0.014, s.companion ? pos : agathe, () => material('agate')),
  ])
  grass = await landscape(root, island, s.isle)
  player = g
  companion = a
  if (s.companion)
    companion.m.position.set(
      s.x - Math.cos(s.yaw) * 1.12,
      s.y + 1.35,
      s.z + Math.sin(s.yaw) * 1.12,
    )
  glow(a.m, 0x936aca, 0.78)
  collision(island)
  solid.push(...grass.colliders)
  // Keep the surrounding island silhouettes at their Unity world offsets.
  await Promise.all(
    levels.map(async (l, index) => {
      if (l === level) return
      const d = l.offset.map(
        (n, j) => (n - level.offset[j]) * (j === 2 ? -1 : 1),
      )
      const far = await model('island' + (index + 1), d, [0, 0, 0, 1], 1, true)
      far.traverse((o) => {
        if (o.isMesh) {
          o.castShadow = false
          o.receiveShadow = false
        }
      })
    }),
  )
  await Promise.all(
    level.props.map(async (prop) => {
      const { name, p, q, size, path } = prop
      const group = await model(name, p, q, size)
      if (name.includes('switch')) {
        switches[level.plates.findIndex((row) => row[0] === p[0])] = group
      }
      if (path || name === 'elevation_platform') {
        const end = p.slice()
        end[1] += 7
        rides.push({ group, path: path || [p, end], lift: !path, t: 0 })
      }
      if (name.startsWith('puzzle') && size === 1)
        blocks[
          s.blocks.length
            ? level.props
                .filter((b) => b.name.startsWith('puzzle') && b.size === 1)
                .indexOf(prop)
            : 0
        ] = group
      if (!name.startsWith('puzzle') || size === 1) collision(group)
    }),
  )
  await Promise.all(
    s.foes.map(async (e) => {
      const air = s.isle > 3
      const obj = await actor(
        e.boss ? (air ? airBoss : boss) : air ? airSpider : spider,
        e.boss ? 0.016 : 0.009,
        [e.x, e.y, e.z],
        (m) =>
          material(
            m.name.includes('obsidian')
              ? 'obsidian'
              : air
                ? 'air_crystal'
                : 'fire_crystal',
          ),
      )
      foes.push({ e, ...obj })
    }),
  )
  await Promise.all(
    s.items.map(async (item) => {
      const [type, ...pos] = item
      const m = await model(
        { Health: 'healing', Crystal: 'mana', Scroll: 'scroll', Map: 'map' }[
          type
        ],
        pos,
      )
      items.push({ m, item })
    }),
  )
  root.updateMatrixWorld(true)
  physics = terrain(solid, [...rides.map((r) => r.group), ...blocks])
  for (const gate of gates) {
    const pos = new T.Box3().setFromObject(gate).getCenter(v())
    gate.userData.next = Object.entries(level.portals).find(
      ([, p]) => pos.distanceTo(v(...p)) < 4,
    )?.[0]
  }
}
export const floor = (x, y, z) => physics.floor(x, y, z)
export const movePlayer = (s, p, dx, dz, dt) => physics.move(s, p, dx, dz, dt)
export function platform(s, dt) {
  for (let ride of rides) {
    const { path, group, lift } = ride
    const pos = group.position
    const on =
      Math.hypot(pos.x - s.x, pos.z - s.z) < 1.86 &&
      Math.abs(s.y - pos.y - 0.4) < 0.66
    ride.t = lift
      ? T.MathUtils.clamp(ride.t + (on ? 1 : -1) * dt * 0.42, 0, 1)
      : ride.t + (dt * 2.7) / v(...path[0]).distanceTo(v(...path[1]))
    const next = v(...path[0]).lerp(
      v(...path[1]),
      1 - Math.abs(1 - (ride.t % 2)),
    )
    if (on) {
      s.x += next.x - pos.x
      s.z += next.z - pos.z
      s.y += next.y - pos.y
    }
    pos.copy(next)
    group.updateMatrixWorld(true)
  }
}
const ring = new T.TorusGeometry(1, 0.018, 6, 56)
const warningInk = new T.MeshBasicMaterial({
  color: 0xff522d,
  transparent: true,
  opacity: 0.88,
  depthWrite: false,
})
const shard = new T.OctahedronGeometry(0.12)
export function bolt(target, color, from) {
  const m = new T.Mesh(shard, new T.MeshBasicMaterial({ color }))
  if (from) m.position.set(from.x, from.y + 1.25, from.z)
  else m.position.copy(companion.m.position)
  root.add(m)
  effects.push({ m, t: 0.16, target })
}
export function canSee(from, to) {
  const start = v(from.x, from.y + 1.1, from.z)
  const delta = v(to.x, to.y + (to.boss ? 2 : 1.1), to.z).sub(start)
  ray.far = delta.length() - 0.08
  ray.set(start, delta.normalize())
  return !ray.intersectObjects(solid, false).length
}
export function aimed(s) {
  let best = 0.13,
    chosen
  for (const e of s.foes) {
    if (e.hp <= 0 || Math.hypot(s.x - e.x, s.z - e.z) > 32) continue
    const pt = v(e.x, e.y + (e.boss ? 2.45 : 0.95), e.z).project(camera)
    const error = Math.hypot(pt.x * camera.aspect, pt.y) / (e.boss ? 1.8 : 1)
    if (pt.z < 1 && pt.z > 0 && error < best && canSee(s, e)) {
      chosen = e
      best = error
    }
  }
  return chosen
}
function telegraph(actor) {
  const { e } = actor
  if (actor.warning && (!e.target || e.hp <= 0)) {
    root.remove(actor.warning)
    actor.warning = null
  }
  if (!e.target || e.hp <= 0) return
  if (!actor.warning) {
    actor.warning = new T.Group()
    for (const point of impacts(e.target)) {
      const outline = new T.Mesh(ring, warningInk)
      outline.position.set(point.x, point.y + 0.1, point.z)
      outline.rotation.x = -Math.PI / 2
      outline.scale.setScalar(point.r)
      outline.add(new T.Mesh(ring, warningInk))
      actor.warning.add(outline)
    }
    root.add(actor.warning)
  }
  const progress = 1 - e.wait / (e.target.duration || 1.05)
  for (const marker of actor.warning.children)
    marker.children[0].scale.setScalar(0.1 + 0.9 * progress)
}
function look(s, aim) {
  const pivot = v(s.x, s.y + 1.42, s.z)
  const dir = v(Math.sin(s.yaw), 0, Math.cos(s.yaw))
  const back = dir.multiplyScalar(-Math.cos(s.pitch))
  back.y = Math.sin(s.pitch)
  const right = v(-Math.cos(s.yaw), 0, Math.sin(s.yaw))
  const delta = back
    .multiplyScalar(aim ? 2.45 : 4.7)
    .addScaledVector(right, aim ? 0.66 : 0.43)
  ray.set(pivot, delta.clone().normalize())
  ray.far = delta.length()
  delta.setLength(physics.clearance(pivot, delta))
  // Hide the entrance arch and its luminous surface only while they are behind Galena.
  function occludes(mesh) {
    const center = (mesh.userData.archCenter ??= new T.Box3()
      .setFromObject(mesh)
      .getCenter(v()))
    const along = center.clone().sub(pivot).dot(ray.ray.direction)
    return (
      (along > 0.1 &&
        along < ray.far + 1 &&
        ray.ray.distanceToPoint(center) < 2.8) ||
      ray.intersectObject(mesh, false).length > 0
    )
  }
  for (const mesh of solid)
    if (mesh.name.includes('portal')) mesh.visible = !occludes(mesh)
  for (const gate of gates)
    if (gate.visible && occludes(gate)) gate.visible = false
  camera.position.copy(pivot).add(delta)
  // The shoulder offset must not reverse the camera when it retracts against a wall.
  camera.lookAt(
    camera.position
      .clone()
      .add(
        v(
          Math.sin(s.yaw) * Math.cos(s.pitch),
          -Math.sin(s.pitch),
          Math.cos(s.yaw) * Math.cos(s.pitch),
        ),
      ),
  )
  player.m.visible = delta.length() > 0.85
  camera.updateMatrixWorld()
}
const lateral = v()
  .crossVectors(daylight, v(0, 1, 0))
  .normalize()
const shadowAxes = [lateral, v().crossVectors(daylight, lateral)]
function lighting(s) {
  // Snap the shadow projection on the sun's axes to suppress shimmering
  // on fine blades and leaves while walking.
  const target = sun.target.position.set(s.x, s.y, s.z)
  const texel = 50 / sun.shadow.mapSize.x
  for (const axis of shadowAxes) {
    const value = target.dot(axis)
    target.addScaledVector(axis, Math.round(value / texel) * texel - value)
  }
  sun.position.copy(sun.target.position).addScaledVector(daylight, 56)
}
export function draw(s, dt, t, p) {
  lighting(s)

  for (const mix of mixers) mix.update(dt)
  player.m.position.set(s.x, s.y, s.z)
  // The FBX walk cycle and attack reach face local -Z.
  player.m.rotation.y = p.angle + Math.PI
  player.play(
    p.dash > 0
      ? '_dodge'
      : p.attack > 0
        ? p.motion
        : p.air
          ? '05_falling'
          : p.run
            ? '_run'
            : p.walk
              ? '_walk'
              : '18_idle',
    p.dash > 0 ? 3.5 : p.attack > 0 ? 2 : p.run ? 1.35 : 1,
  )
  if (s.companion) {
    const to = v(
      s.x - Math.cos(s.yaw) * 1.12,
      s.y + 1.35 + Math.sin(t * 2.5) * 0.11,
      s.z + Math.sin(s.yaw) * 1.12,
    )
    const origin = v(s.x, s.y + 1.35, s.z)
    const travel = companion.m.position
      .clone()
      .lerp(to, Math.min(1, dt * 6))
      .sub(origin)
    travel.setLength(physics.clearance(origin, travel, 0.26))
    companion.m.position.copy(origin).add(travel)
    companion.m.rotation.y = s.yaw + Math.PI + Math.sin(t) * 0.5
  } else companion.m.position.y = agathe[1] + Math.sin(t * 2) * 0.12
  grass.update(t, s)
  material('galena').color.set(colors[s.spell])
  material('galena').emissive.set(colors[s.spell])
  material('agate').color.set(colors[s.spell])
  switches.forEach((g, i) =>
    g.traverse((m) => {
      if (m.isMesh && m.name === 'top' && s.pads[i])
        m.material = material('active_crystal')
    }),
  )
  blocks.forEach((m, i) => {
    m.position.fromArray(s.blocks[i])
    m.updateMatrixWorld(true)
  })
  for (const m of gates)
    m.visible = !!m.userData.next && (+m.userData.next < s.isle || ready(s))
  for (const m of cores)
    m.visible = m.name.startsWith('pure_') ? s.purified : !s.purified
  for (const { m, item } of items) {
    m.visible = s.items.includes(item)
    m.rotation.y = t
    m.position.y = item[2] + 0.3 + 0.12 * Math.sin(t * 2)
  }
  look(s, p.aim)
  shade(player, s.x, p.air ? floor(s.x, s.y, s.z) : s.y, s.z)
  const orb = companion.m.position
  shade(companion, orb.x, floor(orb.x, orb.y, orb.z), orb.z)
  aura.position.copy(orb)
  aura.color.set(colors[s.spell])
  const reticle = document.querySelector('#reticle')
  reticle.hidden = !p.aim
  if (p.aim) {
    reticle.style.setProperty('--diameter', 44 - 36 * p.focus + 'px')
    reticle.classList.toggle('locked', !!aimed(s))
  }
  let labels = ''
  for (const actor of foes) {
    const { e, m, play } = actor
    telegraph(actor)
    m.visible = e.hp > 0 || e.death > 0
    shade(actor, e.x, e.y, e.z)
    if (!m.visible) continue
    m.position.set(e.x, e.y, e.z)
    m.rotation.y = Math.atan2(s.x - e.x, s.z - e.z)
    const preparing = e.target && e.wait > 0.25
    const action =
      e.hp <= 0
        ? '_dying'
        : e.stun > 0
          ? '_idle'
          : e.flash > 0
            ? e.boss
              ? 'hit_react'
              : 'attack_react'
            : preparing
              ? e.boss
                ? 'attack_heavy'
                : 'attack_light'
              : e.engaged
                ? '_run'
                : '_idle'
    play(action, preparing ? 1 / (e.target.duration || 1) : 1)
    m.rotation.x = e.target
      ? -0.22 * (1 - e.wait / (e.target.duration || 1))
      : e.stun > 0
        ? 0.25
        : 0
    if (e.hp <= 0) continue
    if (e.engaged && !e.boss) {
      const a = v(e.x, e.y + (e.boss ? 5 : 1.9), e.z).project(camera)
      if (a.z < 1 && a.z > 0)
        labels +=
          '<b style="left:calc(' +
          50 * (a.x + 1) +
          '% - 24px);top:' +
          50 * (1 - a.y) +
          '%;width:' +
          (48 * e.hp) / e.max +
          'px"></b>'
    }
  }
  const [, target] = objective(s)
  if (target && !p.aim && !s.foes.some((e) => e.hp > 0 && e.engaged)) {
    const a = v(...target)
    a.y += 1.38
    a.project(camera)
    const x =
      a.z > 1 ? (a.x > 0 ? 5 : 95) : T.MathUtils.clamp(50 * (1 + a.x), 5, 95)
    const y = a.z > 1 ? 55 : T.MathUtils.clamp(50 * (1 - a.y), 21, 78)
    labels +=
      '<span style="left:' +
      x +
      '%;top:' +
      y +
      '%">◆ ' +
      Math.round(v(s.x, s.y, s.z).distanceTo(v(...target))) +
      ' m</span>'
  }
  document.querySelector('#markers').innerHTML = labels
  effects = effects.filter((f) => {
    f.t -= dt
    if (f.t <= 0) {
      root.remove(f.m)
      f.m.material.dispose()
      return false
    }
    f.m.position.lerp(
      v(f.target.x, f.target.y + (f.target.boss ? 2 : 1), f.target.z),
      Math.min(1, dt / f.t),
    )

    return true
  })
  render(scene)
}
