import {
  beginMelee,
  strikeTargets,
  planAttack,
  resolveAttack,
  damage,
  cast,
} from './combat'
import './style.css'
import {
  createIcons,
  Swords,
  BookOpen,
  Settings,
  Users,
  Play,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  X,
  Flame,
  Wind,
  Gem,
  Heart,
  Pause,
} from 'lucide'
import {
  levels,
  spells,
  colors,
  spellCost,
  unlocked,
  agathe,
  arrive,
  objective,
  ready,
  distance,
} from './campaign'
const $ = (q) => document.querySelector(q)
const icons = () =>
  createIcons({
    icons: {
      Swords,
      BookOpen,
      Settings,
      Users,
      Play,
      Volume2,
      VolumeX,
      Maximize,
      Minimize,
      X,
      Flame,
      Wind,
      Gem,
      Heart,
      Pause,
    },
  })
const icon = (name) => '<i data-lucide="' + name + '"></i>'
const btn = (action, text, cls = '') =>
  '<button data-act="' + action + '" class="' + cls + '">' + text + '</button>'
const cache = 'obsidia-original-v1',
  preferences = 'obsidia-settings'
let prefs = {
  music: 32,
  effects: 55,
  mute: false,
  tutorials: true,
  ultra: true,
  ...JSON.parse(localStorage.getItem(preferences)),
}
const sound = (name) => new Audio('/audio/' + name + '.mp3')
const music = sound('_drumz_4_soundtrack')
music.loop = true
function audio() {
  localStorage.setItem(preferences, JSON.stringify(prefs))
  music.volume = prefs.mute ? 0 : prefs.music / 100
  if (!music.volume) music.pause()
  else music.play().catch(() => {})
}
function play(name = 'briNote1_1') {
  if (prefs.mute) return
  let a = sound(name)
  a.volume = prefs.effects / 100
  a.play().catch(() => {})
}
let s,
  world,
  p,
  dialog = '',
  back = '',
  choice = 0,
  keys = new Set(),
  clock = 0,
  toastTimer,
  focusSpell = 0
