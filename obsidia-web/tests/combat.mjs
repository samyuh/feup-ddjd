import assert from 'node:assert/strict'

export function checkCombat({
  beginMelee,
  strikeTargets,
  planAttack,
  resolveAttack,
  loadShot,
  hitShot,
}) {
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
  player.dodge = 0.98
  assert.equal(resolveAttack(state, player, enemy), 'evade')
  assert.equal(state.mana, 4)
  assert.ok(player.counter > 0)
  enemy.boss = true
  enemy.round = 0
  planAttack(state, enemy)
  assert.equal(enemy.target.kind, 'slam')
  assert.equal(resolveAttack(state, player, enemy), 'hit')
  assert.equal(state.hp, 78)
  planAttack(state, enemy)
  assert.equal(enemy.target.kind, 'meteor')
  assert.equal(enemy.target.extra.length, 2)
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
  enemy.hp = 40
  enemy.round = 1
  planAttack(state, enemy)
  assert.equal(enemy.target.kind, 'gale')
  assert.ok(enemy.target.follow)
  player.shield = 3
  player.inv = 0
  assert.equal(resolveAttack(state, player, enemy), 'guard')
  planAttack(state, enemy, true)
  assert.equal(enemy.target.kind, 'vortex')
  assert.ok(!enemy.target.follow)
}
