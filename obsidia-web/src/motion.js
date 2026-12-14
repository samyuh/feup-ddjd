import * as T from 'three'
import { clamp01, dodgeDuration } from './combat'

// Each attack has an authored point of contact, measured on the original FBX
// claw or head track. Hold the anticipation, accelerate through the downswing,
// then play out the remaining keys during the opening after the hit.
const beats = {
  slam: ['attack_heavy', 0.34, 0.51],
  quake: ['attack_light', 0.41, 0.575],
  bite: ['attack_heavy', 0.23, 0.52],
  gale: ['attack_medium', 0.34, 0.575],
  vortex: ['call_minions', 0.48, 0.67],
  meteor: ['meteor_shower', 0.22, 0.75],
}
export function enemyPose(e) {
  if (e.hp <= 0)
    return { key: '_dying', phase: 1 - e.death / (e.boss ? 1.26 : 1.45) }
  if (e.stun > 0)
    return {
      key: e.boss ? 'hit_react' : 'attack_react',
      speed: e.boss ? 1.2 : 0.81,
    }
  if (e.roar > 0) return { key: 'call_minions', phase: 1 - e.roar / 1.2 }
  const a = e.target || (e.recover > 0 && e.release)
  if (a && beats[a.kind]) {
    const [key, ready, contact] = beats[a.kind]
    if (!e.target)
      return {
        key,
        phase: contact + (1 - contact) * clamp01(1 - e.recover / e.recovery),
      }
    const t = clamp01(1 - e.wait / a.duration),
      hold = a.kind === 'meteor' ? 0.33 : 0.73
    const phase =
      t < hold
        ? ready * (t / hold)
        : ready + (contact - ready) * ((t - hold) / (1 - hold)) ** 1.65
    return { key, phase }
  }
  if (e.moving)
    return {
      key: e.boss && !e.enraged ? 'walk_cycle' : '_run',
      speed: e.pace || 1,
    }
  return { key: e.engaged ? '_idle_combat' : '_idle' }
}

export function heroPose(p, combat, clearance = Infinity) {
  if (p.ritual) return { key: '14_regen', speed: 0.75 }
  if (p.dash > 0) {
    const t = clamp01(1 - p.dash / dodgeDuration)
    // The source dodge ends crouched. Reach it during the burst, then uncoil.
    return {
      key: '_dodge',
      phase:
        t < 0.55
          ? 0.32 + 0.68 * Math.sin(((t / 0.55) * Math.PI) / 2)
          : 1 - 0.64 * ((t - 0.55) / 0.45) ** 2,
    }
  }
  if (p.attack > 0) {
    if (p.motion === '08_block')
      return {
        key: p.motion,
        phase: 0.42 + 0.56 * (1 - p.attack / p.swingTime),
      }
    // Contact is the left jab, right sweep or downward strike respectively.
    const hit = [0.55, 0.47, 0.575][p.combo]
    const phase =
      p.impact > 0
        ? T.MathUtils.lerp(
            [0.17, 0.08, 0.04][p.combo],
            hit,
            1 - p.impact / p.contact,
          )
        : T.MathUtils.lerp(hit, 1, 1 - p.attack / (p.swingTime - p.contact))
    return { key: p.motion, phase }
  }
  if (p.hurt > 0) return { key: 'hit_react', phase: 1 - p.hurt / 0.32 }
  if (p.air) {
    if (p.vy > 0)
      return {
        key: '04_jump_up',
        phase: 0.19 + 0.81 * clamp01(1 - p.vy / (p.launchSpeed || 9)),
      }
    // Reach for the actual surface below. A long drop holds the open pose.
    const approach = clamp01(1 - clearance / Math.max(0.35, -p.vy * 0.17))
    if (approach > 0) return { key: '06_landing', phase: 0.3 * approach }
    return { key: '05_falling', phase: clamp01(-p.vy / 10) }
  }
  if (p.heal > 0)
    return {
      key: combat ? '15_heal_combat' : '15_heal',
      phase: 1 - p.heal / 0.74,
    }
  if (p.pickup > 0) return { key: '12_pickup', phase: 1 - p.pickup / 0.48 }
  if (p.landing > 0) {
    const t = clamp01(1 - p.landing / 0.26)
    const peak = 0.36 + 0.14 * p.impactWeight
    if (t < 0.36 || !p.walk)
      return {
        key: '06_landing',
        phase:
          t < 0.36
            ? 0.3 + (peak - 0.3) * Math.sin(((t / 0.36) * Math.PI) / 2)
            : peak + (1 - peak) * T.MathUtils.smoothstep(t, 0.36, 1),
      }
  }
  if (p.walk)
    return {
      key: p.run ? '_run' : '_walk',
      speed: p.aim ? 0.82 : p.run ? 1.24 : 1.12,
    }
  if (p.aim || p.shield > 0) return { key: '08_block' }
  return { key: combat ? '18_idle_combat' : '18_idle' }
}

