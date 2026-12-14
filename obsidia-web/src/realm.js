import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Small uninhabited satellites beyond the six playable islands. Each one is
// built in a local frame with +Z toward the centre of the current level.
const pi = Math.PI
const outposts = [
  // bearing, range, rise, scale, great crystal
  [-2.46, 91, 41, 0.93, true],
  [-2.82, 128, 6, 0.45],
  [-1.77, 105, 19, 0.32],
  [-1.28, 156, -18, 0.93, true],
  [-0.84, 113, 17, 0.47],
  [-0.44, 127, -6, 0.23],
  [0.03, 128, 23, 0.66],
  [0.62, 110, -12, 0.82, true],
  [1.01, 156, 15, 0.34],
  [1.51, 118, 20, 0.71],
  [1.86, 123, -26, 0.46],
  [2.26, 111, 12, 0.87, true],
  [2.8, 142, -6, 0.28],
  [3.09, 141, 14, 0.62],
]

const waterVertex = `
varying vec2 stream;
uniform float time;
void main(){
 stream=uv;
 float fall=1.-uv.y;
 vec3 p=position;
 p.x+=fall*fall*(.56+.21*sin(time+position.y*.7));
 p.z+=fall*.12*sin(time*1.6-position.y);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`
const waterFragment = `
varying vec2 stream;
uniform float time;
void main(){
 float u=stream.x*6.2831853;
 float v=sqrt(max(0.,1.-stream.y))-.56*time;
 float ribbon=sin(9.*u+v*16.)*.15+sin(5.*u-v*23.)*.21;
 float mist=smoothstep(.03,.85,stream.y);
 gl_FragColor=vec4(vec3(.6,.65,1.36)*(.73+ribbon+.15*sin(u*3.)),mist*(.73+ribbon));
}`

