import {
  Box3,
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Line3,
  Ray,
  Vector3,
} from 'three'
import { MeshBVH } from 'three-mesh-bvh'

const radius = 0.34,
  height = 1.79,
  stepHeight = 0.39
const zero = new Vector3()
const down = new Ray(new Vector3(), new Vector3(0, -1, 0))

// Bake transforms once. Lifts and puzzle stones translate in their own local frames.
function index(meshes, offset = zero, arch = false) {
  const coords = [],
    point = new Vector3()
  for (const mesh of meshes) {
    const { index, attributes } = mesh.geometry
    const count = index ? index.count : attributes.position.count
    for (let i = 0; i < count; i++) {
      point
        .fromBufferAttribute(attributes.position, index ? index.getX(i) : i)
        .applyMatrix4(mesh.matrixWorld)
        .sub(offset)
      coords.push(point.x, point.y, point.z)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(coords, 3))
  return { tree: new MeshBVH(geometry), offset, arch }
}
export function terrain(solid, movers) {
  const fixed = [],
    arches = [],
    parts = []
  const groups = new Map(movers.map((group) => [group, []]))
  for (const mesh of solid) {
    let parent = mesh
    while (parent && !groups.has(parent)) parent = parent.parent
    if (parent) groups.get(parent).push(mesh)
    else if (mesh.name.includes('portal')) arches.push(mesh)
    else fixed.push(mesh)
  }
  parts.push(index(fixed))
  if (arches.length) parts.push(index(arches, zero, true))
  const platforms = new Map()
  for (const [group, meshes] of groups) {
    if (!meshes.length) continue
    const part = index(meshes, group.position)
    parts.push(part)
    platforms.set(group, part)
  }

  function supports(group, s) {
    const part = platforms.get(group)
    if (!part) return false
    down.origin.set(s.x, s.y + 0.085, s.z).sub(part.offset)
    return part.tree
      .raycast(down, DoubleSide, 0, 0.17)
      .some((hit) => hit.face.normal.y > 0.56)
  }

  function floor(x, y, z, reach = 35) {
    let best = -Infinity
    for (const { tree, offset } of parts) {
      down.origin.set(x, y + stepHeight, z).sub(offset)
      for (const hit of tree.raycast(down, DoubleSide, 0, reach)) {
        if (hit.face.normal.y > 0.56)
          best = Math.max(best, hit.point.y + offset.y)
      }
    }
    return best
  }
  const box = new Box3(),
    line = new Line3(),
    surface = new Vector3(),
    body = new Vector3()
  function resolve(s, p) {
    let grounded = false
    // A capsule slides along angled faces and catches corners above and below the waist.
    for (let iteration = 0; iteration < 4; iteration++) {
      let changed = false
      for (const { tree, offset } of parts) {
        line.start.set(s.x, s.y + radius, s.z).sub(offset)
        line.end.set(s.x, s.y + height - radius, s.z).sub(offset)
        box
          .makeEmpty()
          .expandByPoint(line.start)
          .expandByPoint(line.end)
          .expandByScalar(radius)
        tree.shapecast({
          intersectsBounds: (b) => b.intersectsBox(box),
          intersectsTriangle: (tri) => {
            const d = tri.closestPointToSegment(line, surface, body)
            if (d >= radius - 0.00001) return false
            const normal = body.sub(surface)
            if (d < 1e-7) tri.getNormal(normal)
            else normal.multiplyScalar(1 / d)
            if (normal.y > 0.56 && p.vy <= 0) {
              p.vy = 0
              grounded = true
            }
            if (normal.y < -0.45 && p.vy > 0) p.vy = 0
            const push = normal.multiplyScalar(radius - d + 0.00001)
            line.start.add(push)
            line.end.add(push)
            changed = true
            return false
          },
        })
        s.x = line.start.x + offset.x
        s.y = line.start.y + offset.y - radius
        s.z = line.start.z + offset.z
      }
      if (!changed) break
    }
    return grounded
  }
  function move(s, p, dx, dz, dt) {
    // Limit displacement so even a dash or a fall cannot cross a thin wall in one tick.
    const count = Math.max(
      1,
      Math.ceil(Math.max(Math.hypot(dx, dz), Math.abs(p.vy) * dt) / 0.1),
    )
    for (let i = 0; i < count; i++) {
      s.x += dx / count
      s.z += dz / count
      p.vy -= (22 * dt) / count
      s.y += (p.vy * dt) / count
      let ground = floor(s.x, s.y, s.z, stepHeight + 0.12)
      // Sample just inside the leading foot so the capsule doesn't snag on low steps.
      const length = Math.hypot(dx, dz)
      if (!p.air && p.vy <= 0 && length > 0) {
        const ahead = floor(
          s.x + (radius * dx) / length,
          s.y,
          s.z + (radius * dz) / length,
          stepHeight + 0.1,
        )
        if (ahead > s.y + 0.02) ground = Math.max(ground, ahead)
      }
      if (p.vy <= 0 && ground >= s.y - (p.air ? 0.002 : 0.1)) {
        s.y = ground
        p.vy = 0
      }
      const contact = resolve(s, p)
      p.air = !(contact || (p.vy <= 0 && Math.abs(s.y - ground) < 0.015))
    }
  }

  // Trace a sphere, not a single ray, to leave space for the camera's near plane.
  function clearance(start, delta, r = 0.16) {
    const length = delta.length()
    if (length < 0.0001) return length
    const dir = delta.clone().normalize(),
      point = new Vector3()
    let t = 0
    for (let j = 0; j < 35 && t < length; j++) {
      let gap = length - t + 0.01
      for (const { tree, offset, arch } of parts) {
        if (arch) continue
        point.copy(start).addScaledVector(dir, t).sub(offset)
        const hit = tree.closestPointToPoint(point, {}, 0, gap + r)
        if (hit) gap = Math.min(gap, hit.distance - r)
      }
      if (gap < 0.004) break
      t += gap
    }
    return Math.min(t, length)
  }
  // Swept segments let a fast shard hit a thin wall before a target behind it.
  const path = new Ray()
  function trace(origin, dir, max) {
    path.direction.copy(dir)
    let nearest = max
    for (const { tree, offset } of parts) {
      path.origin.copy(origin).sub(offset)
      const hit = tree.raycastFirst(path, DoubleSide, 0.001, nearest)
      if (hit) nearest = hit.distance
    }
    return nearest
  }
  return { floor, move, clearance, supports, trace }
}
