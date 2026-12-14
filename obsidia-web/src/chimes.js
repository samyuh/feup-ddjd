// Bells form a line. Each pull reverses its own light and the lights next to it.
export const bells = Array.from({ length: 6 }, (_, i) => [
  (i - 2.5) * 3.6,
  54,
  7,
])
export const threshold = [-14, 54.49, 0]
export const heart = [0, 54, -8]
export const belfry = {
  offset: [0, 520, 0],
  portals: { 6: [0, 54, 16] },
  props: [],
  plates: [],
  items: [],
  foes: [],
}
export function silence() {
  return {
    name: 'Pendulum',
    boss: true,
    x: 0,
    y: 54,
    z: -8,
    max: 620,
    hp: 0,
    fallen: true,
    wait: 3,
  }
}
export const tuned = (s) => s.bells.every(Boolean)
export function ring(s, i) {
  if (tuned(s)) return
  s.bells = s.bells.map((on, j) => (Math.abs(i - j) <= 1 ? !on : on))
  s.pulls++
  if (tuned(s)) {
    const e = s.foes[0]
    Object.assign(e, { hp: e.max, fallen: false })
    s.hp = 100
    s.ammo = s.mana = 6
  }
}
// Each move cancels itself. Find the shortest remaining combination from any state.
export function hint(s) {
  let best = []
  for (let mask = 1; mask < 64; mask++) {
    const pulls = s.bells.flatMap((_, i) => (mask & (1 << i) ? [i] : []))
    if (best.length && pulls.length >= best.length) continue
    if (
      s.bells.every((on, i) =>
        pulls.reduce((lit, j) => (Math.abs(i - j) <= 1 ? !lit : lit), on),
      )
    )
      best = pulls
  }
  return best[0]
}
