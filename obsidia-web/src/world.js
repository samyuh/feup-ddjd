import { atmosphere, daylight } from './atmosphere'
import { shrine } from './ritual'
import { shuttle, advance, ease } from './travel'
import { table, boardLabels } from './table'
import { isPiece } from './board'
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
import {
  levels,
  colors,
  tint,
  lanterns,
  agathe,
  objective,
  ready,
} from './campaign'
import airSpider from '../models/mobspider_animation_air.fbx?url'
import airBoss from '../models/air_boss_animation.fbx?url'
const files = import.meta.glob('../models/{Islands,items}/**/*.fbx', {
  query: '?url',
  import: 'default',
  eager: true,
})
const urls = Object.fromEntries(
  Object.entries(files).map(([k, v]) => [k.split('/').pop().slice(0, -4), v]),
)
const scene = new T.Scene(),
  camera = new T.PerspectiveCamera(57, 1, 0.045, 1100)
const renderer = new T.WebGLRenderer({ antialias: false })
renderer.localClippingEnabled = true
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
let root, player, companion, grass, level, boardView, altar, ritual
let solid = [],
  physics,
  rides = [],
  switches = [],
  foes = [],
  items = [],
  mixers = [],
  gates = [],
  blocks = [],
  lamps = [],
  skins = [],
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
    if (o.name.endsWith('_obsidian')) skins.push(o)
    if (/^(pure|corrupted)(_|$)/.test(o.name)) cores.push(o)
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
    if (!clip) return
    if (action?.getClip() === clip) {
      action.timeScale = speed
      return
    }
    action?.fadeOut(0.12)
    action = mixer.clipAction(clip).reset().fadeIn(0.12).play()
    if (
      /dying|attack|jump_up|landing|dodge|pickup|hit_react|08_block|meteor|call_minions/.test(
        key,
      )
    ) {
      action.setLoop(T.LoopOnce, 1)
      action.clampWhenFinished = true
    }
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
      /passage|obsidian|^(pure|corrupted)(_|$)/.test(o.name)
    )
      return
    solid.push(o)
  })
}
function clear() {
  if (!root) return
  bursts.forEach((f) => f.m.material.dispose())
  bursts.length = 0

  root.traverse((o) => {
    o.skeleton?.dispose()
    if (o.geometry === missileGeometry) o.material.dispose()
    if (o.isSprite) o.material.dispose()
  })
  ritual?.dispose()
  ritual = null
  boardView?.dispose()
  boardView = altar = null
  camera.zoom = 1
  camera.updateProjectionMatrix()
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
  lamps = []
  skins = []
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
  if (s.isle === 5) boardView = table(root, island)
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
        if (!path) {
          const base = group.getObjectByName('base')
          if (base) {
            root.attach(base)
            collision(base)
          }
        }
        const ride = shuttle(path || [p, end], !path)
        group.position.fromArray(ride.path[0])
        rides.push({ group, ...ride })
      }
      if (isPiece(prop))
        blocks[level.props.filter(isPiece).indexOf(prop)] = group
      if (/^(air|fire)_hub/.test(name)) {
        altar = group.position.clone()
        const clip = group.animations.find((a) => a.name.endsWith('01_float'))
        if (clip) {
          const mixer = new T.AnimationMixer(group)
          mixers.push(mixer)
          mixer.clipAction(clip).play()
        }
      }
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
  syncBlocks(s)
  if (altar) ritual = shrine(root, altar, cores, s.isle === 3 ? 1 : 2, physics)
  material('galena').color.set(tint(s))
  material('galena').emissive.set(colors[s.spell])
  if (s.isle === 4) {
    lamps = lanterns.map((pos) => {
      const lamp = new T.Group()
      const crystal = new T.Mesh(lampGeometry, material('galena'))
      crystal.scale.set(0.52, 0.9, 0.52)
      const frame = new T.Mesh(lampFrame, material('obsidian'))
      const light = new T.PointLight(0xff9a52, 0, 5)
      lamp.add(crystal, frame, light)
      lamp.position.fromArray(pos)
      root.add(lamp)
      return { lamp, crystal, frame, light }
    })
  }
  for (const gate of gates) {
    const pos = new T.Box3().setFromObject(gate).getCenter(v())
    gate.userData.next = Object.entries(level.portals).find(
      ([, p]) => pos.distanceTo(v(...p)) < 4,
    )?.[0]
  }
}
export const floor = (x, y, z) => physics.floor(x, y, z)
function riding(s, p) {
  return !p.air && rides.find((r) => physics.supports(r.group, s))
}
export function movePlayer(s, p, dx, dz, dt) {
  physics.move(s, p, dx, dz, dt)
  // Recheck after collision resolution so a landing cannot save a floating checkpoint.
  p.ride = riding(s, p)
}
export function syncBlocks(s) {
  blocks.forEach((m, i) => {
    m.position.fromArray(s.blocks[i])
    m.updateMatrixWorld(true)
  })
}
export function platform(s, dt, p) {
  p.ride = riding(s, p)
  if (!p.ride && !p.air) p.driftX = p.driftZ = 0
  for (const ride of rides) {
    const { path, group } = ride
    const on = p.ride === ride
    advance(ride, dt, on)
    const pos = group.position
    const u = ease(ride.t)
    const next = v(...path[0]).lerp(v(...path[1]), u)
    next.y += 4 * u * (1 - u) * ride.arch
    if (on && dt > 0) {
      p.driftX = (next.x - pos.x) / dt
      p.driftZ = (next.z - pos.z) / dt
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
const lampGeometry = new T.OctahedronGeometry(1),
  lampFrame = new T.TorusGeometry(0.79, 0.055, 8, 36)
const rippleGeometry = new T.TorusGeometry(1, 0.024, 7, 72)
const missileGeometry = new T.OctahedronGeometry(0.15)
const bursts = []
export function ripple(pos, color, size, duration = 0.42) {
  const m = new T.Mesh(
    rippleGeometry,
    new T.MeshBasicMaterial({
      color,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  )
  m.position.set(pos.x, pos.y + 0.13, pos.z)
  m.rotation.x = -Math.PI / 2
  root.add(m)
  bursts.push({ m, size, duration, t: 0 })
}
function updateRipples(dt) {
  for (let i = bursts.length - 1; i >= 0; i--) {
    const f = bursts[i]
    f.t += dt / f.duration
    f.m.scale.setScalar(f.size * (1 - (1 - f.t) ** 3))
    f.m.material.opacity = Math.max(0, 1 - f.t)
    if (f.t >= 1) {
      f.m.removeFromParent()
      f.m.material.dispose()
      bursts.splice(i, 1)
    }
  }
}
function targetPoint(e) {
  return v(e.x, e.y + (e.boss ? 2.12 : 0.9), e.z)
}
function traceShot(s, origin, dir, range) {
  let distance = physics.trace(origin, dir, range),
    foe = null
  const path = new T.Ray(origin, dir)
  if (s.isle === 4 && s.scroll)
    for (const [i, pos] of lanterns.entries()) {
      if (s.lit[i]) continue
      const hit = path.intersectSphere(new T.Sphere(v(...pos), 0.85), v())
      if (hit && hit.distanceTo(origin) < distance) {
        distance = hit.distanceTo(origin)
        foe = { lantern: i }
      }
    }
  for (const e of s.foes) {
    if (e.hp <= 0) continue
    const sphere = new T.Sphere(targetPoint(e), e.boss ? 1.96 : 0.78)
    const hit = path.intersectSphere(sphere, v())
    if (sphere.containsPoint(origin)) {
      distance = 0
      foe = e
      break
    }
    if (hit && hit.distanceTo(origin) < distance) {
      distance = hit.distanceTo(origin)
      foe = e
    }
  }
  return { distance, foe }
}
export function shoot(s, p, shot, target) {
  const dir = camera.getWorldDirection(v())
  const point = target
    ? targetPoint(target)
    : camera.position
        .clone()
        .addScaledVector(dir, traceShot(s, camera.position, dir, 65).distance)
  const m = new T.Mesh(
    missileGeometry,
    new T.MeshBasicMaterial({
      color: new T.Color(shot.color).multiplyScalar(5),
    }),
  )
  m.position.copy(companion.m.position)
  dir.subVectors(point, m.position).normalize()
  m.lookAt(point)
  m.scale.set(1, 1, shot.critical ? 4 : 2.4)
  m.add(new T.PointLight(shot.color, 2, 2))
  root.add(m)
  p.shots.push({ m, dir, shot, left: 65 })
}
export function fly(s, p, dt, hit) {
  p.shots = p.shots.filter((f) => {
    const length = Math.min(f.left, dt * (f.shot.critical ? 47 : 35))
    const { distance, foe } = traceShot(s, f.m.position, f.dir, length)
    f.m.position.addScaledVector(f.dir, distance)
    f.left -= distance
    if (!foe && distance === length && f.left > 0) return true
    if (f.left > 0) {
      ripple(f.m.position, f.shot.color, f.shot.critical ? 1.7 : 0.72, 0.26)
      hit(f.shot, foe, f.m.position)
    }
    f.m.removeFromParent()
    f.m.material.dispose()
    return false
  })
}

export function canSee(from, to) {
  const start = v(from.x, from.y + 1.1, from.z)
  const delta = v(to.x, to.y + (to.boss ? 2 : 1.1), to.z).sub(start)
  const reach = delta.length() - 0.08
  return reach <= 0 || physics.trace(start, delta.normalize(), reach) >= reach
}
export function aimed(s) {
  return traceShot(s, camera.position, camera.getWorldDirection(v()), 65).foe
}
const overhead = new T.IcosahedronGeometry(0.55, 0)
const winds = new T.TorusGeometry(1, 0.025, 6, 40, Math.PI * 1.42)
const iceInk = new T.MeshBasicMaterial({
  color: 0x75edff,
  transparent: true,
  opacity: 0.94,
  depthWrite: false,
})
const magma = new T.MeshStandardMaterial({
  color: 0x5b2015,
  flatShading: true,
  emissive: 0xff4a11,
  emissiveIntensity: 1.75,
})
function telegraph(actor, s) {
  const { e } = actor
  if (actor.warning && (actor.marked !== e.target || e.hp <= 0)) {
    root.remove(actor.warning)
    actor.warning = null
  }
  if (!e.target || e.hp <= 0) return
  const fire = s.isle < 4
  if (!actor.warning) {
    actor.marked = e.target
    actor.warning = new T.Group()
    const ink = fire ? warningInk : iceInk
    for (const point of impacts(e.target)) {
      const outline = new T.Mesh(ring, ink)
      outline.position.set(point.x, point.y + 0.11, point.z)
      outline.rotation.x = -Math.PI / 2
      outline.scale.setScalar(point.r)
      outline.add(new T.Mesh(ring, ink))
      if (e.boss) {
        const trail = new T.Mesh(fire ? overhead : winds, fire ? magma : iceInk)
        outline.add(trail)
      }
      actor.warning.add(outline)
    }
    root.add(actor.warning)
  }
  const progress = 1 - e.wait / e.target.duration
  for (const marker of actor.warning.children) {
    marker.children[0].scale.setScalar(0.08 + 0.92 * progress)
    const trail = marker.children[1]
    if (!trail) continue
    trail.rotation.z = progress * 10
    trail.position.z = fire ? 5 * (1 - progress ** 2) : 1.5 * (1 - progress)
    if (fire) {
      trail.rotation.x = progress * 4
      trail.scale.setScalar(0.5)
    } else trail.scale.setScalar(0.44 + 0.56 * progress)
  }
}
function look(s, aim, battle = 0) {
  const pivot = v(s.x, s.y + 1.42 + battle * 0.48, s.z)
  const dir = v(Math.sin(s.yaw), 0, Math.cos(s.yaw))
  const back = dir.multiplyScalar(-Math.cos(s.pitch))
  back.y = Math.sin(s.pitch)
  const right = v(-Math.cos(s.yaw), 0, Math.sin(s.yaw))
  const delta = back
    .multiplyScalar(aim ? 2.45 : 4.7 + battle * 1.35)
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
  for (const skin of skins)
    skin.visible = !s.purified && !ray.intersectObject(skin, false).length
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
  const combat = s.foes.some((e) => e.hp > 0 && e.engaged && e.boss)
  const desiredFov = p.aim ? 48 : combat && !p.ritual ? 66 : 57
  const gap = desiredFov - camera.fov
  if (Math.abs(gap) > 0.01) {
    camera.fov += gap * (1 - Math.exp(-dt * 6))
    camera.updateProjectionMatrix()
  }
  lighting(s)
  updateRipples(dt)

  for (const mix of mixers) mix.update(dt)
  player.m.position.set(s.x, s.y, s.z)
  // The FBX walk cycle and attack reach face local -Z.
  const heading = p.angle + Math.PI - player.m.rotation.y
  player.m.rotation.y +=
    Math.atan2(Math.sin(heading), Math.cos(heading)) *
    (p.dash > 0 || p.attack > 0 || !p.shown ? 1 : 1 - Math.exp(-dt * 20))
  p.shown = true
  const motion = p.ritual
    ? '14_regen'
    : p.dash > 0
      ? '_dodge'
      : p.attack > 0
        ? p.motion
        : p.hurt > 0
          ? 'hit_react'
          : p.air
            ? p.vy > 0
              ? '04_jump_up'
              : '05_falling'
            : p.heal > 0
              ? '15_heal'
              : p.pickup > 0
                ? '12_pickup'
                : p.run
                  ? '_run'
                  : p.walk
                    ? '_walk'
                    : p.landing > 0
                      ? '06_landing'
                      : p.aim || p.shield > 0
                        ? '08_block'
                        : s.foes.some((e) => e.hp > 0 && e.engaged)
                          ? '18_idle_combat'
                          : '18_idle'
  player.play(
    motion,
    p.ritual
      ? 0.75
      : p.dash > 0
        ? 2.45
        : p.attack > 0
          ? [3.18, 4.4, 3.3][p.combo]
          : p.hurt > 0
            ? 3
            : p.pickup > 0
              ? 4
              : p.heal > 0
                ? 1.87
                : p.run
                  ? 1.35
                  : 1,
  )
  companion.play(
    p.ritual
      ? '05_tornado'
      : p.channel > 0
        ? ['03_obsidian', '04_fire', '05_tornado'][s.spell]
        : p.run || p.aim
          ? '02_float_fast'
          : '01_float_slow',
    p.channel > 0 ? 2.2 : 1,
  )
  if (s.companion) {
    const to = v(
      s.x - Math.cos(s.yaw) * 1.12,
      s.y + 1.35 + Math.sin(t * 2.5) * 0.11,
      s.z + Math.sin(s.yaw) * 1.12,
    )
    const origin = v(s.x, s.y + 1.35, s.z)
    if (companion.m.position.distanceTo(origin) > 4)
      companion.m.position.copy(to)
    const travel = companion.m.position
      .clone()
      .lerp(to, Math.min(1, dt * 6))
      .sub(origin)
    travel.setLength(physics.clearance(origin, travel, 0.26))
    companion.m.position.copy(origin).add(travel)
    companion.m.rotation.y = s.yaw + Math.PI + Math.sin(t) * 0.5
  } else companion.m.position.y = agathe[1] + Math.sin(t * 2) * 0.12
  grass.update(t, s)
  const ore = material('galena')
  const hue = new T.Color(colors[s.spell])
  ore.color.lerp(new T.Color(tint(s)), 1 - Math.exp(-dt * 6))
  ore.emissive.lerp(hue, 1 - Math.exp(-dt * 13))
  ore.emissiveIntensity =
    2.4 +
    (p.tuning > 0 ? 4 * Math.sin((Math.PI * p.tuning) / 0.56) : 0) +
    (p.shield > 0 ? 1.4 : 0)
  material('agate').color.copy(hue)
  switches.forEach((g, i) =>
    g.traverse((m) => {
      if (m.isMesh && m.name === 'top' && s.pads[i])
        m.material = material('active_crystal')
    }),
  )
  for (const m of gates)
    m.visible = !!m.userData.next && (+m.userData.next < s.isle || ready(s))
  for (const { m, item } of items) {
    m.visible = s.items.includes(item)
    m.rotation.y = t
    m.position.y = item[2] + 0.3 + 0.12 * Math.sin(t * 2)
  }
  lamps.forEach(({ lamp, crystal, frame, light }, i) => {
    lamp.visible = s.scroll
    frame.rotation.y = (i ? -0.72 : 0.72) + Math.sin(t * 0.6) * 0.23
    crystal.rotation.y = t
    crystal.position.y = Math.sin(t * 2) * 0.11
    crystal.material = material(s.lit[i] ? 'fire_emission' : 'switch_emission')
    light.intensity = s.lit[i] ? 17 : 2
  })
  const widen = combat && !p.aim && !p.ritual ? 1 : 0
  p.battleView ??= 0
  p.battleView += (widen - p.battleView) * (1 - Math.exp(-dt * 5))
  look(s, p.aim, p.battleView)
  if (boardView) {
    boardView.view(camera, p.board)
    for (const ride of rides) ride.group.visible = !p.board.open
    if (p.board.open) {
      player.m.visible = companion.m.visible = false
      boardLabels(document.querySelector('#board'), camera, p.board, s.blocks)
    } else companion.m.visible = true
  }
  if (p.ritual) for (const skin of skins) skin.visible = false
  ritual?.animate(s, p, camera, player, companion)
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
    telegraph(actor, s)
    m.visible = e.hp > 0 || e.death > 0
    shade(actor, e.x, e.y, e.z)
    if (!m.visible) continue
    m.position.set(e.x, e.y, e.z)
    const facing = e.target ? e.heading : Math.atan2(s.x - e.x, s.z - e.z)
    const turn = facing - m.rotation.y
    if (e.hp > 0)
      m.rotation.y +=
        Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-dt * 7))
    const action =
      e.hp <= 0
        ? '_dying'
        : e.stun > 0
          ? e.boss
            ? 'hit_react'
            : 'attack_react'
          : e.roar > 0
            ? 'call_minions'
            : e.target
              ? {
                  slam: 'attack_heavy',
                  bite: 'attack_light',
                  gale: 'attack_medium',
                  meteor: 'meteor_shower',
                  vortex: 'call_minions',
                  quake: 'attack_heavy',
                }[e.target.kind]
              : e.moving
                ? e.boss && !e.enraged
                  ? 'walk_cycle'
                  : '_run'
                : e.engaged
                  ? '_idle_combat'
                  : '_idle'
    play(
      action,
      e.target
        ? (e.target.kind === 'meteor' ? 2.3 : 1.25) / e.target.duration
        : e.roar > 0
          ? 1.35
          : 1,
    )
    const lean = e.target
      ? -0.13 * Math.sin((Math.PI * e.wait) / e.target.duration)
      : e.stun > 0
        ? 0.23
        : 0
    m.rotation.x += (lean - m.rotation.x) * (1 - Math.exp(-dt * 11))
    m.scale.setScalar(
      (e.boss ? 0.016 : 0.009) * (1 + (0.045 * (e.flash || 0)) / 0.13),
    )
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
    a.y += s.isle === 4 && s.scroll && !s.lit.every(Boolean) ? 1.05 : 1.38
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
  render(scene)
}