export function realm(root) {
  let seed = 217
  const random = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296
  const rocks = [],
    gems = [],
    falls = []
  const frame = new T.Matrix4()
  const V = (...xyz) => new T.Vector3(...xyz)
  function place(g, x, y, z, color, roll = 0, batch = rocks) {
    if (g.index) g = g.toNonIndexed()
    const c = new T.Color(color).multiplyScalar(0.74 + 0.52 * random())
    const colors = new Float32Array(g.attributes.position.count * 3)
    for (let i = 0; i < colors.length; i += 3) c.toArray(colors, i)
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    g.rotateZ(roll).translate(x, y, z).applyMatrix4(frame)
    batch.push(g)
  }
  const stone = 0xbfa393,
    cliff = 0x554575
  function pillar(x, z, h) {
    place(new T.CylinderGeometry(0.48, 0.62, h, 9), x, h * 0.5, z, stone)
    for (const y of [0.5, h - 0.5, h])
      place(new T.CylinderGeometry(0.91, 0.8, 0.44, 8), x, y, z, stone)
  }
  function spire(x, z, rise, r, tilt) {
    const g = new T.CylinderGeometry(r * 0.71, r, rise, 6, 1)
    g.rotateY(0.42)
    place(g, x, rise * 0.14, z, 0x9642df, tilt, gems)
    const top = rise * 0.5 + r * 1.27
    const tip = new T.ConeGeometry(r * 0.71, 2.54 * r, 6).rotateY(0.42)
    place(
      tip,
      x - top * Math.sin(tilt),
      rise * 0.14 + top * Math.cos(tilt),
      z,
      0xd18aff,
      tilt,
      gems,
    )
  }
  function spring(x, z, drop) {
    for (let n = 0; n < 5; n++) {
      const r = n === 0 ? 0.81 : 0.13 + 0.2 * random()
      const length = drop * (1 - random() * 0.33)
      const g = new T.CylinderGeometry(r, r * 0.68, length, 7, 18, true)
      const pos = g.attributes.position
      for (let i = 0; i < pos.count; i++) {
        const d = 0.5 - pos.getY(i) / length
        pos.setZ(i, pos.getZ(i) + 2.4 * (1 - Math.exp(-14 * d)) + 1.2 * d)
      }
      place(
        g,
        x + (n ? random() * 2 - 1 : 0),
        0.63 - 0.5 * length,
        z,
        0xffffff,
        0,
        falls,
      )
    }
  }
  for (const [angle, distance, rise, size, crystal] of outposts) {
    frame.makeRotationY(angle + pi).scale(V(size, size, size))
    frame.setPosition(
      distance * Math.sin(angle),
      rise,
      distance * Math.cos(angle),
    )
    place(
      new T.CylinderGeometry(16, 6.1, 14, 13).scale(1, 1, 0.65),
      0,
      -7.12,
      0,
      cliff,
    )
    place(
      new T.CylinderGeometry(16, 16.3, 0.83, 13).scale(1, 1, 0.65),
      0,
      -0.52,
      0,
      0x87904a,
    )
    for (let j = 0; j < 52; j++) {
      const a = (j * 2 * pi) / 52
      const x = 15.4 * Math.cos(a),
        z = 9.7 * Math.sin(a)
      const r = 1.2 + random() * 2.2,
        h = 2 + random() ** 2 * 19
      place(
        new T.CylinderGeometry(r, 0.08, h, 5),
        x,
        -h * 0.5 - 0.25,
        z,
        cliff,
        (random() - 0.5) * 0.24,
      )
      place(
        new T.IcosahedronGeometry(1, 0).scale(r, 1 + random(), r),
        x,
        -1.02,
        z,
        random() > 0.5 ? 0x94a043 : 0x626e32,
      )
      const l = h * 0.51 + random() * 6
      place(
        new T.CylinderGeometry(0.19, 0.035, l, 4),
        x * 1.16,
        -l * 0.5,
        z * 1.26,
        0x60602c,
      )
      if (random() < 0.26) {
        const cypress = 1.6 + random() * 4.6
        place(
          new T.IcosahedronGeometry(1, 1).scale(0.52, cypress * 0.5, 0.51),
          x,
          cypress * 0.47,
          z,
          0x39402e,
        )
      }
    }
    for (const z of [-3.6, 3.6]) {
      for (let j = -3; j <= 3; j++) {
        if (crystal && j < 0 && j > -3 && z > 0) continue
        const h = j > 0 ? 7.2 : 3 + random() * 3
        pillar(j * 4, z, h)
        if (j > 1) {
          const arch = new T.TorusGeometry(2, 0.4, 6, 11, pi)
          place(arch, j * 4 - 2, h - 0.1, z, stone)
        }
      }
    }
    if (crystal) {
      spire(-1, -0.8, 28, 3.9, -0.69)
      spire(-5, 0.4, 13, 1.56, -0.39)
    }
    if (size > 0.42) {
      spring(5, 12.1, 23)
      spring(-9.4, 9.3, 17)
    }
  }
  const time = { value: 0 }
  const meshes = []
  function batch(parts, material) {
    const mesh = new T.Mesh(mergeGeometries(parts), material)
    meshes.push(mesh)
    root.add(mesh)
  }
  batch(
    rocks,
    new T.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
  )
  const quartz = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.14,
    metalness: 0.44,
    flatShading: true,
    emissive: 0x380693,
    emissiveIntensity: 0.74,
  })
  quartz.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
    float fresnel=1.-abs(dot(normal,normalize(vViewPosition)));
    outgoingLight+=diffuseColor.rgb*(.18+fresnel*fresnel*2.7)+vec3(.39,.21,.65)*pow(fresnel,5.);
    #include <opaque_fragment>`,
    )
  }
  batch(gems, quartz)
  batch(
    falls,
    new T.ShaderMaterial({
      vertexShader: waterVertex,
      fragmentShader: waterFragment,
      uniforms: { time },
      transparent: true,
      depthWrite: false,
    }),
  )
  return {
    update(t) {
      time.value = t
    },
    setHeight(height) {
      for (const mesh of meshes) mesh.position.y = height
    },
  }
}