const active = () => s && !dialog
const menu = () => [...document.querySelectorAll('nav button')]
function select(i) {
  choice = (i + menu().length) % menu().length
  menu().forEach((el, j) => el.classList.toggle('active', choice === j))
}
function tools() {
  $('#tools').innerHTML =
    '<button data-act="sound" aria-label="Toggle audio">' +
    icon(prefs.mute ? 'volume-x' : 'volume-2') +
    '</button><button data-act="screen" aria-label="Toggle fullscreen">' +
    icon(document.fullscreenElement ? 'minimize' : 'maximize') +
    '</button>'
  icons()
}
document.addEventListener('fullscreenchange', tools)
function home() {
  s = null

  hide()
  $('#cover').hidden = $('#tools').hidden = false
  $('main').hidden = true

  $('nav').innerHTML =
    (localStorage.getItem(cache)
      ? btn('continue', icon('play') + 'Continue')
      : '') +
    btn('new', icon('swords') + 'New Game') +
    btn('guide', icon('book-open') + 'Field Guide') +
    btn('settings', icon('settings') + 'Settings') +
    btn('credits', icon('users') + 'Credits')
  menu().forEach((el, i) => (el.onpointerenter = () => select(i)))
  select(0)
  tools()
}
function modal(id, label, title, content, returnTo = '') {
  document.body.style.cursor = ''
  document.exitPointerLock?.()
  dialog = id
  back = returnTo
  keys.clear()
  if (p) p.aim = false
  $('#overlay').hidden = false
  $('article').innerHTML =
    (['loading', 'death', 'win', 'lesson'].includes(id)
      ? ''
      : '<button class="close" aria-label="Close" data-act="back">' +
        icon('x') +
        '</button>') +
    '<div class="eyebrow">' +
    label +
    '</div><h2>' +
    title +
    '</h2>' +
    content
  $('article').scrollTop = 0
  icons()
}
function hide() {
  dialog = ''
  $('#overlay').hidden = true
  keys.clear()
  if (p) p.aim = false
}
function toast(text) {
  clearTimeout(toastTimer)
  $('#toast').textContent = text
  toastTimer = setTimeout(() => ($('#toast').textContent = ''), 2400)
}
function save() {
  localStorage.setItem(cache, JSON.stringify(s))
}
function settings() {
  modal(
    'settings',
    'Preferences',
    'Settings',
    ['music', 'effects']
      .map(
        (k) =>
          '<label class="row">' +
          (k === 'music' ? 'Music' : 'Sound effects') +
          '<input type="range" min="0" max="100" value="' +
          prefs[k] +
          '" data-pref="' +
          k +
          '"></label>',
      )
      .join('') +
      btn('sound', 'Audio · ' + (prefs.mute ? 'Muted' : 'On')) +
      btn('teach', 'Control hints · ' + (prefs.tutorials ? 'On' : 'Off')) +
      btn('quality', 'Render resolution · ' + (prefs.ultra ? '4K' : 'Native')) +
      btn('screen', 'Toggle fullscreen') +
      btn('back', 'Done', 'primary'),
    s ? 'pause' : '',
  )
}
document.oninput = (e) => {
  let key = e.target.dataset.pref
  if (key) {
    prefs[key] = +e.target.value
    prefs.mute = false
    audio()
    tools()
  }
}
const glyph = ['gem', 'flame', 'wind']
function wheel() {
  if (!s.companion) {
    toast('Find Agathe first')
    return
  }
  focusSpell = s.spell
  modal(
    'wheel',
    'Agathe',
    'Crystal wheel',
    '<div class="wheel">' +
      spells
        .map(
          (a, i) =>
            '<button data-act="spell' +
            i +
            '" style="color:' +
            colors[i] +
            '" ' +
            (i >= unlocked(s) ? 'disabled' : '') +
            '>' +
            icon(glyph[i]) +
            a +
            '<small>' +
            (i >= unlocked(s) ? 'Isle ' + i * 3 : spellCost(s, i) + ' mana') +
            '</small></button>',
        )
        .join('') +
      '</div><small>Point to a spell and release Tab or click to equip.</small>',
  )
  document.querySelectorAll('.wheel button').forEach((b, i) => {
    b.classList.toggle('selected', s.spell === i)
    b.onpointerenter = () => {
      if (b.disabled) return
      focusSpell = i
      $('.wheel .selected')?.classList.remove('selected')
      b.classList.add('selected')
    }
  })
}
function act(a) {
  audio()
  play()
  if (a === 'sound') {
    prefs.mute = !prefs.mute
    audio()
    tools()
    if (dialog === 'settings') settings()
  }
  if (a === 'screen')
    (document.fullscreenElement
      ? document.exitFullscreen()
      : document.documentElement.requestFullscreen()
    ).catch(() => {})
  if (a === 'new') {
    if (localStorage.getItem(cache))
      modal(
        'confirm',
        'New game',
        'Begin again?',
        '<p>This will replace your saved journey in this browser.</p>' +
          btn('begin', 'Begin again', 'primary') +
          btn('back', 'Cancel'),
      )
    else start(arrive(1))
  }
  if (a === 'begin') start(arrive(1))
  if (a === 'continue') start(JSON.parse(localStorage.getItem(cache)))
  if (a === 'back') back === 'pause' ? pause() : hide()
  if (a === 'home') {
    if (dialog !== 'death' && !p.air) save()
    home()
  }
  if (a === 'guide') guide()
  if (a === 'settings') settings()
  if (a === 'quality') {
    prefs.ultra = !prefs.ultra
    world?.resolution(prefs.ultra)
    if (s && p) world.draw(s, 0, clock, p)
    localStorage.setItem(preferences, JSON.stringify(prefs))
    settings()
  }
  if (a === 'teach') {
    prefs.tutorials = !prefs.tutorials
    audio()
    settings()
  }
  if (a === 'credits')
    modal(
      'credits',
      'Obsidia',
      'Credits',
      '<h3>Original developers</h3><p>Beatriz Mendes · Gustavo Tavares<br>Diogo Samuel Fernandes · Pedro Azevedo<br>Hugo Guimarães · Pedro Pinto</p><h3>Sound design</h3><p>Sérgio Coutim · Ian Knudsen</p><h3>3D models</h3><p>Júlia Valente · Pedro Costa</p>' +
        btn('back', 'Return', 'primary'),
    )
  if (a === 'pause') pause()
  if (a === 'wheel') wheel()
  if (a === 'heal') heal()
  if (a === 'journal') journal()
  if (a.startsWith('spell')) {
    s.spell = +a.at(-1)
    hide()
  }
}
document.onclick = (e) => {
  let action = e.target.closest('button')?.dataset.act
  if (action) act(action)
}
function pause() {
  modal(
    'pause',
    'Isle ' + s.isle,
    'Paused',
    btn('back', 'Resume', 'primary') +
      btn('guide', 'Field guide') +
      btn('settings', 'Settings') +
      btn(
        'home',
        p.air ? 'Return to title · last checkpoint' : 'Save & return to title',
      ),
  )
}
function guide() {
  modal(
    'guide',
    'Obsidia',
    'Field Guide',
    [
      ['Move / run', 'WASD / Shift'],
      ['Camera', 'Mouse or arrows'],
      ['Capture mouse', 'Click the scene'],
      ['Jump / dash', 'Space / V or Ctrl'],
      ['Interact / use health', 'E / Q'],
      ['Strike / push stone', 'Left click'],
      ['Cast', 'Right + left click or F'],
      ['Select spell', 'Tab or 1–3'],
      ['Inventory / pause', 'I / Esc'],
      ['Reset puzzle', 'R'],
    ]
      .map(([k, v]) => '<div class="row">' + k + '<kbd>' + v + '</kbd></div>')
      .join('') +
      '<h3>Combat</h3><p>Click three times in rhythm to finish with a heavy strike and recover mana. Dodge with V just before impact to empower your next strike. Hold right click over a foe until the reticle closes, then left click to interrupt its attack. F casts quickly at the nearest visible foe.</p>' +
      '<p>Follow the gold diamond to Agathe. Step on the switches to awaken the portal. Use the lifts and moving platforms to reach higher ground. Press E at a save hub to rest.</p>' +
      btn('back', 'Return', 'primary'),
    s ? 'pause' : '',
  )
}
function journal() {
  modal(
    'journal',
    'Isle ' + s.isle,
    'Inventory',
    '<h3>' +
      objective(s)[0] +
      '</h3><p>Healing mushrooms · ' +
      s.food +
      '<br>Mana · ' +
      Math.floor(s.mana) +
      ' / 6<br>' +
      spells.slice(0, s.powers).join(' · ') +
      '</p>' +
      (s.scroll
        ? '<p>Elemental scroll · Fire burns air creatures. Air disrupts fire creatures.</p>'
        : '') +
      btn('heal', 'Use mushroom') +
      btn('back', 'Return', 'primary'),
  )
}
async function start(state) {
  modal('loading', 'Obsidia', 'Isle ' + state.isle, '')
  s = state
  clearTimeout(toastTimer)
  $('#toast').textContent = ''
  try {
    world = await import('./world.js')
    world.resolution(prefs.ultra)
    await world.build(s)
    p = {
      angle: s.yaw,
      vy: 0,
      attack: 0,
      dash: 0,
      dodge: 0,
      inv: 0,
      combo: 0,
      chain: 0,
      focus: 0,
      counter: 0,
      grace: 0.1,
      jumpBuffer: 0,
      pet: 1,
      aim: false,
    }
    const ground = world.floor(s.x, s.y, s.z)
    if (ground > 35) s.y = ground
    else {
      const entry = levels[s.isle - 1].portals[s.isle === 1 ? 2 : s.isle - 1]
      ;[s.x, s.y, s.z] = entry
    }
    $('#cover').hidden = $('#tools').hidden = true
    $('main').hidden = false
    hide()
    hud()
    world.draw(s, 0.016, clock, p)
    save()
    if (s.isle === 1 && !s.companion && prefs.tutorials)
      toast('WASD to move · Click to look around · E to interact')
  } catch (err) {
    console.error(err)
    s = null
    modal(
      'error',
      'Obsidia',
      'Unable to load',
      '<p>Enable WebGL 2 and reload this page.</p>',
    )
  }
}
function near() {
  const l = levels[s.isle - 1]
  if (!s.companion && distance(s, agathe) < 3.3)
    return ['Reunite with Agathe', 'join']
  for (const [id, pos] of Object.entries(l.portals)) {
    if (distance(s, pos) < 3.25 && (+id < s.isle || ready(s)))
      return ['Enter Isle ' + id, 'portal', +id]
  }
  if (
    [3, 6].includes(s.isle) &&
    s.foes.every((e) => e.hp <= 0) &&
    !s.purified &&
    distance(s, l.props.find((a) => /^(air|fire)_hub/.test(a.name)).p) < 12
  )
    return ['Cleanse crystal', 'clean']
  for (const item of s.items)
    if (distance(s, item.slice(1)) < 2.8)
      return ['Take ' + item[0], 'item', item]
  if (l.save && distance(s, l.save) < 3) return ['Rest & save', 'save']
}
function interact() {
  const [label, action, arg] = near() || []
  if (!label) return
  play('briNote4_1')
  if (action === 'join') {
    s.companion = true
    s.items = s.items.filter((i) => i[0] !== 'Map')
    toast('Agathe found the map · Activate the floor switches')
  }
  if (action === 'portal') {
    start(arrive(arg, s))
    return
  }
  if (action === 'item') {
    s.items.splice(s.items.indexOf(arg), 1)
    if (arg[0] === 'Health') s.food++
    if (arg[0] === 'Crystal') s.mana = 6
    if (arg[0] === 'Scroll') {
      s.scroll = true
      toast('Elemental scroll · Press I to read')
    }
  }
  if (action === 'save') {
    s.hp = 100
    s.mana = 6
    save()
    toast('Checkpoint saved')
  }
  if (action === 'clean') {
    s.purified = true
    s.powers = s.isle === 6 ? 3 : 2
    s.spell = s.powers - 1
    save()
    if (s.isle === 6) {
      world.draw(s, 0, clock, p)
      modal(
        'win',
        'Obsidia',
        'The isles are free',
        '<p>Air unlocked. Both crystals are pure.</p>' +
          btn('back', 'Explore the isles', 'primary') +
          btn('home', 'Return to title'),
      )
    } else toast('Fire unlocked · The portal is open')
  }
}
function heal() {
  if (!s.food || s.hp >= 100) {
    toast(s.food ? 'Health is full' : 'No mushrooms')
    return
  }
  s.food--
  s.hp = Math.min(100, s.hp + 45)
  play('galena_heal')
  if (dialog === 'journal') journal()
}
const dist = (e) => distance(s, [e.x, e.y, e.z])
const closest = (range = Infinity) =>
  s.foes
    .filter((e) => e.hp > 0 && dist(e) < range && world.canSee(s, e))
    .sort((a, b) => dist(a) - dist(b))[0]
