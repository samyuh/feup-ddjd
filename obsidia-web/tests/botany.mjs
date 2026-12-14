import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { modelPlant, plants } from '../src/botany.js'
import { timber } from '../src/wood.js'

// A pair of crossed rectangles can have a large bounding box. Check that
// the parts actually enclose volume and have no exposed triangle edges.
function checkSolid(g, label) {
  const p = g.attributes.position
  // Bark coordinates wrap around a seam with duplicate positions.
  const vertices = new Map()
  const ids = Array.from({ length: p.count }, (_, i) => {
    const key = new Vector3()
      .fromBufferAttribute(p, i)
      .toArray()
      .map((n) => Math.round(n * 1e7))
      .join(',')
    if (!vertices.has(key)) vertices.set(key, i)
    return vertices.get(key)
  })
  const indices = g.index.array.map((i) => ids[i])
  const edges = new Map()
  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3()
  let volume = 0
  function edge(i, j) {
    const key = i + ':' + j
    assert.ok(!edges.has(key), label + ' repeated edge')
    edges.set(key, true)
  }
  for (let n = 0; n < indices.length; n += 3) {
    const [i, j, k] = indices.subarray(n, n + 3)
    edge(i, j)
    edge(j, k)
    edge(k, i)
    a.fromBufferAttribute(p, i)
    b.fromBufferAttribute(p, j)
    c.fromBufferAttribute(p, k)
    volume += a.dot(b.cross(c)) / 6
  }
  for (const key of edges.keys()) {
    const [i, j] = key.split(':')
    assert.ok(edges.has(j + ':' + i), label + ' open edge')
  }
  assert.ok(volume > 0, label + ' must have positive volume')
  g.dispose()
}
for (const name of plants) {
  const near = modelPlant(name, true),
    far = modelPlant(name, false)
  assert.ok(far.index.count < near.index.count)
  checkSolid(near, name)
  checkSolid(far, name + ' distant')
}
checkSolid(
  timber(
    [new Vector3(), new Vector3(0.3, 1, 0.1), new Vector3(0, 2, 0)],
    0.31,
    0.1,
    18,
    16,
  ),
  'trunk',
)
console.log('Solid vegetation geometry checks passed')