// Normalize the mixture across rapid cancels. Starting another action while a
// previous blend is in progress must never restore the model's rest pose.
export function animator(model, clips) {
  const mixer = new T.AnimationMixer(model)
  const active = new Set(),
    cache = new Map()
  let current
  return ({ key, phase, speed = 1 }, dt) => {
    if (!cache.has(key)) {
      const clip = clips.find((c) => c.name.endsWith(key))
      if (!clip) throw Error('Missing motion ' + key)
      const action = mixer.clipAction(clip)
      if (
        /dying|attack|jump_up|landing|dodge|pickup|hit_react|08_block|meteor|call_minions/.test(
          key,
        )
      ) {
        action.setLoop(T.LoopOnce, 1)
        action.clampWhenFinished = true
      }
      cache.set(key, action)
    }
    const next = cache.get(key)
    if (current !== next) {
      const weight = active.has(next) ? next.weight : active.size ? 0 : 1
      next.reset().setEffectiveWeight(weight).play()
      active.add(next)
      current = next
    }
    const mix = 1 - Math.exp(-dt * (phase != null ? 34 : 20))
    for (const action of active) {
      if (action === next) continue
      const w = action.weight * (1 - mix)
      if (w < 0.001) {
        action.stop()
        active.delete(action)
      } else action.setEffectiveWeight(w)
    }
    next.setEffectiveWeight(next.weight + (1 - next.weight) * mix)
    if (phase != null) {
      next.paused = true
      next.time = clamp01(phase) * (next.getClip().duration - 0.00001)
    } else {
      next.timeScale = speed
      if (key === '08_block' && next.time < next.getClip().duration)
        next.paused = false
    }
    mixer.update(dt)
  }
}

