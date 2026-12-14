import { ruins } from './ruins'
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

import { maps } from './textures'
const layers = await maps(
  'crown',
  'fern',
  'tuft',
  'poppy',
  'pine',
  'ivy',
  'oats',
  'bramble',
)
const V = (...a) => new T.Vector3(...a)
const up = V(0, 1, 0)
const pi = Math.PI
// Trees grow on the original grass surface, away from switches and landings.
const stands = [
  [
    [17, 8, 1.08],
    [12, -3, 1.65],
    [17, 0.85, 1.35],
    [23, -4, 1.52],
    [21, -11, 1.5, true],
    [17, -17, 1.1, true],
    [19, -16, 0.71, true],
    [12, -21, 1.37, true],
    [9, -22, 0.85, true],
    [5, -11, 0.82, true],
    [-13, -18, 1.13, true],
    [-23, -14, 0.95, true],
    [-12, 6, 1.38, true],

    [19, 15, 0.63],
    [-24, 9, 0.94],
    [-17, 20, 1.3],
    [-21, -11, 0.7],
    [-7, -23, 1.12],
    [4, 24, 0.82],
  ],
  [
    [28, -16, 1.08],
    [23, -27, 0.92],
    [19, -11, 0.78],
    [-10, -10, 1.22],
    [-22, -15, 0.82],
    [14, 25, 1.26],
    [-6, 21, 1],
    [-32, -32, 1.2],
    [11, -43, 0.74],
    [-15, 45, 0.8],
  ],
  [
    [23, -15, 0.84],
    [13, -22, 0.68],
    [-19, 15, 0.92],
    [-20, -10, 0.8],
    [-1, -23, 0.63],
  ],
  [
    [-14, 10, 1.35],
    [-13, -11, 1.15],
    [15, -3, 1.25],
    [8, 13, 0.83],
    [-3, 18, 0.73],
    [2, -17, 0.92],
  ],
  [
    [-21, -28, 0.96],
    [-10, -27, 1.13],
    [4, -23, 0.87],
    [18, -12, 1.12],
    [39, -14, 0.85],
    [26, 12, 1.2],
    [8, 18, 0.9],
    [-27, 3, 1.12],
  ],
  [
    [27, 10, 1.03],
    [25, -12, 1.24],
    [4, -18, 1.1],
    [12, 16, 1.05],
    [-35, 18, 0.73],
    [-20, -20, 1.17],
    [-12, 23, 0.9],
  ],
]
const canopies = [0x999851, 0xe29d3f, 0xcd5825, 0xa6c675, 0x98b552, 0xca8951]

function plantBatch(kind, instances, wind) {
  const geo = new T.PlaneGeometry(1, 1, 2, 2)
  const foliage = layers[kind]
  const uv = geo.attributes.uv
  for (let i = 0; i < uv.count; i++) {
    const y = kind === 5 ? 1 - uv.getY(i) : uv.getY(i)
    uv.setXY(i, 0.012 + uv.getX(i) * 0.976, 0.012 + y * 0.976)
  }
  const m = new T.MeshLambertMaterial({
    side: T.DoubleSide,
    map: foliage,
    alphaTest: 0.31,
    alphaToCoverage: true,
  })
  const depth = new T.MeshDepthMaterial({
    side: T.DoubleSide,
    depthPacking: T.RGBADepthPacking,
    map: foliage,
    alphaTest: 0.31,
  })
  for (const mat of [m, depth]) {
    mat.customProgramCacheKey = () => (kind < 4 ? 'leaf' : 'wild')
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.wind = wind
      shader.vertexShader =
        'uniform float wind; varying float edge;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
  vec3 transformed=position;
  edge=position.y+.5;
  float sway=wind*1.6+instanceMatrix[3].x*.62+instanceMatrix[3].z*.82;
  transformed.x+=.057*edge*edge*sin(sway);
  transformed.z+=.14*position.x*position.x+edge*edge*.075*cos(sway*.85);`,
        )
      shader.fragmentShader = 'varying float edge;\n' + shader.fragmentShader
      if (kind < 4)
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <alphatest_fragment>',
          `
 vec4 leafSample=texture2D(map,vMapUv);
 float chroma=max(leafSample.r,leafSample.g)-leafSample.b;
 if(chroma<.043||leafSample.b>.29||edge<.009)discard;
 #include <alphatest_fragment>`,
        )
      if (mat === m) {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <lights_lambert_pars_fragment>',
          T.ShaderChunk.lights_lambert_pars_fragment.replace(
            'saturate( dot( geometryNormal, directLight.direction ) )',
            '(.27+.66*abs(dot(geometryNormal,directLight.direction)))',
          ),
        )
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
 outgoingLight=(outgoingLight*.86+diffuseColor.rgb*.097)*(.34+.78*edge);
 #include <opaque_fragment>`,
        )
      }
    }
  }
  const mesh = new T.InstancedMesh(geo, m, instances.length)
  mesh.customDepthMaterial = depth
  instances.forEach(({ matrix, color }, j) => {
    mesh.setMatrixAt(j, matrix)
    mesh.setColorAt(j, color)
  })
  mesh.receiveShadow = true
  mesh.castShadow = kind < 2 || kind === 4 || kind === 5 || kind === 7
  return mesh
}

