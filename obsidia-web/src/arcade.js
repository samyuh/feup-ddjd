import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// The gate faces down the old road. Model the mouldings in its local XY plane.
export function arcade(group, island, stone, plant, random) {
  const pi = Math.PI
  const frame = new T.Matrix4()
    .makeRotationY(0.89)
    .setPosition(21.48, 54.32, 0.96)
  const world = (x, y, z) => new T.Vector3(x, y, z).applyMatrix4(frame)
  const blocks = [],
    trim = [],
    paving = []
  const ivy = new T.Color(0xbddb78)
  const add = (g, x, y, z, batch = blocks) => {
    if (g.index) g = g.toNonIndexed()
    batch.push(g.translate(x, y, z).applyMatrix4(frame))
  }
  function trail(x, y, z, h) {
    plant(
      'ivy',
      world(x, y, z),
      h,
      random() * pi * 2,
      pi - 0.09,
      ivy,
      0.4 + random() * 0.32,
    )
  }
  function moulding(points, radius) {
    const curve = new T.CatmullRomCurve3(
      points.map(([x, y, z]) => new T.Vector3(x, y, z)),
    )
    add(new T.TubeGeometry(curve, points.length * 2, radius, 6), 0, 0, 0, trim)
  }
  for (const sign of [-1, 1]) {
    const x = sign * 5.04
    for (let j = 0; j < 5; j++)
      add(new RoundedBoxGeometry(1.75, 1, 1.67, 1, 0.04), x, -j - 0.48, 0)
    for (const z of [-1, 1]) {
      for (const edge of [-1, 1]) {
        const u = x + edge * 0.57
        add(new T.CylinderGeometry(0.331, 0.364, 3.8, 14), u, -2, z * 0.85)
        for (const [y, r, h] of [
          [-0.12, 0.49, 0.35],
          [-0.38, 0.43, 0.12],
          [-0.56, 0.37, 0.09],
          [-1.85, 0.424, 0.13],
          [-2.05, 0.51, 0.22],
        ]) {
          add(new T.CylinderGeometry(r, r - 0.024, h, 16), u, y, z * 0.85, trim)
        }
        for (const flip of [-1, 1]) {
          const points = []
          for (let i = 0; i <= 28; i++) {
            const a = (i / 28) * 2 * pi
            points.push([
              u + flip * Math.sin(a) * 0.194,
              -0.59 - i * 0.044,
              z * (1.17 - 0.047 * Math.sin(a) ** 2),
            ])
          }
          moulding(points, 0.034)
        }
        for (let j = 0; j < 3; j++)
          trail(
            u + random() - 0.5,
            0.2 + random() * 0.16,
            z * 1.22,
            random() * 1.84 + 0.5,
          )
      }
    }
    for (const [y, w, h] of [
      [0.02, 2.4, 0.29],
      [-0.24, 2.13, 0.17],
      [-1.96, 2.14, 0.28],
      [-2.23, 2.47, 0.34],
    ]) {
      add(new RoundedBoxGeometry(w, h, w + 0.28, 1, 0.04), x, y, 0)
    }
    for (let j = 0; j < 13; j++) {
      const z = random() * 3 - 1.5
      plant(
        'fern',
        world(x - sign * (1.1 + random()), -2.51, z),
        0.7 + random() * 0.72,
        random() * 6,
        0.24,
        ivy,
        1.35,
      )
      plant(
        'bramble',
        world(x + random() - 0.5, 0.16, z),
        0.62 + random() * 0.74,
        random() * 6,
        0.15,
        ivy,
      )
    }
  }
  function course(a, b, r, R, d, batch) {
    const s = new T.Shape()
    s.absarc(0, 0, r, a, b, false)
    s.absarc(0, 0, R, b, a, true)
    s.closePath()
    const g = new T.ExtrudeGeometry(s, {
      depth: d,
      bevelSize: 0.018,
      bevelThickness: 0.028,
      bevelSegments: 1,
      curveSegments: 2,
    })
    add(g, 0, 0, -d * 0.5, batch)
  }
  for (let j = 0; j < 23; j++) {
    const a = (j * pi) / 23 + 0.005,
      b = ((j + 1) * pi) / 23 - 0.005
    const key = j === 11
    course(
      a,
      b,
      key ? 3.72 : 4.08,
      6.14 + random() * 0.19,
      key ? 2.54 : 1.72 + random() * 0.13,
      blocks,
    )
    course(a, b, 3.95, 4.27, 2.1, trim)
    course(a, b, 4.34, 4.41, 2, trim)
    course(a, b, 4.85, 5.25, 2.16, trim)
    for (const z of [-1, 1]) {
      const t = (a + b) * 0.5
      add(
        new T.OctahedronGeometry(0.25).scale(0.7, 1, 0.54).rotateZ(t - pi / 2),
        Math.cos(t) * 4.62,
        Math.sin(t) * 4.62,
        z * 0.94,
        trim,
      )
      for (let k = 0; k < 4; k++) {
        const theta = a + random() * (b - a)
        const x = Math.cos(theta),
          y = Math.sin(theta)
        const length = 0.32 + random() ** 2 * (1.15 + 1.55 * Math.abs(x))
        trail(4.15 * x, 4.15 * y, z * 1.12, length)
        plant(
          'bramble',
          world(5.2 * x, 5.2 * y, z * 0.97),
          0.55 + random() * 0.73,
          t,
          0.12,
          ivy,
        )
      }
    }
  }
  // Bed the flags in the original ground, following its slope and road bends.
  // The old road mesh dips through the terrain at the spawn point.
  blocks.push(
    new RoundedBoxGeometry(3.08, 0.96, 2.52, 1, 0.16)
      .rotateY(0.89)
      .translate(23.5, 51.683, 2.6),
  )
  for (const side of [-1, 1]) {
    const tint = new T.Color(0xffedff)
    for (let j = 0; j < 52; j++) {
      const z = 0.5 + random() * 5,
        x = side * (1.55 + random() * 0.98)
      const type =
        (side > 0 && z > 1.82 && z < 4.2) || (side < 0 && z < 1.6)
          ? 'lupine'
          : 'oats'
      plant(
        type,
        world(x, -2.208, z),
        0.34 + random() * 0.39,
        random() * pi * 2,
        0.24,
        tint,
      )
    }
  }
  const floors = []
  island.traverse((o) => {
    if (o.isMesh && o.visible && /grass|calcada/.test(o.name)) floors.push(o)
  })
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0), 0, 6)
  const up = new T.Vector3(0, 1, 0)
  for (let row = 0; row < 34; row++) {
    const x = 24.6 - row * 0.49,
      z = (x - 23.5) * 0.98 + 2.6 + 0.94 * Math.sin(x * 0.63)
    for (let col = -2; col <= 2; col++) {
      if (Math.abs(col) === 2 && random() > 0.32) continue
      const off = col * 0.48 + random() * 0.11 - 0.05
      ray.ray.origin.set(x - off, 55, z + off)
      const hit = ray.intersectObjects(floors, false)[0]
      if (!hit) continue
      const n = hit.face.normal
        .clone()
        .transformDirection(hit.object.matrixWorld)
      if (n.y < 0.85) continue
      const g = new RoundedBoxGeometry(
        0.49 + random() * 0.18,
        0.18,
        0.48 + random() * 0.17,
        1,
        0.041,
      )
      g.rotateY(pi * 0.25 + random() * 0.21 - 0.1)
      g.applyQuaternion(new T.Quaternion().setFromUnitVectors(up, n))
      paving.push(
        g.translate(
          hit.point.x,
          Math.max(hit.point.y, x > 22.35 ? 52.164 : 0) -
            0.061 +
            random() * 0.025,
          hit.point.z,
        ),
      )
      if (Math.abs(col) === 2 && random() > 0.48)
        plant(
          'lupine',
          hit.point,
          0.41 + random() * 0.23,
          random() * 6,
          0.24,
          new T.Color(0xd697ff),
        )
    }
  }
  function mesh(parts, material) {
    const m = new T.Mesh(mergeGeometries(parts), material)
    m.receiveShadow = m.castShadow = true
    group.add(m)
    return m
  }
  const border = stone.clone()
  border.onBeforeCompile = stone.onBeforeCompile
  border.customProgramCacheKey = stone.customProgramCacheKey
  border.color.setRGB(2.56, 2.1, 1.55)
  mesh(trim, border)
  if (paving.length) mesh(paving, border)
  return mesh(blocks, stone)
}
