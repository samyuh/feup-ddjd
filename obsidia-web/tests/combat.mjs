import assert from 'node:assert/strict'

export function checkCombat({
  beginMelee,
  strikeTargets,
  planAttack,
  resolveAttack,
  cast,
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
  assert.equal(cast(state, player, enemy, true).critical, true)
  assert.equal(enemy.target, null)
  assert.ok(enemy.burn > 0)
  assert.equal(state.mana, 2)
  state.mana = 0
  assert.equal(cast(state, player, enemy, false), false)
}
