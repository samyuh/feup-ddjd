// The Unity board has six ranks at a pitch of 1.7. Store exact cells, never
// infer the next one from the current animation's floating point position.
export const pitch = 1.7,
  deck = 72.38,
  center = [-18.95, deck, 10.05]
export const cell = (col, row) => row * 6 + col
export const col = (i) => i % 6
export const row = (i) => Math.floor(i / 6)
export const notation = (i) => 'ABCDEF'[col(i)] + (1 + row(i))
export const position = (i) => [
  -23.2 + pitch * col(i),
  deck,
  5.8 + pitch * row(i),
]
export const square = ([x, , z]) =>
  cell(Math.round((x + 23.2) / pitch), Math.round((z - 5.8) / pitch))
export const isPiece = (a) => a.name.startsWith('puzzle_piece') && a.size === 1
export const rank = (a) => Number(a.name.at(-1))
// Climb from the west rim to the platform at (-16.4,80.05,17.7).
export const targets = [18, 19, 20, 26, 27, 33, 34]
export function layout(level) {
  const pieces = level.props.filter(isPiece)
  return { numbers: pieces.map(rank), initial: pieces.map((a) => square(a.p)) }
}
export function boardState(level, s) {
  const { numbers, initial } = layout(level)
  const cells = s.blocks?.map(square) ?? []
  const valid =
    cells.length === 7 &&
    new Set(cells).size === 7 &&
    cells.every((n) => n >= 0 && n < 36)
  s.blocks = (valid ? cells : initial).map(position)
  return {
    numbers,
    initial,
    cells: valid ? cells : initial.slice(),
    undo: [],
    selected: -1,
    slide: null,
    open: false,
  }
}
export function moves(board, i) {
  if (i < 0 || board.slide) return []
  const from = board.cells[i],
    available = []
  for (const [x, z] of [
    [0, 1],
    [0, -1],
    [1, 0],
    [-1, 0],
  ]) {
    for (
      let a = col(from) + x, b = row(from) + z;
      a >= 0 && a < 6 && b >= 0 && b < 6;
      a += x, b += z
    ) {
      const dest = cell(a, b)
      if (board.cells.includes(dest)) break
      available.push(dest)
    }
  }
  return available
}
export function slide(board, i, dest, undo = false) {
  if (!moves(board, i).includes(dest)) return false
  const from = board.cells[i]
  board.slide = {
    i,
    from,
    dest,
    t: 0,
    duration:
      0.22 + 0.095 * Math.hypot(col(from) - col(dest), row(from) - row(dest)),
  }
  if (!undo) board.undo.push({ i, from })
  return true
}
export function progress(board) {
  return board.cells.filter((n, i) => n === targets[board.numbers[i] - 1])
    .length
}
export function stepBoard(board, s, dt) {
  const m = board.slide
  if (!m) return false
  m.t = Math.min(1, m.t + dt / m.duration)
  const a = position(m.from),
    b = position(m.dest),
    t = m.t * m.t * (3 - 2 * m.t)
  s.blocks[m.i] = a.map((v, k) => v + (b[k] - v) * t)
  if (m.t < 1) return false
  board.cells[m.i] = m.dest
  s.blocks[m.i] = b
  board.slide = null
  s.stairs = progress(board) === 7
  return true
}
export function rewind(board) {
  if (board.slide || !board.undo.length) return false
  const { i, from } = board.undo.pop()
  board.selected = i
  return slide(board, i, from, true)
}
export function reset(board, s) {
  board.slide = null
  board.cells = board.initial.slice()
  board.undo.length = 0
  board.selected = -1
  s.blocks = board.cells.map(position)
  s.stairs = false
}
