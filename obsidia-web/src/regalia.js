import * as T from 'three'
import { cuts } from './facets'

// Rigid stones mounted on the bind pose, in the original FBX centimetres.
// Stagger the facets around each girdle to catch different reflections.
function cut(profile, n = 6) {
  const verts = []
  const point = (k, i) => {
    const [y, r, turn = 0] = profile[k],
      a = (2 * Math.PI * i) / n + turn
    return [r * Math.cos(a), y, r * Math.sin(a)]
  }
  for (let k = 1; k < profile.length; k++)
    for (let i = 0; i < n; i++) {
      const a = point(k - 1, i),
        b = point(k, i),
        c = point(k, i + 1),
        d = point(k - 1, i + 1)
      if (profile[k][1]) verts.push(...a, ...b, ...c)
      if (profile[k - 1][1]) verts.push(...a, ...c, ...d)
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(verts, 3))
  g.computeVertexNormals()
  cuts(g)
  return g
}
const lance = cut([
  [-1, 0],
  [0.22, 0.91],
  [0.54, 1, 0.31],
  [0.92, 0.47],
  [1, 0],
])
const jewel = cut(
  [
    [-1, 0],
    [-0.04, 1],
    [0.08, 0.97],
    [0.66, 0.44, 0.38],
    [1, 0],
  ],
  4,
)
const globe = new T.IcosahedronGeometry(1, 2)
cuts(globe)
const seam = new T.TorusGeometry(1, 0.044, 8, 64)
const light = new T.MeshBasicMaterial({ color: new T.Color(4, 2.4, 4) })
const gold = new T.MeshStandardMaterial({
  color: 0xffbc62,
  metalness: 0.78,
  roughness: 0.22,
  emissive: 0x552204,
})
function glass() {
  const mat = new T.MeshPhysicalMaterial({
    color: 0xa653ff,
    roughness: 0.115,
    metalness: 0.39,
    clearcoat: 1,
    flatShading: true,
    envMapIntensity: 2.1,
  })
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'attribute vec3 cutDistance; varying vec3 facets; varying vec3 gem;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nfacets=cutDistance;gem=position;',
      )
    shader.fragmentShader =
      'varying vec3 facets; varying vec3 gem;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
   vec3 pixel=facets/max(fwidth(facets),vec3(.00001));
   float edge=1.-smoothstep(.0,1.35,min(pixel.x,min(pixel.y,pixel.z)));
   float rim=1.-abs(dot(normal,normalize(vViewPosition)));
   float split=pow(abs(dot(normal,normalize(vec3(.58,.4,.7)))),5.);
   float glow=pow(abs(gem.y),3.)+pow(rim,2.)+.38*split;
   vec3 tint=mix(diffuse*1.65,vec3(1.,.75,.39),smoothstep(.4,.96,normal.y+normal.x*.4));
   outgoingLight=outgoingLight*.37+diffuse*(.055+glow*.84)+tint*(edge*(.15+glow)+.52*pow(rim,4.));
   #include <opaque_fragment>`,
      )
  }
  return mat
}
const ore = glass(),
  orb = glass(),
  black = glass()
black.color.set(0x261337)
black.metalness = 0.8
export function colorStones(color, hue) {
  ore.color.copy(color)
  orb.color.copy(hue)
}
export function regalia(model, pet) {
  model.traverse((o) => {
    if (o.isSkinnedMesh) o.visible = false
  })
  model.updateMatrixWorld(true)
  function mount(name, geo, mat, x, y, z, w, h, d, roll = 0) {
    const piece = new T.Mesh(geo, mat)
    piece.castShadow = piece.receiveShadow = true
    piece.position.set(x, y, z)
    piece.scale.set(w, h, d)
    piece.rotation.z = roll
    model.getObjectByName(name).attach(piece)
    return piece
  }
  if (pet) {
    mount('body', globe, orb, 0, 17, 0, 17, 16, 16)
    const belt = mount('body', seam, light, 0, 17, 0, 17, 16, 14)
    // Rotate in bind space before attaching the equatorial ring.
    model.attach(belt)
    belt.rotation.set(Math.PI / 2, 0, 0)
    model.getObjectByName('body').attach(belt)
    for (const sign of [-1, 1]) {
      const ear = sign > 0 ? 'earL' : 'earR'
      mount(ear, jewel, orb, sign * 12, 29, 1, 5, 9, 4, -sign * 0.61)
      mount(ear, jewel, light, sign * 13, 30, 3, 1.15, 5, 1, -sign * 0.61)
    }
    return
  }
  mount('head', jewel, ore, 0, 147, 8, 15, 15, 16)
  mount('head', jewel, light, 0, 147, 23, 1.2, 2, 1)
  mount('main_body', lance, black, 0, 101, 2, 14, 24, 16)
  mount('main_body', jewel, ore, 0, 83, 1, 11, 12, 10)
  for (const sign of [-1, 1]) {
    const side = sign < 0 ? 'L' : 'R'
    mount('main_body', lance, ore, sign * 10, 107, 6, 4.4, 16, 7, -sign * 0.25)
    mount('main_body', lance, gold, sign * 8, 114, 14, 1.1, 10, 1, sign * 0.77)
    mount('main_thigh' + side, lance, black, sign * 15, 69, 0, 10, 25, 11)
    mount(
      'main_thigh' + side,
      lance,
      ore,
      sign * 21,
      69,
      4,
      4,
      19,
      6,
      -sign * 0.07,
    )
    mount('main_shin' + side, lance, ore, sign * 13, 19, 0, 7.6, 19, 8)
    mount('main_shin' + side, jewel, black, sign * 13, 30, 4, 7, 9, 7)
    const arm = sign < 0 ? 'main_armL' : 'armR'
    mount(
      arm,
      lance,
      black,
      sign * 31,
      128,
      0,
      7.2,
      15,
      8,
      (sign * Math.PI) / 2,
    )
    mount(arm, jewel, ore, sign * 26, 131, 3, 7, 11, 8, sign * 1.32)
    const hand = sign < 0 ? 'main_forearmL' : 'armR'
    mount(
      hand,
      lance,
      black,
      sign * (sign < 0 ? 63 : 68),
      128,
      1,
      7,
      sign < 0 ? 16 : 23,
      8,
      (sign * Math.PI) / 2,
    )
    mount(hand, lance, ore, sign * 62, 132, 5, 2.4, 15, 3, (sign * Math.PI) / 2)
    mount(
      hand,
      jewel,
      gold,
      sign * 51,
      128,
      1,
      7.6,
      3,
      8.6,
      (sign * Math.PI) / 2,
    )
  }
  return mount('main_body', jewel, gold, 11, 87, 13, 3, 6, 3)
}
