import assert from 'node:assert/strict'

export function checkCombat(
  {
    beginMelee,
    strikeTargets,
    planAttack,
    resolveAttack,
    loadShot,
    hitShot,
    dashProgress,
    dashDistance,
    dodgeDuration,
    perfectWindow,
    sidestep,
    contains,
    danger,
    isOpen,
  },
  { enemyPose, heroPose },
) {
  const player = { angle: 0, focus: 0.6, inv: 0 }
  const enemy = { x: 0, y: 0, z: 2, hp: 100, max: 100 }
  const state = {
    x: 0,
    y: 0,
    z: 0,
    yaw: 0,
    foes: [enemy, { ...enemy, z: -2 }],
    isle: 3,
    hp: 100,
    mana: 2,
    spell: 1,
    ammo: 6,
  }
  for (const motion of ['light_attack', 'medium_attack', 'heavy_attack']) {
    beginMelee(player)
    assert.equal(player.motion, motion)
    assert.ok(player.impact > 0 && player.impact < player.attack)
    assert.deepEqual(
      strikeTargets(state, player, () => true),
      [enemy],
    )
    assert.deepEqual(
      strikeTargets(state, player, () => false),
      [],
    )
  }
  planAttack(state, enemy)
  assert.ok(sidestep(state, player, 0, 1))
  assert.equal(player.dashHeading, -Math.PI / 2)
  assert.equal(player.evade, perfectWindow)
  assert.equal(player.attack, 0)
  assert.equal(heroPose(player, true).key, '_dodge')
  assert.ok(!sidestep(state, player, 1, 0), 'Cooldown blocks a second dash')
  for (const hz of [20, 30, 60, 90, 144]) {
    let remaining = dodgeDuration,
      distance = 0
    while (remaining > 0) {
      const step = remaining - 1 / hz
      const d = dashDistance * (dashProgress(step) - dashProgress(remaining))
      assert.ok(d >= 0)
      distance += d
      remaining = step
    }
    assert.ok(Math.abs(distance - dashDistance) < 1e-8)
  }
  state.x = -dashDistance
  assert.ok(!danger(enemy.target, state))
  // Evading from inside the warning still counts after clearing the area.
  assert.equal(resolveAttack(state, player, enemy), 'evade')
  assert.equal(state.mana, 4)
  assert.ok(player.counter > 0)
  state.x = 0
  player.inv = player.dash = 0
  enemy.boss = true
  enemy.round = 0
  planAttack(state, enemy)
  assert.equal(enemy.target.kind, 'slam')
  enemy.wait = 0
  const contact = enemyPose(enemy)
  assert.equal(contact.phase, 0.51)
  assert.equal(resolveAttack(state, player, enemy), 'hit')
  assert.deepEqual(enemyPose(enemy), contact, 'pose jumps at contact')
  assert.ok(isOpen(enemy))
  assert.equal(state.hp, 78)
  planAttack(state, enemy)
  assert.equal(enemy.target.kind, 'meteor')
  assert.equal(enemy.target.extra.length, 2)
  assert.ok(danger(enemy.target, enemy.target.extra[0]))
  assert.ok(!danger(enemy.target, { ...state, z: 2.46 }))
  const shot = loadShot(state, player, true)
  assert.ok(shot.critical)
  assert.ok(enemy.target, 'attack continues until the projectile hits')
  assert.equal(state.ammo, 5)
  hitShot(state, enemy, shot)
  assert.equal(enemy.target, null)
  assert.ok(enemy.burn > 0)
  assert.equal(state.mana, 4)
  state.ammo = 0
  assert.ok(!loadShot(state, player, false))
  state.isle = 6
  enemy.stun = enemy.resist = enemy.burn = 0
  enemy.hp = 40
  enemy.round = 1
  planAttack(state, enemy)
  assert.equal(enemy.target.kind, 'gale')
  assert.ok(enemy.target.follow)
  const lane = enemy.target
  assert.ok(contains(lane, { ...state, z: lane.half + lane.r - 0.01 }))
  assert.ok(!contains(lane, { ...state, z: lane.half + lane.r + 0.01 }))
  assert.ok(!contains(lane, { ...state, x: lane.r + 0.01 }))
  assert.ok(
    !contains(lane, { ...state, x: lane.r * 0.8, z: lane.half + lane.r * 0.8 }),
  )
  player.shield = 3
  player.inv = 0
  assert.equal(resolveAttack(state, player, enemy), 'guard')
  assert.ok(!isOpen(enemy), 'the first of a pair has no opening')
  assert.equal(player.shield, 0)
  planAttack(state, enemy, true)
  assert.equal(enemy.target.kind, 'vortex')
  assert.ok(!enemy.target.follow)
  assert.ok(danger(enemy.target, { ...state, x: 5 }))
  assert.ok(!danger(enemy.target, { ...state, z: 5 }))
  const missed = { ...player, inv: 0, evade: 0 }
  assert.equal(resolveAttack(state, missed, enemy), 'hit')
  assert.ok(isOpen(enemy))
  enemy.round = 0
  state.isle = 3
  state.z = -7
  planAttack(state, enemy)
  assert.equal(enemy.target.kind, 'quake')
  assert.ok(!danger(enemy.target, { ...state, y: 1.13 }))
}
