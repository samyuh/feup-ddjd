import assert from 'node:assert/strict'
import { bells, silence, tuned, ring, hint } from '../src/chimes.js'
for (let mask = 0; mask < 64; mask++) {
  const s = {
    bells: bells.map((_, i) => Boolean(mask & (1 << i))),
    foes: [silence()],
    pulls: 0,
  }
  while (!tuned(s)) {
    const i = hint(s)
    assert.ok(i >= 0 && i < 6 && s.pulls < 6)
    ring(s, i)
  }
  if (mask !== 63) assert.equal(s.foes[0].hp, 620)
}
console.log('All 64 bell arrangements solvable')
