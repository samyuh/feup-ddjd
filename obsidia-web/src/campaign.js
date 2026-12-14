import levels from './levels.json'
export { levels }
export const spells = ['Obsidian', 'Fire', 'Air'],
  colors = ['#ba8bff', '#ff6932', '#48e8ff']
export const unlocked = (s) => s.powers
export const spellCost = (_, i) => (i ? 2 : 1)
export const agathe = [-15.92, 53.65, -7.45]
export const distance = (s, [x, y, z]) => Math.hypot(s.x - x, s.y - y, s.z - z)
export const ready = (s) =>
  (s.companion && s.pads.every(Boolean) && ![3, 6].includes(s.isle)) ||
  s.purified
export function arrive(i, prior) {
  const l = levels[i - 1]
  const [x, y, z] =
    i === 1 && !prior ? [23.5, 52.36716, 2.6] : l.portals[prior.isle]
  const history = prior?.history || {}
  if (prior)
    history[prior.isle] = {
      pads: prior.pads,
      foes: prior.foes,
      items: prior.items,
      purified: prior.purified,
      blocks: prior.blocks,
    }
  return {
    isle: i,
    x,
    y,
    z,
    yaw: i === 1 && !prior ? -2.195 : Math.atan2(-x, -z),
    pitch: 0.035,
    history,
    hp: prior?.hp ?? 100,
    mana: prior?.mana ?? 6,
    food: prior?.food ?? 2,
    companion: prior?.companion ?? false,
    powers: prior?.powers ?? 1,
    spell: prior?.spell ?? 0,
    purified: false,
    scroll: prior?.scroll ?? false,
    pads: l.plates.map(() => false),
    items: l.items.slice(),
    blocks: l.props
      .filter((a) => a.name.startsWith('puzzle') && a.size === 1)
      .map((a) => a.p.slice()),
    foes: l.foes.map(([name, x, y, z]) => {
      const boss = name.includes('Boss'),
        max = boss ? (i === 3 ? 270 : 400) : 60
      return { name, boss, x, y, z, max, hp: max, wait: 2 }
    }),
    ...history[i],
  }
}
export function objective(s) {
  const l = levels[s.isle - 1]
  if (!s.companion) return ['Find Agathe', agathe]
  if (s.isle === 4 && !s.scroll && s.items.some((a) => a[0] === 'Scroll'))
    return ['Read the scroll', l.items.find((a) => a[0] === 'Scroll').slice(1)]
  if (!s.pads.every(Boolean)) {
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
    if (e) return ['Defeat the ' + e.name, [e.x, e.y, e.z]]
    return [
      'Cleanse the crystal',
      l.props.find((a) => /^(fire|air)_hub/.test(a.name)).p,
    ]
  }
  if (s.isle === 6) return ['The isles are free', null]
  return ['Portal to Isle ' + (s.isle + 1), l.portals[s.isle + 1]]
}
