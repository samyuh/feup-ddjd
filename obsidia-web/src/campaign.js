import { center, isPiece, position, targets } from './board'
import { wardens } from './story'
import original from './levels.json'
import { belfry, threshold, heart, silence, tuned, bells } from './chimes'
const levels = [...original, belfry]
levels[5] = {
  ...original[5],
  portals: { ...original[5].portals, 7: threshold },
}
export { levels }
export const spells = ['Obsidian', 'Fire', 'Air'],
  colors = ['#ba8bff', '#ff6932', '#48e8ff']
export const minerals = [
  { name: 'Prism', color: '#cca2ff', perk: 'Matches Agathe’s element' },
  {
    name: 'Garnet',
    color: '#eb355d',
    perk: '+15 heavy strike damage',
  },
  {
    name: 'Malachite',
    color: '#20df96',
    perk: '+20 HP per mushroom',
  },
  { name: 'Citrine', color: '#ffc33e', perk: '1 second reload' },
]
export function available(s) {
  const pads = s.isle === 1 ? s.pads : s.history[1]?.pads
  return minerals.flatMap((_, i) => (!i || pads?.[i - 1] ? [i] : []))
}
export const tint = (s) =>
  s.mineral ? minerals[s.mineral].color : colors[s.spell]
// The two dormant arches on the notebook island frame the memory stones.
export const lanterns = [
  [-7.64, 54.32, -7.64],
  [-7.64, 54.32, 7.64],
]
export const unlocked = (s) => s.powers
export const agathe = [-15.92, 53.65, -7.45]
export const distance = (s, [x, y, z]) => Math.hypot(s.x - x, s.y - y, s.z - z)
export const ready = (s) =>
  (s.companion &&
    s.pads.every(Boolean) &&
    ![3, 6, 7].includes(s.isle) &&
    (s.isle !== 4 || (s.scroll && s.lit.every(Boolean))) &&
    (s.isle !== 5 || s.stairs)) ||
  s.purified
export function arrive(i, prior) {
  const l = levels[i - 1]
  const [x, y, z] =
    i === 1 && !prior ? [23.5, 52.36716, 2.6] : l.portals[prior.isle]
  const history = prior?.history || {}
  if (prior)
    history[prior.isle] = {
      bells: prior.bells,
      pulls: prior.pulls,
      ending: prior.ending,
      pads: prior.pads,
      foes: prior.foes,
      items: prior.items,
      purified: prior.purified,
      tier: prior.tier,
      lit: prior.lit,
      blocks: prior.blocks,
      stairs: prior.stairs,
    }
  return {
    isle: i,
    x,
    y,
    z,
    yaw: i === 1 && !prior ? -2.26 : Math.atan2(-x, -z),
    pitch: i === 1 && !prior ? -0.085 : 0.035,
    history,
    victories: prior?.victories ?? [],
    locks: prior?.locks ?? {},
    hp: prior?.hp ?? 100,
    mana: prior?.mana ?? 6,
    ammo: prior?.ammo ?? 6,
    stairs: false,
    memories: prior?.memories ?? [],
    food: prior?.food ?? 2,
    companion: prior?.companion ?? false,
    powers: prior?.powers ?? 1,
    spell: prior?.spell ?? 0,
    mineral: prior?.mineral ?? 0,
    lit: [false, false],
    purified: false,
    scroll: prior?.scroll ?? false,
    pads: l.plates.map(() => false),
    items: l.items.slice(),
    blocks: l.props.filter(isPiece).map((a) => a.p.slice()),
    foes: l.foes.map(([name, x, y, z]) => {
      const boss = name.includes('Boss'),
        max = boss ? (i === 3 ? 350 : 540) : 60
      return { name, boss, x, y, z, max, hp: max, wait: 2 }
    }),
    ...(i === 7
      ? { bells: bells.map(() => false), pulls: 0, foes: [silence()] }
      : {}),
    ...history[i],
  }
}
export function objective(s) {
  const l = levels[s.isle - 1]
  if (s.isle === 7) {
    if (s.ending) return ['Return to Isle 6', belfry.portals[6]]
    if (!tuned(s))
      return [
        'Light all six bells · ' + s.bells.filter(Boolean).length + '/6',
        null,
      ]
    const e = s.foes[0]
    return e.hp > 0
      ? ['Face the Pendulum', [e.x, e.y, e.z]]
      : ['Answer the two knocks', heart]
  }
  if (!s.companion) return ['Find Agathe', agathe]
  if (s.isle === 4 && !s.scroll && s.items.some((a) => a[0] === 'Scroll'))
    return [
      'Find Dad’s notebook',
      l.items.find((a) => a[0] === 'Scroll').slice(1),
    ]
  if (s.isle === 4 && s.scroll && !s.lit.every(Boolean)) {
    const index = s.lit.indexOf(false)
    return [
      'Shoot the lanterns with Fire · ' + s.lit.filter(Boolean).length + ' / 2',
      lanterns[index],
    ]
  }
  if (s.isle === 5 && !s.stairs) return ['Solve the Seven Steps', center]
  if (s.isle === 2 && !s.pads.every(Boolean) && s.y >= 66 && s.x <= 7)
    return ['Ring the shift bell · Step on the switch', l.plates[0]]
  if (!s.pads.every(Boolean)) {
    if (s.isle === 2 && s.y < 66)
      return [
        'Ride the foundry lift',
        l.props.find((a) => a.name === 'elevation_platform').p,
      ]
    if (s.isle === 2 && s.x > 7)
      return ['Catch the stone ferry', [5.93, 68.53, 33.009]]
    if (s.isle === 5) {
      if (s.y < 79.1) {
        const rank = Math.min(7, Math.max(1, Math.floor(s.y - 72.38) + 1))
        const foot = position(targets[rank - 1])
        foot[1] += rank
        return ['Climb the seven stones', foot]
      }
      if (s.y < 87) return ['Cross to the eastern lift', [13.17, 81.31, 15.56]]
      if (s.y < 95 && s.x > 4)
        return ['Take the ferry around the crystal', [4.88, 90, -6.33]]
      if (s.y < 95 && s.z < 0)
        return ['Cross to the western terrace', [-7.43, 90, -3.09]]
      if (s.y < 95)
        return ['Follow the arc to the upper lift', [-8.83, 89.85, 15.88]]
    }
    const next = l.plates
      .filter((_, i) => !s.pads[i])
      .sort((a, b) => distance(s, a) - distance(s, b))[0]
    return [
      'Floor switches · ' +
        s.pads.filter(Boolean).length +
        ' / ' +
        l.plates.length,
      next,
    ]
  }
  if (!ready(s)) {
    const e = s.foes.find((a) => a.boss && a.hp > 0)
    if (e) return ['Face ' + wardens[s.isle].split(' · ')[0], [e.x, e.y, e.z]]
    return [
      'Cleanse the crystal',
      l.props.find((a) => /^(fire|air)_hub/.test(a.name)).p,
    ]
  }
  if (s.isle === 6) return ['Follow the seventh chime', threshold]
  return ['Portal to Isle ' + (s.isle + 1), l.portals[s.isle + 1]]
}
