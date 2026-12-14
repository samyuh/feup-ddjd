import { colors } from './campaign'

const range = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
const strikeNames = ['light_attack', 'medium_attack', 'heavy_attack']
export function beginMelee(p) {
  p.combo = p.chain > 0 ? (p.combo + 1) % 3 : 0
  p.chain = 0.97
  p.attack = p.swingTime = [0.39, 0.48, 0.68][p.combo]
  p.motion = strikeNames[p.combo]
  p.impact = p.contact = [0.157, 0.217, 0.34][p.combo]
  p.stepIn = 0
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
  peal: 'Bell peal',
  kiln: 'Kiln vents',
  meridian: 'Meridians',
  cross: 'Clock hands',
  toll: 'Sixth toll',
  bite: 'Bite',
  slam: 'Hammerfall',
  meteor: 'Meteor shower',
  gale: 'Wind shear',
  quake: 'Fault line',
  vortex: 'Crosswind',
}
export const dodgeDuration = 0.285
export const perfectWindow = 0.31
export const dashDistance = 3.45
export const clamp01 = (x) => Math.min(1, Math.max(0, x))
export function dashProgress(remaining) {
  const t = clamp01(1 - remaining / dodgeDuration)
  // Ease out of the sidestep without changing its distance at low frame rates.
  return 1 - (1 - t) ** 2 * (1 + 0.65 * t)
}
export function sidestep(s, p, forward, right) {
  if (p.dodge > 0) return false
  p.dashFrom = { x: s.x, y: s.y, z: s.z, yaw: s.yaw }
  p.impact = p.attack = p.dodgeBuffer = 0
  p.queued = false
  p.dashHeading = s.yaw - Math.atan2(right, forward)
  p.dash = dodgeDuration
  p.inv = Math.max(p.inv, 0.34)
  p.dodge = 0.84
  p.evade = perfectWindow
  return true
}
export function planAttack(s, e, follow = false, ground = () => s.y) {
  const rage = e.boss && e.hp <= e.max * 0.5
  if (!follow) e.round = (e.round || 0) + 1
  const fire = s.isle === 3
  let kind = 'bite'
  if (e.boss) {
    if (!follow && e.round % 2 === 0) kind = fire ? 'meteor' : 'gale'
    else if (!follow && range(s, e) < 5.6) kind = 'slam'
    else kind = fire ? 'quake' : 'vortex'
  }
  if (s.isle === 7) kind = follow ? 'quake' : e.round % 2 ? 'cross' : 'toll'
  if (s.trial) {
    const patterns = {
      bell: ['peal', 'quake', 'peal'],
      fire: ['meteor', 'kiln', 'gale'],
      stairs: ['meridian', 'vortex', 'cross'],
    }
    kind = patterns[s.trial][follow ? 2 : e.round % 2 ? 0 : 1]
  }
  const duration = follow
    ? 0.93
    : {
        peal: 1.55,
        kiln: 1.56,
        meridian: 1.8,
        cross: 1.75,
        toll: 1.7,
        bite: 0.76,
        slam: 1.13,
        meteor: 1.62,
        gale: 1.34,
        quake: 1.28,
        vortex: 1.35,
      }[kind] * (rage ? 0.87 : 1)
  e.wait = duration
  e.heading = Math.atan2(s.x - e.x, s.z - e.z)
  e.release = null
  const target = {
    x: s.x,
    y: s.y,
    z: s.z,
    r: e.boss ? 2.45 : 1.56,
    duration,
    kind,
    second: follow,
    follow: rage && !follow && e.round % 2 === 0,
  }
  if (kind === 'peal') {
    target.r = 3.5
    target.extra = [-1, 1].map((side) => ({
      x: e.x + side * 3 * Math.cos(e.heading),
      z: e.z - side * 3 * Math.sin(e.heading),
      r: 2,
    }))
  } else if (kind === 'kiln') {
    target.r = 1.13
    target.angle = e.heading
    target.half = 8
    target.extra = [-1, 1].map((side) => ({
      ...target,
      x: s.x + side * 4.2 * Math.cos(e.heading),
      z: s.z - side * 4.2 * Math.sin(e.heading),
    }))
  } else if (kind === 'meridian') {
    target.r = 0.97
    target.angle = e.heading
    target.half = 8
    target.extra = [-1, 1].map((side) => ({
      ...target,
      angle: e.heading + (side * Math.PI) / 3,
    }))
  } else if (kind === 'cross') {
    target.angle = e.heading
    target.half = 7
    target.r = 1.28
    target.extra = [{ ...target, angle: e.heading + Math.PI / 2 }]
  } else if (kind === 'toll') {
    target.r = 2.24
    target.extra = Array.from({ length: 5 }, (_, i) => {
      const a = (i * 2 * Math.PI) / 5 + e.heading
      return { x: s.x + 5 * Math.sin(a), z: s.z + 5 * Math.cos(a), r: 1.63 }
    })
  } else if (kind === 'slam' || kind === 'bite') {
    const reach = Math.min(
      kind === 'slam' ? 3.15 : 1.3,
      Math.hypot(s.x - e.x, s.z - e.z),
    )
    target.x = e.x + reach * Math.sin(e.heading)
    target.z = e.z + reach * Math.cos(e.heading)
    if (kind === 'slam') target.r = 2.92
  } else if (kind === 'meteor') {
    target.extra = [-1, 1].map((side) => ({
      x: s.x + side * 4.45 * Math.cos(e.heading),
      y: s.y,
      z: s.z - side * 4.45 * Math.sin(e.heading),
      r: 1.95,
    }))
  } else {
    target.angle = e.heading + (kind === 'vortex' ? Math.PI / 2 : 0)
    target.half = kind === 'vortex' ? 6.4 : 5.2
    target.r = kind === 'quake' ? 1.65 : 1.82
  }
  for (const zone of impacts(target)) {
    const h = ground(zone.x, s.y + 0.15, zone.z)
    zone.y = Number.isFinite(h) && Math.abs(s.y - h) < 5 ? h : e.y
  }
  e.target = target
}
export const impacts = (a) => [a, ...(a.extra || [])]
// Capsules for lanes and circles for pits. The floor shader uses this same distance.
export function contains(zone, point, slack = 0) {
  let dx = point.x - zone.x,
    dz = point.z - zone.z
  if (zone.half) {
    const u = Math.sin(zone.angle),
      v = Math.cos(zone.angle)
    const along = Math.max(-zone.half, Math.min(zone.half, u * dx + v * dz))
    dx -= along * u
    dz -= along * v
  }
  return (
    Math.hypot(dx, dz) <= zone.r + slack &&
    Math.abs(point.y - zone.y) < (zone.kind === 'quake' ? 1.12 : 2.55)
  )
}
export const danger = (a, point) => impacts(a).some((z) => contains(z, point))
export const isOpen = (e) => e.stun > 0 || (e.recover > 0 && !e.next)
export function resolveAttack(s, p, e) {
  const a = e.target
  e.release = a
  e.target = null
  e.next = !!a.follow
  e.recover = e.recovery = a.follow
    ? 0.33
    : e.boss
      ? e.enraged
        ? 0.61
        : 0.82
      : 0.44
  e.wait = e.recover + (a.follow ? 0 : e.enraged ? 0.54 : 0.95)
  if (p.evade > 0 && p.dashFrom && danger(a, p.dashFrom)) {
    s.mana = Math.min(6, s.mana + 2)
    s.ammo = 6
    p.reload = p.evade = 0
    p.counter = 2
    p.dodge = 0.28
    return 'evade'
  }
  if (!danger(a, s) || p.inv > 0) return 'miss'
  if (p.shield > 0) {
    p.shield = 0
    p.counter = 2
    p.inv = 0.5
    return 'guard'
  }
  s.hp = Math.max(0, s.hp - (e.boss ? 22 : 12))
  p.inv = 0.6
  p.hurt = 0.32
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
  p.attack = p.swingTime = critical ? 0.5 : 0.31
  p.stepIn = 0
  p.motion = '08_block'
  p.channel = p.attack
  p.focus = 0
  p.queued = false
  return { spell: s.spell, color: colors[s.spell], critical }
}
export function interrupt(e) {
  if (e.hp <= 0 || e.resist > 0) return false
  e.next = false
  e.release = null
  e.recover = 0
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
