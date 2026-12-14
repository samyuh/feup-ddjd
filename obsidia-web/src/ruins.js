import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// Dress the original column and facade edges. Anchoring vines to actual mesh
// vertices keeps them attached to the irregular tops of the broken walls.
export function ruins(group, island, isle, stone, plant, random) {
  const V = (...a) => new T.Vector3(...a)
  const ivy = new T.Color(0x9ca36c)
  function trail(p, length, yaw, width = 0.55) {
    plant('ivy', p, length, yaw, Math.PI - 0.085, ivy, width)
  }
  island.traverse((mesh) => {
    if (!mesh.isMesh || !mesh.visible || !/coluna|fachada/.test(mesh.name))
      return
    const pos = mesh.geometry.attributes.position
    const corners = new Map()
    const box = new T.Box3().setFromObject(mesh)
    for (let k = 0; k < pos.count; k++) {
      const p = V().fromBufferAttribute(pos, k).applyMatrix4(mesh.matrixWorld)
      const id = Math.round(p.x * 1.6) + ':' + Math.round(p.z * 1.6)
      if (
        p.y - box.min.y > 1.3 &&
        (!corners.has(id) || corners.get(id).y < p.y)
      )
        corners.set(id, p)
    }
    for (const p of corners.values()) {
      const a = random() * 6.28
      const length = Math.min(p.y - box.min.y, 1.1 + 3.32 * random() ** 2)
      trail(p, length, a, 0.26 + 0.36 * random())
      trail(p, length * 0.72, a + 1.57, 0.38)
      if (random() < 0.66)
        plant('bramble', p, 0.33 + random() * 0.97, a, 0.28, ivy)
    }
  })
  if (isle !== 1) return
  const masonry = []
  function block(x, y, z, w, h, d, angle = 0, roll = 0) {
    const g = new RoundedBoxGeometry(w, h, d, 1, 0.065)
    const pos = g.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const u = pos.getX(i),
        v = pos.getY(i),
        r = pos.getZ(i)
      pos.setXYZ(
        i,
        u + 0.038 * Math.cos(v * 9 + r * 11),
        v + 0.032 * Math.sin(u * 9 - r * 8),
        r + 0.028 * Math.sin(v * 9 + u * 5),
      )
    }
    g.rotateZ(roll)
    g.rotateY(angle)
    g.translate(x, y, z)
    masonry.push(g)
  }
  // The surviving columns are on two parallel axes, four metres apart.
  for (const x of [7, -7]) {
    for (const z of [-21, -17, -13]) {
      const top = x < 0 ? 64.6 : z === -21 ? 61.5 : z === -17 ? 59.8 : 56.2
      for (const y of [53.35, 55.25, top - 0.58, top]) {
        block(x, y, z, 1.78, 0.24, 1.78, 0.785)
        block(x, y + 0.21, z, 1.92, 0.17, 1.92, 0.785)
        if (y > 54)
          for (let k = 0; k < 9; k++) {
            const a = k * 0.785
            const p = V(x + Math.sin(a) * 1.1, y + 0.3, z + Math.cos(a) * 1.1)
            trail(p, 0.54 + random() * 1.76, a, 0.49)
            if (y === top)
              plant('bramble', p, 0.52 + random() * 0.57, a, 0.37, ivy)
          }
      }
    }
    // Fragmentary spans hang above the existing gaps, never across foot level.
    for (const z of [-19, -15]) {
      const y = x < 0 ? 64 : z === -19 ? 59.7 : 56.1
      for (let j = 0; j < 9; j++) {
        const a = (j - 4) * 0.31
        const base = V(x, y - 1.42 + 1.48 * Math.cos(a), z - 1.48 * Math.sin(a))
        block(base.x, base.y, base.z, 0.49, 0.59, 1.55, Math.PI / 2, a)
        if (random() < 0.75)
          trail(
            base.clone().add(V(0.8, 0.21, 0)),
            0.54 + random() * 2,
            1.57,
            0.32,
          )
      }
      for (let j = 0; j < 4; j++) {
        block(x, y + 0.46, z - 1.5 + j, 1.73, 0.46, 0.99)
        const p = V(x + 0.71, y + 0.68, z - 1.5 + j)
        trail(p, 0.85 + random() * 2.72, 1.57, 0.52)
        plant('bramble', p, 0.72 + random() * 0.64, random() * 6, 0.22, ivy)
      }
    }
  }
  const walls = new T.Mesh(mergeGeometries(masonry), stone)
  walls.castShadow = walls.receiveShadow = true
  group.add(walls)
  return walls
}
