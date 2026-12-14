// Each trial is a memory. Keep the real journey separate from the arena.
import { silence, bells } from './chimes.js'
export const trials = {
  bell: {
    name: 'The Toll Collector',
    title: 'Night shift',
    speed: 0.86,
    orbit: 3.55,
    clue: 'The lamplighter’s rule, inside the rim. “Set the top row first. For each dark lamp, press the one below it. Work down.”',
    rule: 'Light all 25 lamps. Pressing a lamp flips it and its four direct neighbors.',
    size: 5,
    pattern: [0, 2, 6, 9, 10, 12, 17, 18, 20, 23],
    reward:
      'One crew stayed below to guide the children through the smoke. Their names are stitched inside the cord.',
  },
  fire: {
    name: 'The Glassblower',
    title: 'Pressure lock',
    speed: 1.13,
    orbit: 6.4,
    clue: 'Ferrum’s instructions. “Start at the top left. Once a needle points north, leave it. Read the rest as you would a page.”',
    rule: 'Point every needle north. A turn advances your needle and its right neighbor clockwise, and its lower neighbor backwards. Edges stop the gears.',
    size: 3,
    pattern: [0, 0, 1, 3, 4, 4, 5, 6, 7, 8],
    reward:
      'The seal holds Ferrum’s last instruction to the apprentices. “Leave the tools. Take each other’s hands.”',
  },
  stairs: {
    name: 'The Cartographer',
    title: 'A single crossing',
    speed: 1.48,
    orbit: 8,
    clue: 'A margin note in Dad’s hand. “Look two steps ahead. Visit squares with the fewest exits first, while you can still reach them.”',
    rule: 'Start on the gold corner. Visit every tile once with knight moves. Go two squares in one direction, then one sideways.',
    size: 5,
    reward:
      'The map folds into a little house. Two pencil marks on the door frame record how tall you were each winter.',
  },
}
export function machine(key) {
  const { size: n, pattern } = trials[key]
  const path = [],
    cells = Array(n * n).fill(key === 'bell' ? 1 : 0)
  function legal(i) {
    if (!Number.isInteger(i) || i < 0 || i >= cells.length) return false
    if (key !== 'stairs') return true
    if (!path.length) return i === 0
    const last = path.at(-1)
    return (
      !cells[i] &&
      Math.abs(
        ((i % n) - (last % n)) * (Math.floor(i / n) - Math.floor(last / n)),
      ) === 2
    )
  }
  function move(i, d) {
    if (key === 'stairs') {
      cells[i] = d > 0 ? path.length : 0
      return
    }
    const mod = key === 'bell' ? 2 : 4
    function rotate(j, sign = 1) {
      cells[j] = (cells[j] + mod + d * sign) % mod
    }
    rotate(i)
    if (i % n < n - 1) rotate(i + 1)
    if (i + n < cells.length) rotate(i + n, key === 'bell' ? 1 : -1)
    if (key === 'bell') {
      if (i % n) rotate(i - 1)
      if (i >= n) rotate(i - n)
    }
  }
  pattern?.forEach((i) => move(i, -1))
  return {
    cells,
    path,
    legal,
    press(i) {
      if (legal(i)) {
        path.push(i)
        move(i, 1)
      }
    },
    undo() {
      if (path.length) move(path.pop(), -1)
    },
    solved() {
      return key === 'stairs'
        ? path.length === 25
        : cells.every((v) => v === (key === 'bell' ? 1 : 0))
    },
  }
}
export function trialState(s, key) {
  const e = silence()
  const hp = { bell: 340, fire: 460, stairs: 530 }[key]
  Object.assign(e, {
    trial: key,
    name: trials[key].name,
    hp,
    max: hp,
    fallen: false,
  })
  return {
    ...s,
    trial: key,
    isle: 7,
    x: 0,
    y: 54,
    z: 10,
    yaw: Math.PI,
    pitch: 0.06,
    hp: 100,
    food: 2,
    mana: 6,
    ammo: 6,
    bells: bells.map(() => true),
    items: [],
    foes: [e],
    pads: [],
    blocks: [],
    memories: [7],
    purified: false,
  }
}
