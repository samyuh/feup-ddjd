import { colors } from './campaign'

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

export const attacks = {
  bite: 'Bite',
  slam: 'Hammerfall',
  meteor: 'Meteor shower',
  gale: 'Wind shear',
  quake: 'Fault line',
  vortex: 'Crosswind',
}
export function planAttack(s, e, follow = false) {
  const rage = e.boss && e.hp <= e.max * 0.5
  if (!follow) e.round = (e.round || 0) + 1
  const far = range(s, e) > 5.6
  const fire = s.isle === 3
  const kind = !e.boss
    ? 'bite'
    : follow
      ? fire
        ? 'quake'
        : 'vortex'
      : e.round % 2 === 1 && !far
        ? 'slam'
        : fire
          ? e.round % 2
            ? 'quake'
            : 'meteor'
          : e.round % 2
            ? 'vortex'
            : 'gale'
  const duration = follow
    ? 0.86
    : {
        bite: 0.69,
        slam: 0.99,
        meteor: 1.55,
        gale: 1.26,
        quake: 1.15,
        vortex: 1.35,
      }[kind] * (rage ? 0.82 : 1)
  e.wait = duration
  e.heading = Math.atan2(s.x - e.x, s.z - e.z)
  const target = {
    x: s.x,
    y: s.y,
    z: s.z,
    r: e.boss ? 2.45 : 1.65,
    duration,
    kind,
    follow: rage && !follow && e.round % 2 === 0,
  }
  const angle =
    e.heading + (kind === 'meteor' || kind === 'vortex' ? Math.PI / 2 : 0)
  if (kind === 'slam') {
    // The blow stays within arm's reach, even if Galena retreats.
    const reach = Math.min(3.2, Math.hypot(s.x - e.x, s.z - e.z))
    target.x = e.x + reach * Math.sin(angle)
    target.z = e.z + reach * Math.cos(angle)
    target.r = 3
  } else if (kind !== 'bite') {
    target.r = kind === 'meteor' ? 2.45 : 1.95
    const gap = kind === 'meteor' ? 4 : 3.2
    target.extra = (
      kind === 'meteor' || kind === 'gale' ? [-1, 1] : [-2, -1, 1, 2]
    ).map((i) => ({
      x: s.x + i * gap * Math.sin(angle),
      z: s.z + i * gap * Math.cos(angle),
      y: s.y,
      r: kind === 'meteor' ? 2 : 1.9,
    }))
  }
  e.target = target
}
export const impacts = (target) => [target, ...(target.extra || [])]
export function resolveAttack(s, p, e) {
  const a = e.target
  e.target = null
  e.wait = e.boss && e.hp <= e.max * 0.5 ? 1.04 : 1.58
  e.recover = e.boss ? 0.48 : 0.35
  const threatened = impacts(a).some((zone) => range(s, zone) < zone.r + 0.1)
  if (
    p.dodge > 0.78 &&
    impacts(a).some((zone) => range(p.dashFrom || s, zone) < zone.r + 0.25)
  ) {
    s.mana = Math.min(6, s.mana + 2)
    s.ammo = 6
    p.reload = 0
    p.counter = 2
    p.dodge = 0.38
    return 'evade'
  }
  if (!threatened || p.inv > 0) return 'miss'
  if (p.shield > 0) {
    p.shield = 0
    p.counter = 2
    p.inv = 0.5
    return 'guard'
  }
  s.hp = Math.max(0, s.hp - (e.boss ? 22 : 12))
  p.inv = 0.6
  p.hurt = 0.29
  return 'hit'
}
export function damage(e, n) {
  if (e.hp <= 0) return
  e.hp = Math.max(0, e.hp - n)
  e.engaged = true
  e.flash = 0.13
  if (e.hp === 0) {
    e.target = null
    e.death = e.boss ? 1.26 : 1.45
  }
}
export const powers = ['Stoneguard', 'Sunburst', 'Sky vault']
export function loadShot(s, p, aim) {
  if (!s.ammo || p.reload > 0) return
  const critical = aim && p.focus >= 0.6
  s.ammo--
  p.attack = critical ? 0.5 : 0.31
  p.motion = '08_block'
  p.channel = p.attack
  p.focus = 0
  p.queued = false
  return { spell: s.spell, color: colors[s.spell], critical }
}
export function interrupt(e) {
  if (e.hp <= 0 || e.resist > 0) return false
  e.stun = e.boss ? 0.65 : 1.35
  e.target = null
  e.wait = 0.74
  if (e.boss) e.resist = 5.5
  return true
}
export function hitShot(s, e, shot) {
  const { spell, critical } = shot
  const weak = (spell === 1 && s.isle > 3) || (spell === 2 && s.isle < 4)
  const n = spell === 0 ? 17 : weak ? 28 : 20
  damage(e, Math.round(n * (critical ? 1.85 : 1)))
  if (spell === 1) e.burn = 3
  if (spell === 2 || critical) return interrupt(e)
  return false
}