export function grove(group, isle, anchors, wind, stone, island) {
  let seed = isle * 8891
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const batches = layers.map(() => []),
    wood = [],
    trunks = [],
    pebbles = []
  const transform = new T.Object3D()
  function card(kind, base, size, heading, tilt, tint, width = 1) {
    transform.position.copy(base)
    transform.rotation.set(tilt, heading, 0, 'YXZ')
    if (kind === 4) transform.rotateY(Math.sin(heading * 31) * 1.1)
    transform.scale.set(width * size, size, size)
    transform.translateY(size * 0.465)
    transform.updateMatrix()
    batches[kind].push({
      matrix: transform.matrix.clone(),
      color: tint.clone().multiplyScalar(0.68 + 0.5 * random()),
    })
  }
  function limb(a, b, r, tip) {
    const delta = b.clone().sub(a)
    const g = new T.CylinderGeometry(
      tip,
      r,
      delta.length() + tip * 0.44,
      r > 0.25 ? 14 : 7,
      2,
      true,
    )
    const pos = g.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const rough = 1 + 0.1 * Math.sin(pos.getX(i) * 27 + pos.getY(i) * 13)
      pos.setXYZ(i, pos.getX(i) * rough, pos.getY(i), pos.getZ(i) * rough)
    }
    g.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(up, delta.normalize()),
    )
    const center = a.clone().lerp(b, 0.5)
    g.translate(center.x, center.y, center.z)
    wood.push(g)
    if (r > 0.18 && b.y - a.y > 0.7) trunks.push(g)
  }
  function tree(start, scale, pine) {
    const tint = new T.Color(canopies[isle - 1]).lerp(
      new T.Color(0xe4b765),
      random() * 0.32,
    )
    const yaw = random() * pi * 2
    const growth = (p, a, r, h) =>
      p.clone().addScaledVector(V(Math.cos(a) * r, h, Math.sin(a) * r), scale)
    let p = growth(start, 0, 0, -0.25)
    for (let j = 0; j < 7; j++) {
      const a = yaw + j * 2.39
      limb(
        growth(p, a, 0, 0.7),
        growth(p, a, 1.14, 0.12),
        0.18 * scale,
        0.042 * scale,
      )
    }
    if (pine) {
      const peak = growth(p, yaw, 0.76, 10.8)
      limb(p, peak, 0.32 * scale, 0.024 * scale)
      const needles = new T.Color(0xa6b29a).multiplyScalar(1 + random())
      for (let j = 0; j < 31; j++) {
        const h = (j + 0.5 * random()) / 31
        const base = p.clone().lerp(peak, 0.11 + 0.89 * h)
        const reach =
          (0.46 + 1.94 * Math.pow(1 - h, 0.69)) * (0.64 + 0.5 * random())
        for (let k = 0; k < 4; k++) {
          const a = yaw + j * 2.39 + k * 1.57
          const tilt = 1.65 - 1.18 * h + random() * 0.74
          card(4, base, reach * scale, a, tilt, needles, 0.66 + random() * 0.22)
          if (k === 1 || k === 3)
            card(
              4,
              base,
              reach * 0.88 * scale,
              a + 0.16,
              tilt - 0.67,
              needles,
              0.77,
            )
        }
      }
      return
    }
    for (let j = 0; j < 6; j++) {
      const next = growth(p, yaw + j * 0.86, 0.23 + random() * 0.34, 1.02)
      limb(p, next, scale * (0.41 - 0.055 * j), scale * (0.35 - 0.055 * j))
      p = next
      if (j < 1) continue
      for (let k = 0; k < 3; k++) {
        const heading = yaw + (j * 3 + k) * 2.399
        const b = growth(
          p,
          heading,
          (0.96 + random() * 0.76) * (1.36 - j * 0.15),
          0.62 + random() * 0.67,
        )
        limb(p, b, scale * 0.139, scale * 0.071)
        for (let l = 0; l < 4; l++) {
          const a = heading + (l - 1.5) * 0.81
          const end = growth(
            b,
            a,
            0.52 + random() * 0.86,
            0.24 + random() * 0.74,
          )
          limb(b, end, scale * 0.071, scale * 0.018)
          for (let n = 0; n < 4; n++)
            card(
              0,
              end,
              (1.14 + random() * 1.02) * scale,
              a + n * 2.39,
              0.53 + random() * 1.74,
              tint,
              1.18,
            )
        }
      }
    }
  }
  for (const [x, z, h, pine] of stands[isle - 1]) {
    let best = 2.8,
      point
    for (let j = 0; j < anchors.length; j += 3) {
      const dx = x - anchors[j] / 100,
        dz = z - anchors[j + 2] / 100,
        d = dx * dx + dz * dz
      if (d < best && anchors[j + 1] > 4300) {
        point = V(anchors[j] / 100, anchors[j + 1] / 100, anchors[j + 2] / 100)
        best = d
      }
    }
    if (point) {
      tree(point, h, pine ?? (isle !== 1 && random() < 0.52))
      for (let j = 0; j < 15; j++) {
        const a = j * 2.399
        const base = point
          .clone()
          .add(
            V(Math.cos(a), -0.14, Math.sin(a)).multiplyScalar(0.52 + random()),
          )
        card(
          7,
          base,
          0.65 + random() * 0.88,
          a + 1.57,
          0.14,
          new T.Color(0xdac29d),
          1.31,
        )
      }
    }
  }
  for (let j = 0; j < anchors.length; j += 3) {
    const x = anchors[j] / 100,
      y = anchors[j + 1] / 100,
      z = anchors[j + 2] / 100
    if (y < 42) continue
    const a = random() * pi
    const base = V(x, y - 0.04, z)
    const patch =
      Math.sin(x * 0.88) + Math.cos(z * 1.42) + Math.sin(z - x * 0.46)
    const n = random()
    if (n < 0.16) {
      const kind = patch > 1.64 ? 1 : patch < -1.79 ? 3 : n < 0.11 ? 6 : 2
      const size =
        kind === 1
          ? 0.44 + random() * 0.51
          : kind === 3
            ? 0.21 + random() * 0.23
            : 0.33 + random() * 0.3
      const tint = new T.Color(
        kind === 1
          ? 0x9faa78
          : kind === 3
            ? 0x964832
            : kind === 6
              ? 0xd5cc92
              : canopies[isle - 1],
      )
      card(kind, base, size, a, 0.16, tint, kind === 1 ? 1.32 : 1)
      card(kind, base, size, a + pi * 0.5, -0.17, tint)
    } else if (n < 0.218) {
      transform.position.copy(base)
      const r = 0.035 + Math.pow(random(), 3) * 0.33
      transform.scale.set(r * 1.48, r * 0.8, r)
      transform.rotation.set(0.28, a, 0.16)
      transform.updateMatrix()
      pebbles.push(transform.matrix.clone())
    }
  }
  for (const g of wood) {
    const { position } = g.attributes
    if (
      position.getY(0) - position.getY(position.count - 1) < 0.75 ||
      random() > 0.56
    )
      continue
    const start = V().fromBufferAttribute(position, 0)
    if (start.y < 44) continue
    card(
      5,
      start,
      0.72 + 1.38 * random(),
      random() * 6.28,
      3.04,
      new T.Color(0xa6a571),
      0.45,
    )
  }
  const walls = ruins(group, island, isle, stone, card, random)
  const colliders = walls ? [walls] : []
  if (isle === 1) {
    // Weathered outcrops along the broken outer edge of the first island.
    const ledges = []
    for (const [x, z, r] of [
      [23.87, 0.78, 1.02],
      [23.4, -3.6, 1.23],
      [22, -11.8, 1.65],
      [13.2, -2.8, 1.6],
      [15.4, 1.48, 1.35],
      [9.1, -21.5, 1.49],
    ]) {
      for (let i = 0; i < 6; i++) {
        const g = new T.IcosahedronGeometry(1, 2)
        const pos = g.attributes.position
        for (let j = 0; j < pos.count; j++) {
          const u = pos.getX(j),
            v = pos.getY(j),
            w = pos.getZ(j)
          const bump =
            1 +
            0.13 * Math.cos(u * 6 + v * 1.5 + w * 2) +
            0.066 * Math.cos(w * 9 + v * 5)
          pos.setXYZ(
            j,
            u * bump + 0.24 * v,
            Math.sign(v) * Math.pow(Math.abs(v), 0.64) * bump,
            w * bump,
          )
        }
        const size = r * (i === 0 ? 1 : 0.3 + 0.48 * random())
        g.scale(size * 0.91, size * 0.71, size * 1.24)
        g.rotateY(random() * pi)
        const base = V(
          x + Math.sin(i * 2.39) * r,
          51.92,
          z + Math.cos(i * 2.39) * r,
        )
        if (!i) base.z = z
        g.translate(base.x, base.y, base.z)
        g.computeVertexNormals()
        ledges.push(g)
        card(
          7,
          base,
          0.88 + random() * 0.66,
          i,
          0.42,
          new T.Color(0xdbaf8c),
          1.35,
        )
      }
    }
    const ridge = new T.Mesh(mergeGeometries(ledges), stone)
    ridge.castShadow = ridge.receiveShadow = true
    group.add(ridge)
    colliders.push(ridge)
  }
  batches.forEach((batch, i) => {
    if (batch.length) group.add(plantBatch(i, batch, wind))
  })
  const stones = new T.InstancedMesh(
    new T.DodecahedronGeometry(1, 0),
    stone,
    pebbles.length,
  )
  pebbles.forEach((matrix, j) => stones.setMatrixAt(j, matrix))
  stones.castShadow = stones.receiveShadow = true
  group.add(stones)
  if (wood.length) {
    const bark = new T.MeshStandardMaterial({
      color: 0xe0c899,
      roughness: 0.94,
      map: stone.map,
      bumpMap: stone.map,
      bumpScale: 0.086,
    })
    bark.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <uv_vertex>',
        `#include <uv_vertex>
 vMapUv=uv*vec2(1.48,.46);
 vBumpMapUv=vMapUv;`,
      )
    }
    const trees = new T.Mesh(mergeGeometries(wood), bark)
    trees.castShadow = trees.receiveShadow = true
    group.add(trees)
  }
  if (!trunks.length) return colliders
  const collider = new T.Mesh(mergeGeometries(trunks))
  collider.visible = false
  group.add(collider)
  return [...colliders, collider]
}
