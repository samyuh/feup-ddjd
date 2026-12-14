import { colors, spellCost } from './campaign'

const range = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
const strikeNames = ['light_attack', 'medium_attack', 'heavy_attack']
export function beginMelee(p) {
  p.combo = p.chain > 0 ? (p.combo + 1) % 3 : 0
  p.chain = 0.97
  p.attack = [0.35, 0.43, 0.64][p.combo]
  p.motion = strikeNames[p.combo]
  p.impact = [0.13, 0.18, 0.28][p.combo]
  p.queued = false
}
export function strikeTargets(s, p, canSee) {
  return s.foes.filter(
    (e) =>
      e.hp > 0 &&
      range(s, e) < (e.boss ? 4.25 : 2.9) &&
      Math.cos(Math.atan2(e.x - s.x, e.z - s.z) - p.angle) >
        (p.combo === 2 ? -0.48 : 0.12) &&
      canSee(s, e),
  )
}

export function planAttack(s, e) {
  const rage = e.boss && e.hp < e.max * 0.5
  e.round = (e.round || 0) + 1
  const kind = !e.boss
    ? 'bite'
    : e.round % 2 === 1
      ? 'slam'
      : s.isle === 3
        ? 'meteor'
        : 'gale'
  const duration =
    (kind === 'bite' ? 0.69 : kind === 'slam' ? 1 : 1.28) * (rage ? 0.78 : 1)
  e.wait = duration
  const target = {
    x: s.x,
    y: s.y,
    z: s.z,
    r: e.boss ? 2.45 : 1.65,
    duration,
    kind,
  }
  // Meteors mark adjacent impacts. The gale travels along the line of approach.
  if (kind === 'meteor')
    target.extra = [-1, 1].map((side) => ({
      ...target,
      x: s.x + side * Math.cos(s.yaw) * 3.9,
      z: s.z - side * Math.sin(s.yaw) * 3.9,
      r: 2,
    }))
  if (kind === 'gale') {
    const angle = Math.atan2(s.x - e.x, s.z - e.z)
    target.extra = [-1, 1].map((side) => ({
      ...target,
      x: s.x + side * Math.sin(angle) * 3.6,
      z: s.z + side * Math.cos(angle) * 3.6,
      r: 2.1,
    }))
  }
  e.target = target
}
export const impacts = (target) => [target, ...(target.extra || [])]
export function resolveAttack(s, p, e) {
  const a = e.target
  e.target = null
  e.wait = e.boss && e.hp < e.max * 0.5 ? 0.87 : 1.45
  const threatened = impacts(a).some((zone) => range(s, zone) < zone.r + 0.1)
  if (
    p.dodge > 0.78 &&
    impacts(a).some((zone) => range(p.dashFrom || s, zone) < zone.r + 0.25)
  ) {
    s.mana = Math.min(6, s.mana + 2)
    p.counter = 2
    p.dodge = 0.38
    return 'evade'
  }
  if (!threatened || p.inv > 0) return 'miss'
  s.hp = Math.max(0, s.hp - (e.boss ? 22 : 12))
  p.inv = 0.6
  return 'hit'
}
export function damage(e, n) {
  if (e.hp <= 0) return
  e.hp = Math.max(0, e.hp - n)
  e.engaged = true
  e.flash = 0.13
  if (e.hp === 0) {
    e.target = null
    e.death = 0.8
  }
}
export function cast(s, p, e, precision) {
  const spell = s.spell,
    cost = spellCost(s, spell)
  if (s.mana < cost) return false
  p.attack = 0.42
  p.motion = 'light_attack'
  s.mana -= cost
  const weak = (spell === 1 && s.isle > 3) || (spell === 2 && s.isle < 4)
  const n = spell === 0 ? 22 : weak ? 47 : 32
  const critical = precision && p.focus >= 0.6
  damage(e, Math.round(n * (critical ? 1.65 : 1)))
  if (spell === 1) e.burn = 3
  if (spell === 2 || critical) {
    e.stun = e.boss ? 0.48 : 1.35
    e.target = null
    e.wait = 0.8
  }
  p.focus = 0
  return { color: colors[spell], critical }
}
