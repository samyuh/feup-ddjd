import { terrain } from '../src/collision.js'
import { BoxGeometry, Mesh, Vector3 } from 'three'
import assert from 'node:assert/strict'
function box(x, y, z, w, h, d) {
  const mesh = new Mesh(new BoxGeometry(w, h, d))
  mesh.position.set(x, y, z)
  mesh.updateMatrixWorld()
  return mesh
}
const base = box(0, -0.5, 0, 20, 1, 20)
for (const obstacle of [
  box(2, 1, 0, 0.03, 3, 5),
  box(2, 1.48, 0, 0.03, 0.35, 5),
  box(2, 0.25, 0, 0.03, 0.5, 5),
]) {
  const physics = terrain([base, obstacle], [])
  const s = { x: 0, y: 0, z: 0 },
    p = { vy: 0 }
  for (let i = 0; i < 8; i++) physics.move(s, p, 0.7, 0.1, 0.05)
  assert.ok(s.x > 1.5 && s.x < 1.69, 'dash stopped before wall ' + s.x)
  assert.ok(Math.abs(s.z - 0.8) < 0.02, 'slide')
  assert.ok(Math.abs(s.y) < 0.001, 'floor')
  const start = new Vector3(0, 1.4, 0)
  const reach = physics.clearance(start, new Vector3(5, 0, 0))
  assert.ok(obstacle.position.y < 0.5 ? reach === 5 : reach < 1.85)
}
const physics = terrain(
  [base, box(0, 2.2, 0, 5, 0.1, 5), box(2, 0.15, 0, 2, 0.3, 2)],
  [],
)
const s = { x: 0, y: 0, z: 0 },
  p = { vy: 9, air: true }
for (let i = 0; i < 25; i++) {
  physics.move(s, p, 0, 0, 0.025)
  assert.ok(s.y <= 0.37 && s.y >= 0)
}
for (let i = 0; i < 20; i++) physics.move(s, p, 0.08, 0, 0.025)
assert.ok(
  s.x > 1.5 && Math.abs(s.y - 0.3) < 0.01,
  'step onto low curb ' + JSON.stringify(s),
)
console.log('collision checks passed')
const mover = box(0, 1.9, 0, 3, 0.2, 3)
const moving = terrain([base, mover], [mover])
assert.ok(moving.supports(mover, { x: 0, y: 2, z: 0 }))
assert.equal(moving.supports(mover, { x: 0, y: 2.5, z: 0 }), false)
assert.equal(moving.supports(mover, { x: 1.55, y: 2, z: 0 }), false)
const origin = new Vector3(-3, 1.9, 0),
  east = new Vector3(1, 0, 0)
assert.ok(Math.abs(moving.trace(origin, east, 10) - 1.5) < 0.001)
mover.position.x += 2
assert.ok(Math.abs(moving.trace(origin, east, 10) - 3.5) < 0.001)
