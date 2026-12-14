import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import {
  boardState,
  stepBoard,
  slide,
  moves,
  rewind,
  reset,
  position,
  progress,
} from '../src/board.js'
import { shuttle, ease, advance } from '../src/travel.js'
const levels = JSON.parse(
  readFileSync(new URL('../src/levels.json', import.meta.url)),
)
const s = {},
  board = boardState(levels[4], s)
assert.deepEqual(board.cells, [21, 13, 3, 32, 30, 5, 0])
const start = board.numbers.indexOf(4)
assert.equal(slide(board, start, 7), false)
assert.equal(slide(board, start, 3), false)
assert.equal(slide(board, start, 4), false)
assert.equal(slide(board, start, 30), false)
assert.ok(slide(board, start, 24))
stepBoard(board, s, 0.1)
assert.ok(
  s.blocks[start][2] > position(0)[2] && s.blocks[start][2] < position(24)[2],
)
assert.deepEqual(moves(board, start), [])
stepBoard(board, s, 1)
assert.ok(rewind(board))
stepBoard(board, s, 1)
assert.deepEqual(board.cells, board.initial)
export const solution = [
  [4, 24],
  [4, 26],
  [1, 18],
  [3, 20],
  [5, 33],
  [5, 27],
  [6, 16],
  [6, 34],
  [6, 33],
  [7, 4],
  [7, 34],
  [2, 11],
  [2, 7],
  [2, 19],
]
for (const [rank, dest] of solution) {
  assert.ok(
    slide(board, board.numbers.indexOf(rank), dest),
    rank + ' to ' + dest,
  )
  stepBoard(board, s, 1)
}
assert.ok(s.stairs)
assert.equal(progress(boardState(levels[4], s)), 7)
reset(board, s)
assert.equal(progress(board), 0)
const path = [
  [0, 0, 0],
  [10, 0, 0],
]
const ride = shuttle(path, false)
advance(ride, 0.5, false)
assert.equal(ride.t, 0)
for (let i = 0; i < 80 && ride.t < 1; i++) advance(ride, 0.1, false)
advance(ride, 0.4, false)
assert.equal(ride.t, 1)
assert.ok(ease(0.01) < 0.001 && ease(0.99) > 0.999)
const lift = shuttle(path, true)
advance(lift, 1, false)
assert.equal(lift.t, 0)
advance(lift, 1, true)
const y = lift.t
advance(lift, 0.4, false)
assert.ok(lift.t > y)
advance(lift, 1, false)
assert.ok(lift.t < y)
console.log(
  'Verified seven-stone route, legal moves, undo, reset and travel timing',
)