// A single curved, tapered stroke follows the three directions of the combo.
// Sample the same contact clock as the skeleton so a cancel removes it at once.
export function bladeArc(parent) {
  const g = new T.PlaneGeometry(1, 1, 36, 1)
  const { position, uv } = g.attributes
  for (let i = 0; i < position.count; i++) {
    const u = uv.getX(i),
      a = (u - 0.5) * 1.8
    const r = 1 - (1 - uv.getY(i)) * 0.19 * Math.sin(Math.PI * u)
    position.setXYZ(i, r * Math.sin(a), 0, r * Math.cos(a))
  }
  const uniforms = { tint: { value: new T.Color() }, alpha: { value: 0 } }
  const mat = new T.ShaderMaterial({
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms,
    vertexShader: `varying vec2 arc;
   void main(){
     arc=uv;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
    fragmentShader: `varying vec2 arc; uniform vec3 tint; uniform float alpha;
   void main(){
     float shine=pow(arc.y,6.);
     gl_FragColor=vec4(tint+vec3(shine),alpha*sin(3.14159*arc.x)*(.32*arc.y+shine));
   }`,
  })
  const blade = new T.Mesh(g, mat)
  parent.add(blade)
  return {
    update(s, p, hue) {
      const dt = p.impact > 0 ? -p.impact : p.swingTime - p.contact - p.attack
      const heavy = p.combo === 2
      blade.visible =
        p.attack > 0 &&
        p.motion !== '08_block' &&
        dt > -0.1 &&
        dt < 0.125 &&
        !p.ritual
      if (!blade.visible) return
      const f = (dt + 0.1) / 0.225
      const angle = (p.combo === 1 ? 1 : -1) * (f - 0.45) * 2.1
      uniforms.alpha.value = Math.sin(f * Math.PI) * 0.81
      uniforms.tint.value.copy(hue).multiplyScalar(1.8)
      blade.position.set(s.x, s.y + (heavy ? 1.26 : 1.04), s.z)
      blade.rotation.set(
        heavy ? 1.45 * f - 0.32 : 0,
        p.angle + (heavy ? 0 : angle),
        heavy ? 1.56 : angle * 0.42,
        'YXZ',
      )
      blade.scale.setScalar((heavy ? 1.6 : p.combo ? 1.44 : 1.14) + f * 0.48)
    },
    dispose() {
      g.dispose()
      mat.dispose()
    },
  }
}
// Add weight shifts to the FBX in model space. Galena faces -Z. Restore the
// mixer output before sampling again, even if a frame is drawn while paused.
export function momentum(model) {
  const joints = [
    'body',
    'head',
    'armL',
    'armR',
    'thighL',
    'thighR',
    'shinL',
    'shinR',
  ].map((name) => {
    const bone = model.getObjectByName(name)
    return { bone, base: bone.quaternion.clone() }
  })
  const axis = new T.Quaternion(),
    delta = new T.Quaternion(),
    angles = new T.Euler()
  function bend(i, x, y = 0, z = 0) {
    const { bone } = joints[i]
    // Transform the correction through the parent, including the FBX axis conversion.
    axis.identity()
    for (let b = bone.parent; b && b !== model; b = b.parent)
      axis.premultiply(b.quaternion)
    delta
      .setFromEuler(angles.set(x, y, z))
      .multiply(axis)
      .premultiply(axis.invert())
    bone.quaternion.premultiply(delta)
  }
  let flight = 0,
    rush = 0,
    bank = 0
  return (pose, p, dt, clearance, combat) => {
    for (const { bone, base } of joints) bone.quaternion.copy(base)
    pose(heroPose(p, combat, clearance), dt)
    for (const { bone, base } of joints) base.copy(bone.quaternion)
    const free = !p.ritual && !(p.attack > 0 || p.hurt > 0)
    const t = clamp01(1 - p.dash / dodgeDuration)
    const drive = p.dash > 0 ? Math.sin(Math.PI * Math.pow(t, 0.68)) : 0
    const airborne = free && p.air && !(p.dash > 0)
    const height = clamp01(clearance / 0.85)
    const lift = airborne
      ? p.vy > 0
        ? clamp01(1 - p.vy / (p.launchSpeed || 9))
        : height
      : 0
    flight += (lift - flight) * (1 - Math.exp(-dt * 18))
    rush += (drive - rush) * (1 - Math.exp(-dt * 38))
    bank +=
      ((p.dash > 0 ? Math.sin(p.dashHeading - p.dashFrom.yaw) * drive : 0) -
        bank) *
      (1 - Math.exp(-dt * 24))
    if (flight + rush + Math.abs(bank) < 0.001) return
    const reach = flight * clamp01(0.5 - p.vy / 11)
    const tuck = flight - reach
    bend(0, -0.39 * rush - 0.16 * tuck + 0.07 * reach, 0.18 * rush, 0.22 * bank)
    bend(1, 0.24 * rush + 0.11 * tuck, -0.13 * rush, -0.15 * bank)
    bend(
      2,
      -0.61 * rush - 0.46 * tuck,
      0.1 * flight,
      -0.32 * reach - 0.11 * tuck + 0.35 * rush,
    )
    bend(
      3,
      -0.88 * rush + 0.38 * tuck,
      -0.18 * flight,
      0.29 * reach + 0.12 * tuck - 0.25 * rush,
    )
    bend(4, 0.54 * tuck + 0.18 * reach - 0.33 * rush)
    bend(5, -0.35 * tuck + 0.47 * rush)
    bend(6, -0.62 * tuck - 0.16 * rush)
    bend(7, -0.31 * flight - 0.48 * rush)
  }
}