function attack(magic) {
  if (p.attack > 0) {
    if (!magic && p.attack < 0.22) p.queued = true
    return
  }
  if (magic) {
    if (!s.companion) return
    const target = p.aim ? world.aimed(s) : closest(27)
    if (!target) {
      toast('No clear target')
      return
    }
    const shot = cast(s, p, target, p.aim)
    if (!shot) {
      toast('Mana recharging')
      return
    }
    p.angle = Math.atan2(target.x - s.x, target.z - s.z)
    world.bolt(target, shot.color, s)
    play('fireball_muzzle')
    if (shot.critical) feedback('Core hit')
    return
  }
  beginMelee(p)
  const e = closest(4.5)
  if (e) p.angle = Math.atan2(e.x - s.x, e.z - s.z)
  play(
    ['galena_lightattack', 'galena_mediumattack', 'galena_heavyattack'][
      p.combo
    ],
  )
}
function swing() {
  const enemies = strikeTargets(s, p, world.canSee)
  if (enemies.length) {
    for (const e of enemies) {
      damage(e, [17, 23, 39][p.combo] + (p.counter > 0 ? 24 : 0))
      if ((p.combo === 2 || p.counter > 0) && !e.boss) {
        e.stun = 0.85
        e.target = null
        e.wait = 0.8
      }
    }
    if (p.combo === 2) {
      s.mana = Math.min(6, s.mana + 1)
      feedback('Heavy strike')
    }
    if (p.counter > 0) feedback('Counter')
    p.counter = 0
    play('fireball_impact')
    return
  }
  const b = s.blocks.find((b) => distance(s, b) < 2.1)
  if (b) {
    const dx = b[0] - s.x,
      dz = b[2] - s.z
    const x = b[0] + (Math.abs(dx) > Math.abs(dz) ? Math.sign(dx) * 1.7 : 0)
    const z = b[2] + (Math.abs(dx) <= Math.abs(dz) ? Math.sign(dz) * 1.7 : 0)
    if (
      x >= -23.21 &&
      x <= -14.69 &&
      z >= 5.79 &&
      z <= 14.31 &&
      !s.blocks.some((a) => Math.hypot(a[0] - x, a[2] - z) < 1)
    ) {
      b[0] = x
      b[2] = z
    }
  }
}
function feedback(message) {
  const el = $('#feedback')
  el.textContent = message
  el.animate(
    [
      { opacity: 1, transform: 'translate(-50%,0)' },
      { opacity: 0, transform: 'translate(-50%,-16px)' },
    ],
    { duration: 900, fill: 'forwards' },
  )
}
function fight(dt) {
  if (p.impact > 0) {
    p.impact -= dt
    if (p.impact <= 0) swing()
  }
  if (p.queued && p.attack <= 0) attack(false)
  const target = closest(9)
  if (s.companion && target && p.pet <= 0) {
    p.pet = 2.2
    world.bolt(target, 0xccbaff)
    damage(target, 7)
  }
  for (const e of s.foes) {
    e.flash = Math.max(0, (e.flash || 0) - dt)
    if (e.hp <= 0) {
      e.death = Math.max(0, (e.death || 0) - dt)
      continue
    }
    if (e.burn > 0) {
      const tick = Math.ceil(e.burn)
      e.burn -= dt
      if (Math.ceil(e.burn) < tick) damage(e, 5)
      if (e.hp <= 0) continue
    }
    if (e.stun > 0) {
      e.stun -= dt
      continue
    }
    const d = dist(e)
    if (!e.engaged && (d > (e.boss ? 26 : 14) || !world.canSee(s, e))) continue
    e.engaged = true
    e.wait -= dt
    if (e.target) {
      if (e.wait > 0) continue
      const result = resolveAttack(s, p, e)
      if (e.boss) play('boss_meteorboom')
      if (result === 'evade') {
        feedback('Perfect dodge · Counter ready')
        play('briNote4_1')
      }
      if (result === 'hit') {
        play('galena_hitreact3')
        $('main').animate([{ boxShadow: 'inset 0 0 115px #aa1d1cc9' }, {}], 400)
        if (s.hp <= 0) {
          modal(
            'death',
            'Obsidia',
            'Crystal shattered',
            btn('continue', 'Restore checkpoint', 'primary') +
              btn('home', 'Title screen'),
          )
          return
        }
      }
    } else if (e.wait <= 0 && (d < 2.1 || e.boss) && world.canSee(s, e)) {
      planAttack(s, e)
    } else if (d > (e.boss ? 3.25 : 1.35)) {
      const speed = (e.boss ? 2.2 : 3.25) * dt
      const angle = Math.atan2(s.x - e.x, s.z - e.z)
      for (const offset of [0, 0.9, -0.9]) {
        const x = e.x + Math.sin(angle + offset) * speed,
          z = e.z + Math.cos(angle + offset) * speed
        const y = world.floor(x, e.y, z)
        if (y > e.y - 1 && world.canSee(e, { x, y, z })) {
          e.x = x
          e.z = z
          e.y = y
          break
        }
      }
    }
  }
}
window.oncontextmenu = (e) => e.preventDefault()
window.onpointerdown = (e) => {
  if (!active() || e.target.tagName !== 'CANVAS') return
  if (!document.pointerLockElement && e.button === 0 && !p.aim) {
    if (e.target.requestPointerLock) {
      e.target.requestPointerLock()?.catch(() => {
        if (active()) attack(false)
      })
      return
    }
  }
  if (e.button === 2) p.aim = true
  if (e.button === 0) attack(p.aim)
}
window.onpointerup = (e) => {
  if (p && e.button === 2) p.aim = false
}
window.onmousemove = (e) => {
  if (active() && (document.pointerLockElement || p.aim)) {
    s.yaw -= e.movementX * 0.003
    s.pitch = Math.max(-0.45, Math.min(1.05, s.pitch + e.movementY * 0.0025))
  }
}
document.onpointerlockchange = () => {
  if (!document.pointerLockElement && active()) pause()
}
window.onblur = () => {
  if (active()) pause()
}
window.onkeyup = (e) => {
  keys.delete(e.code)
  if (e.code === 'Tab' && dialog === 'wheel') act('spell' + focusSpell)
}
window.onkeydown = (e) => {
  const k = e.code
  if (k === 'Tab' && s) e.preventDefault()
  if (e.repeat) return
  if (dialog) {
    if (k === 'Escape' && !['loading', 'death', 'win'].includes(dialog))
      act('back')
    else if (k === 'KeyI' && dialog === 'journal') hide()
    else if (k === 'Enter' && dialog === 'death') act('continue')
    return
  }
  if (!s) {
    if (k === 'Enter') {
      e.preventDefault()
      act(menu()[choice].dataset.act)
    }
    if (k === 'ArrowDown' || k === 'ArrowUp') {
      select(choice + (k === 'ArrowDown' ? 1 : -1))
      play()
    }
    return
  }
  keys.add(k)
  if (k === 'Escape') pause()
  if (k === 'KeyE') interact()
  if (k === 'KeyI') journal()
  if (k === 'KeyQ') heal()
  if (k === 'KeyF') attack(true)
  if (k === 'Tab') wheel()
  if (k === 'Space') {
    e.preventDefault()
    p.jumpBuffer = 0.14
  }
  if ((k === 'ControlLeft' || k === 'KeyV') && p.dodge <= 0) {
    p.dashFrom = { x: s.x, y: s.y, z: s.z }
    p.impact = 0
    p.attack = 0
    p.queued = false
    p.dash = 0.19
    p.inv = 0.35
    p.dodge = 1.1
    play('galena_dodge1')
  }
  if (k === 'KeyR' && s.blocks.length)
    s.blocks = levels[s.isle - 1].props
      .filter((a) => a.name.startsWith('puzzle') && a.size === 1)
      .map((a) => a.p.slice())
  if (k.startsWith('Digit') && +k.at(-1) > 0 && +k.at(-1) <= s.powers)
    s.spell = +k.at(-1) - 1
}
function move(dt) {
  const held = (k) => +keys.has(k)
  for (const k of [
    'attack',
    'dash',
    'dodge',
    'inv',
    'pet',
    'counter',
    'chain',
    'jumpBuffer',
  ])
    p[k] -= dt
  p.focus = p.aim ? Math.min(0.6, p.focus + dt) : 0
  p.grace = p.air ? p.grace - dt : 0.11
  if (p.grace > 0 && p.jumpBuffer > 0) {
    p.vy = 9
    p.air = true
    p.jumpBuffer = 0
    p.grace = 0
    play('jump_2')
  }
  s.mana = Math.min(6, s.mana + dt * 0.42)
  s.yaw += (held('ArrowLeft') - held('ArrowRight')) * dt * 2
  s.pitch = Math.min(
    1.05,
    Math.max(-0.45, s.pitch + (held('ArrowDown') - held('ArrowUp')) * dt),
  )
  const forward = held('KeyW') - held('KeyS'),
    right = held('KeyD') - held('KeyA')
  p.walk = !!(forward || right)
  p.run = p.walk && held('ShiftLeft')
  // Project WASD onto the camera's horizontal forward and right axes.
  const sin = Math.sin(s.yaw),
    cos = Math.cos(s.yaw)
  const dx = forward * sin - right * cos,
    dz = forward * cos + right * sin
  if (p.walk && (p.attack <= 0 || p.dash > 0)) p.angle = Math.atan2(dx, dz)
  else if (p.aim) p.angle = s.yaw
  world.platform(s, dt)
  const travel =
    (p.dash > 0
      ? 16
      : p.walk
        ? p.aim || p.attack > 0
          ? 2.5
          : p.run
            ? 7
            : 4.7
        : 0) * dt
  world.movePlayer(
    s,
    p,
    Math.sin(p.angle) * travel,
    Math.cos(p.angle) * travel,
    dt,
  )
  if (!s.companion && distance(s, agathe) < 2.5) interact()
  if (s.y < levels[s.isle - 1].portals[s.isle === 1 ? 2 : s.isle - 1][1] - 18) {
    act('continue')
    return
  }
  levels[s.isle - 1].plates.forEach((plate, i) => {
    if (!s.pads[i] && distance(s, plate) < 1.36) {
      s.pads[i] = true
      play('briNote4_1')
      toast(s.pads.every(Boolean) ? 'Portal open' : 'Switch activated')
    }
  })
  fight(dt)
}
function set(selector, html) {
  let el = $(selector)
  if (el.last !== html) {
    el.innerHTML = html
    el.last = html
  }
}
function hud() {
  const a = near()
  const warning = s.foes.find((e) => e.hp > 0 && e.target)
  set(
    '#hint',
    warning
      ? warning.wait < 0.32
        ? 'Dodge now'
        : '<kbd>V</kbd> Dodge'
      : a
        ? '<kbd>E</kbd> ' + a[0]
        : p.aim
          ? p.focus >= 0.6
            ? 'Focused shot'
            : 'Hold to focus'
          : '',
  )
  set('#quest', '<h3>Isle ' + s.isle + '</h3>' + objective(s)[0])
  set(
    '#stats',
    '<h3>Galena <small>' +
      s.hp +
      ' / 100</small></h3><div class="bar"><b style="width:' +
      s.hp +
      '%"></b></div><div class="mana" aria-label="Mana">' +
      Array.from(
        { length: 6 },
        (_, i) => '<i class="' + (s.mana >= i + 1 ? 'full' : '') + '"></i>',
      ).join('') +
      '</div>',
  )
  set(
    '#hotbar',
    btn('heal', '<kbd>Q</kbd> Heal × ' + s.food) +
      (s.companion ? btn('wheel', '<kbd>Tab</kbd> ' + spells[s.spell]) : '') +
      btn('journal', '<kbd>I</kbd> Inventory') +
      btn('pause', '<kbd>Esc</kbd> Pause'),
  )
  $('#hotbar').hidden = p.aim || !!warning
  const b = s.foes.find((e) => e.boss && e.engaged && e.hp > 0)
  set(
    '#boss',
    b
      ? '<h3>' +
          b.name +
          '</h3><div class="bar"><b style="width:' +
          (100 * b.hp) / b.max +
          '%"></b></div>'
      : '',
  )
}
let previous = performance.now()
function tick(now) {
  const dt = Math.min(0.05, (now - previous) / 1000)
  previous = now
  if (active()) {
    clock += dt
    move(dt)
    if (active()) {
      world.draw(s, dt, clock, p)
      hud()
    }
  }
  requestAnimationFrame(tick)
}
home()
requestAnimationFrame(tick)
