import { trials, machine, trialState } from './trials'
import { bells, heart, ring, tuned, hint } from './chimes'
import {
  boardState,
  stepBoard,
  slide,
  rewind,
  reset,
  deck,
  center,
  progress,
} from './board'
import { chapters, lines, narrate, storySoFar, voice, wardens } from './story'
import {
  beginMelee,
  strikeTargets,
  planAttack,
  resolveAttack,
  damage,
  loadShot,
  hitShot,
  attacks,
  powers,
  danger,
  isOpen,
  perfectWindow,
  sidestep,
  dashDistance,
  dashProgress,
  clamp01,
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
  minerals,
  available,
  tint,
  lanterns,
  spells,
  colors,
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
function play(name = 'briNote1_1', rate = 1) {
  if (prefs.mute) return
  let a = sound(name)
  a.preservesPitch = false
  a.playbackRate = rate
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
const playing = () => active() && !p.board?.open && !p.ritual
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
  closeViewer()
  dialog = id
  back = returnTo
  keys.clear()
  if (p) {
    p.aim = false
    p.focus = 0
  }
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
  closeViewer()
  dialog = ''
  $('#overlay').hidden = true
  keys.clear()
  if (p) {
    p.aim = false
    p.focus = 0
  }
}
function toast(text) {
  clearTimeout(toastTimer)
  $('#toast').classList.toggle('controls', text.startsWith('WASD'))
  $('#toast').textContent = text
  toastTimer = setTimeout(() => ($('#toast').textContent = ''), 2400)
}
function save() {
  if (s.trial || p?.ritual || s.hp <= 0) return
  if (p.board?.slide || p.ride || p.air) {
    p.pendingSave = true
    return
  }
  p.pendingSave = false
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
            (i >= unlocked(s) ? 'Isle ' + [1, 3, 5][i] : powers[i]) +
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
  // The title button retains keyboard focus until the scene is ready.
  // Ignore a second activation while meshes and the collision world load.
  if (dialog === 'loading') return
  audio()
  play()
  if (a === 'story') return recap()
  if (a === 'back' && dialog === 'story' && back === 'journal') return journal()
  if (a === 'artifacts') return browse(world.collection(s).length - 1)
  if (a === 'archive' || (a === 'back' && dialog === 'lockbox'))
    return browse(entry)
  if (a === 'back' && dialog === 'archive') return journal()
  if (a === 'prev' || a === 'next')
    return browse(entry + (a === 'prev' ? -1 : 1))
  if (a === 'turn') return viewer.turn()
  if (a === 'lock' || a === 'resetLock') {
    const key = world.collection(s)[entry][0]
    puzzle = machine(key)
    if (a === 'lock') for (const move of s.locks[key] || []) puzzle.press(move)
    return puzzleView()
  }
  if (a.startsWith('tile')) {
    puzzle.press(+a.slice(4))
    return puzzleView()
  }
  if (a === 'undo') {
    puzzle.undo()
    return puzzleView()
  }
  if (a === 'duel' && puzzle.solved()) return launchTrial()
  if (a === 'leaveTrial') return leaveTrial()
  if (a === 'retryTrial' || (a === 'continue' && s?.trial))
    return start(trialState(journey, s.trial))
  if (a === 'ascend') return start(arrive(7, s))
  if (a === 'keep' || a === 'send') {
    s.ending = a
    s.purified = true
    s.memories.push(a)
    s.hp = 100
    save()
    play('briNote4_1')
    modal(
      'win',
      'Epilogue · Eleven years and a minute',
      'The next morning',
      '<p>At breakfast, Galena sets three places out of habit. Zephyr takes the third chair. Agathe steals his spoon.</p>' +
        lines[a]
          .map(
            ([speaker, line]) =>
              '<p><strong>' + speaker + '</strong> · ' + line + '</p>',
          )
          .join('') +
        btn('back', 'Explore the isles', 'primary') +
        btn('home', 'Save & return to title'),
    )
    return
  }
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
  if (a.startsWith('mineral')) {
    changeMineral(+a.at(-1))
    journal()
  }
  if (a.startsWith('spell')) {
    equip(+a.at(-1))
    hide()
  }
}
document.onclick = (e) => {
  let action = e.target.closest('button')?.dataset.act
  if (action) act(action)
}
function pause() {
  if (s.trial)
    return modal(
      'pause',
      'Artifact trial',
      trials[s.trial].name,
      btn('back', 'Resume', 'primary') +
        btn('retryTrial', 'Restart fight') +
        btn('leaveTrial', 'Return to journey'),
    )
  modal(
    'pause',
    'Isle ' + s.isle,
    'Paused',
    btn('back', 'Resume', 'primary') +
      btn('story', 'Story so far · J') +
      btn('guide', 'Field guide') +
      btn('settings', 'Settings') +
      btn(
        'home',
        p.air || p.ride || p.board?.slide || p.ritual
          ? 'Return to title · last checkpoint'
          : 'Save & return to title',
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
      ['Lock target / release', 'L or middle click'],
      ['Capture mouse', 'Click the scene'],
      ['Story so far', 'J'],
      ['Jump / dash', 'Space / V or Ctrl'],
      ['Interact / use health', 'E / Q'],
      ['Strike / push stone', 'Left click'],
      ['Cast', 'Right + left click or F'],
      ['Select spell', 'Tab or 1–3'],
      ['Inventory / pause', 'I / Esc'],
      ['Reload Agathe', 'R'],
      ['Elemental power', 'C · 3 mana'],
      ['Cycle elements', 'Mouse wheel'],
      ['Cycle mineral bonus', 'X or inventory'],
      ['Inspect board', 'E · near stones'],
      ['Move stone', 'Select and click, or 1–7 and arrows'],
      ['Undo / reset board', 'Z / R'],
      ['Next line / skip ritual', 'Enter'],
    ]
      .map(([k, v]) => '<div class="row">' + k + '<kbd>' + v + '</kbd></div>')
      .join('') +
      '<h3>Artifacts</h3><p>Open Inventory and inspect the objects you recover. Turn them over for fragments and clues. The shift token, furnace seal and seventh step each hold a puzzle and a guardian. Esc lets you leave a trial with your journey intact.</p>' +
      '<h3>Galena’s minerals</h3><p>Each Isle 1 switch equips a new mineral. Press X to cycle through the colors and their passive bonuses. Press I to choose one. Agathe keeps her element when you switch minerals.</p>' +
      '<h3>Combat</h3><p>Stay outside marked circles and lanes. Press V when the warning turns gold to dodge and prime a counter. Watch for both hits of a paired attack. When you see Opening, strike for 10 extra damage. Chain three clicks to finish with a heavy strike and recover mana. Hold right click over a foe until the reticle closes, then left click to interrupt its attack. F prioritizes the locked target, then the nearest visible foe, then fires straight ahead. Aim anywhere with right click. R reloads six shards. A perfect dodge refills the magazine.</p><h3>Elemental powers</h3><p>C spends three mana. Stoneguard absorbs the next hit and primes a counter. Sunburst ignites nearby foes. Sky vault launches you upward, even in midair.</p><p>Charged shots and Air stagger foes. Wardens briefly resist further interrupts. Watch for the second impact below half health.</p>' +
      '<p>Follow the gold diamond to Agathe. Step on the switches to awaken the portal. Use the lifts and moving platforms to reach higher ground. Press E at a save hub to rest.</p>' +
      btn('back', 'Return', 'primary'),
    s ? 'pause' : '',
  )
}
let viewer,
  entry = 0,
  reverse = false,
  puzzle,
  journey
function closeViewer() {
  viewer?.dispose()
  viewer = null
  $('article').classList.remove('archive', 'lockbox')
}
function browse(index) {
  const entries = world.collection(s)
  entry = (index + entries.length) % entries.length
  const [key, title, place, detail, front, backText] = entries[entry]
  reverse = false
  const trial = trials[key]
  const won = s.victories?.includes(key)
  modal(
    'archive',
    'Recovered artifacts · ' + (entry + 1) + ' / ' + entries.length,
    title,
    '<div class="exhibit"><section><div id="object"></div><small>Drag to rotate</small></section><section class="transcript"><h3>' +
      place +
      '</h3><p>' +
      detail +
      '</p><blockquote id="fragment">' +
      front +
      '</blockquote>' +
      (won ? '<p class="secret">' + trial.reward + '</p>' : '') +
      btn('turn', 'Examine reverse') +
      (trial
        ? btn(
            'lock',
            (won ? 'Replay' : 'Open') + ' trial · ' + trial.title,
            'primary',
          )
        : '') +
      '</section></div><div class="actions">' +
      btn('prev', '← Previous') +
      btn('journal', 'Inventory') +
      btn('next', 'Next →') +
      '</div>',
  )
  $('article').classList.add('archive')
  viewer = world.inspect($('#object'), key, world.sky)
  viewer.turn = () => {
    reverse = !reverse
    viewer.flip()
    $('#fragment').textContent = reverse
      ? backText + (trial ? ' ' + trial.clue : '')
      : front
    $('[data-act=turn]').textContent = reverse
      ? 'Read front'
      : 'Examine reverse'
  }
}
function puzzleView() {
  const [key] = world.collection(s)[entry],
    trial = trials[key]
  // Persist the lock alone without moving a checkpoint to a ledge or fight.
  s.locks[key] = puzzle.path.slice()
  const checkpoint = JSON.parse(localStorage.getItem(cache))
  if (checkpoint) {
    checkpoint.locks = s.locks
    localStorage.setItem(cache, JSON.stringify(checkpoint))
  }
  const tiles = puzzle.cells
    .map((v, i) => {
      const label =
        key === 'fire' ? '↑→↓←'[v] : key === 'bell' ? (v ? '◆' : '◇') : v || '·'
      const legal = puzzle.legal(i)
      const on = key === 'fire' ? v === 0 : key === 'bell' ? v : !v && legal
      return (
        '<button data-act="tile' +
        i +
        '" class="' +
        (on ? 'lit' : '') +
        '" ' +
        (legal ? '' : 'disabled') +
        '>' +
        label +
        '</button>'
      )
    })
    .join('')
  modal(
    'lockbox',
    'Artifact trial · ' + trial.name,
    trial.title,
    '<p>' +
      trial.rule +
      '</p><div class="tiles" style="--n:' +
      trial.size +
      '">' +
      tiles +
      '</div>' +
      (puzzle.solved()
        ? btn('duel', 'Challenge ' + trial.name, 'primary')
        : '<small>' +
          puzzle.path.length +
          ' moves · ' +
          (puzzle.cells.some((_, i) => puzzle.legal(i))
            ? 'Solve to challenge the guardian'
            : 'Dead end · undo a move') +
          '</small>') +
      '<div class="actions">' +
      btn('undo', 'Undo') +
      btn('resetLock', 'Reset') +
      btn('archive', 'Artifact') +
      '</div>',
  )
  $('article').classList.add('lockbox')
}
function launchTrial() {
  if (
    p.air ||
    p.ride ||
    p.board?.slide ||
    s.foes.some((e) => e.hp > 0 && e.engaged)
  ) {
    $('.lockbox p').textContent =
      'Return to solid ground outside combat to enter this trial.'
    return
  }
  const [key] = world.collection(s)[entry]
  journey = s
  save()
  start(trialState(journey, key))
}
function leaveTrial() {
  const original = journey
  journey = null
  start(original)
}

function recap() {
  if (s.trial) return pause()
  const { goal, notes, ending } = storySoFar(s)
  modal(
    'story',
    'Galena’s journal · Isle ' + s.isle,
    'The story so far',
    '<div class="chronicle"><section><h3>' +
      (ending ? 'After the last bell' : 'My goal') +
      '</h3><p>' +
      goal +
      '</p><strong>Next · ' +
      objective(s)[0] +
      '</strong></section>' +
      '<h3>What I remember</h3>' +
      notes.map((note) => '<p>' + note + '</p>').join('') +
      '</div>' +
      btn('back', 'Return', 'primary'),
    dialog,
  )
}
function journal() {
  if (s.trial) return pause()
  modal(
    'journal',
    'Isle ' + s.isle,
    'Inventory',
    btn('story', 'Story so far · J') +
      btn(
        'artifacts',
        'Inspect artifacts · ' + world.collection(s).length + ' / 8',
        'primary',
      ) +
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
        ? '<p>Dad’s notebook · Fire burns air creatures. Air disrupts fire creatures.</p>'
        : '') +
      btn('heal', 'Use mushroom') +
      '<h3>Galena’s minerals</h3><p>' +
      (available(s).length === 1
        ? 'Step on the switches on Isle 1 to unlock more colors and passive bonuses.'
        : 'Press <kbd>X</kbd> or choose a mineral below. Its bonus stays active until you switch. Agathe keeps her element.') +
      '</p><div class="minerals">' +
      minerals
        .map((m, i) => {
          const has = available(s).includes(i)
          return (
            '<button data-act="mineral' +
            i +
            '" aria-pressed="' +
            (s.mineral === i) +
            '" style="--ore:' +
            m.color +
            '" ' +
            (has ? '' : 'disabled') +
            '><i></i><span>' +
            m.name +
            (s.mineral === i ? ' · Equipped' : '') +
            '<small>' +
            (has ? m.perk : 'Isle 1 · Switch ' + i) +
            '</small></span></button>'
          )
        })
        .join('') +
      '</div>' +
      '<details><summary>Memories · ' +
      s.memories.length +
      '</summary>' +
      s.memories
        .flatMap((key) => lines[key] ?? [])
        .map(
          ([name, line]) => '<p><strong>' + name + '</strong> ' + line + '</p>',
        )
        .join('') +
      '</details>' +
      btn('back', 'Return', 'primary'),
  )
}
async function start(state) {
  modal('loading', 'Obsidia', 'Isle ' + state.isle, '')
  s = state
  // Keep old checkpoints playable. Early saves stored warning circles without
  // the timing or heading needed to resume a committed strike.
  for (const e of s.foes) {
    if (
      (e.target || e.recover > 0) &&
      (!Number.isFinite(e.heading) ||
        !(e.target ? e.target.duration : e.recovery))
    ) {
      e.target = e.release = null
      e.next = false
      e.recover = 0
      e.wait = 1.15
    }
  }
  s.memories ??= []
  s.locks ??= {}
  s.ammo ??= 6
  s.mineral ??= 0
  s.lit ??= [false, false]
  if (s.isle >= 4 && s.powers < 2) s.powers = 2
  if (s.isle >= 6) s.powers = 3
  const board = s.isle === 5 ? boardState(levels[4], s) : null
  if (board) {
    s.stairs = progress(board) === 7
    if (s.stairs) s.powers = 3
  }
  clearTimeout(toastTimer)
  $('#toast').textContent = ''
  $('#feedback').textContent = ''
  try {
    world = await import('./world.js')
    world.resolution(prefs.ultra)
    await world.build(s)
    p = {
      board,
      driftX: 0,
      driftZ: 0,
      lines: [],
      speech: 0,
      shots: [],
      reload: 0,
      shield: 0,
      power: 0,
      hurt: 0,
      heal: 0,
      landing: 0,
      pickup: 0,
      channel: 0,
      angle: s.yaw,
      vy: 0,
      attack: 0,
      dash: 0,
      dodge: 0,
      evade: 0,
      dodgeBuffer: 0,
      pauseHit: 0,
      lock: null,
      manualCamera: 0,
      inv: 0,
      combo: 0,
      chain: 0,
      focus: 0,
      counter: 0,
      grace: 0.1,
      jumpBuffer: 0,
      tuning: 0,
      aim: false,
    }
    const returning = s.memories.includes(s.isle)
    narrate(s, p, s.isle)
    if (returning && !s.trial)
      p.lines.push(['Galena’s journal · J', storySoFar(s).goal])
    const entrance = s.isle === 1 && Math.hypot(s.x - 23.5, s.z - 2.6) < 1.4
    const ground = world.floor(s.x, entrance ? Math.max(s.y, 52.2) : s.y, s.z)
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
function atTable() {
  return (
    p.board &&
    !p.air &&
    Math.abs(s.y - deck) < 2.4 &&
    distance(s, center) < 10.3
  )
}
function tableMode(open) {
  const b = p.board
  if (b.slide) return
  b.open = open
  b.selected = -1
  p.walk = p.aim = p.queued = false
  p.attack = p.impact = p.dash = p.jumpBuffer = 0
  keys.clear()
  if (open) {
    document.exitPointerLock?.()
    // The west lip is clear of every movable column.
    if (Math.abs(s.x - center[0]) < 5.55 && Math.abs(s.z - center[2]) < 5.55) {
      s.x = -24.65
      s.z = 10.9
      s.y = deck
      s.yaw = p.angle = Math.PI / 2
    }
  }
  hud()
}
function boardCommand(cmd) {
  const b = p.board
  if (b.slide) return
  if (cmd === 'exit') tableMode(false)
  if (cmd === 'undo') rewind(b)
  if (cmd === 'reset') {
    reset(b, s)
    world.syncBlocks(s)
    save()
  }
  if (typeof cmd === 'number') {
    const i = b.cells.indexOf(cmd)
    if (i >= 0) {
      b.selected = i
      play()
    } else if (slide(b, b.selected, cmd)) play()
  }
}
$('#board').onclick = (event) => {
  const d = event.target.closest('button')?.dataset
  if (!active() || !p.board?.open || !d) return
  boardCommand(d.board ?? +d.cell)
}
function boardInput(k) {
  const b = p.board
  if (k === 'KeyE' || k === 'Escape') boardCommand('exit')
  if (k === 'KeyR') boardCommand('reset')
  if (k === 'KeyZ') boardCommand('undo')
  if (/^Digit[1-7]$/.test(k))
    boardCommand(b.cells[b.numbers.indexOf(+k.at(-1))])
  const offset = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -6, ArrowDown: 6 }[k]
  if (offset && b.selected >= 0)
    slide(b, b.selected, b.cells[b.selected] + offset)
}
function updateBoard(dt) {
  const b = p.board
  if (!b?.slide) return
  const rank = b.numbers[b.slide.i]
  const landed = stepBoard(b, s, dt)
  world.syncBlocks(s)
  if (!landed) return
  play('briNote4_1', 2 ** ((rank - 4) / 12))
  if (s.stairs) {
    s.powers = 3
    narrate(s, p, 'stairs')
    if (b.open) tableMode(false)
    s.x = -24.65
    s.z = 10.9
    s.y = deck
    p.vy = 0
    s.yaw = p.angle = Math.PI / 2
    s.pitch = -0.14
    toast('Air awakened · 3 then C to vault · I for the seventh step')
  }
  save()
}
function pushStone() {
  if (!atTable() || s.stairs) return
  const b = p.board
  for (const [i, [x, , z]] of s.blocks.entries()) {
    const dx = x - s.x,
      dz = z - s.z
    if (
      Math.hypot(dx, dz) > 2.24 ||
      dx * Math.sin(p.angle) + dz * Math.cos(p.angle) < 0.75
    )
      continue
    const offset =
      Math.abs(dx) > Math.abs(dz) ? Math.sign(dx) : Math.sign(dz) * 6
    if (!slide(b, i, b.cells[i] + offset))
      toast('Blocked · E to inspect the board')
    return
  }
}
function beginRitual() {
  const key = s.isle === 3 ? 'fire' : 'air'
  p.ritual = { key, t: 0, duration: lines[key].length * 4.8 }
  p.walk = p.aim = p.queued = false
  p.attack = p.dash = p.impact = p.jumpBuffer = 0
  p.lines.length = 0
  p.caption = null
  keys.clear()
  document.exitPointerLock?.()
  play('galena_heal')
}
function finishRitual() {
  const key = p.ritual.key
  if (!s.memories.includes(key)) s.memories.push(key)
  p.ritual = null
  p.reload = 0
  s.purified = true
  s.hp = 100
  s.mana = s.ammo = 6
  s.powers = Math.max(s.powers, s.isle === 6 ? 3 : 2)
  equip(s.isle === 6 ? 2 : 1)
  save()
  hud()
  if (s.isle === 6) {
    world.draw(s, 0, clock, p)
    modal(
      'win',
      'Isle 6 · The last breath',
      'The seventh chime',
      '<p>Galena and her uncle release the rope. The furnace falls into the clouds with her father still at the lever. His plan worked. All six islands are safe.</p><p>Time starts again. On the ferry a woman takes the next step, eleven years after she lifted her foot.</p><p>High above them, a seventh bell answers Agathe’s two knocks. The clock kept one last recording of Dad.</p>' +
        btn('ascend', 'Follow the sound · Isle 7', 'primary') +
        btn('back', 'Stay on Isle 6') +
        btn('home', 'Return to title'),
    )
  } else toast('Fire awakened · C for Sunburst · I for the furnace seal')
}

function near() {
  if (s.trial) return
  if (s.isle === 7) {
    if (!tuned(s)) {
      const i = bells.findIndex((pos) => distance(s, pos) < 1.76)
      if (i >= 0) return ['Ring bell ' + (i + 1), 'ring', i]
    } else if (!s.ending && s.foes[0].fallen && distance(s, heart) < 3)
      return ['Knock twice', 'answer']
  }
  if (atTable() && !s.stairs) return ['Inspect the Seven Steps', 'board']
  const l = levels[s.isle - 1]
  if (!s.companion && distance(s, agathe) < 3.3)
    return ['Reunite with Agathe', 'join']
  for (const [id, pos] of Object.entries(l.portals)) {
    if (distance(s, pos) < 3.25 && (+id < s.isle || ready(s)))
      return ['Enter Isle ' + id, 'portal', +id]
  }
  if (
    [3, 6].includes(s.isle) &&
    s.foes.every((e) => e.hp <= 0 && !(e.death > 0)) &&
    !s.purified &&
    distance(s, l.props.find((a) => /^(air|fire)_hub/.test(a.name)).p) < 12
  )
    return ['Cleanse crystal', 'clean']
  for (const item of s.items)
    if (distance(s, item.slice(1)) < 2.8)
      return [
        item[0] === 'Scroll' ? 'Read Dad’s notebook' : 'Take ' + item[0],
        'item',
        item,
      ]
  if (
    l.save &&
    distance(s, l.save) < 3 &&
    !s.foes.some((e) => e.engaged && e.hp > 0 && dist(e) < 14)
  )
    return ['Rest & save', 'save']
}
function interact() {
  const [label, action, arg] = near() || []
  if (!label) return
  play('briNote4_1')
  if (action === 'ring') {
    ring(s, arg)
    play('briNote4_1', 0.75 + arg * 0.14)
    world.ripple({ x: bells[arg][0], y: 54, z: 7 }, '#ffbc52', 3)
    if (tuned(s)) {
      p.reload = 0
      narrate(s, p, 'awake')
      toast('Six voices · Checkpoint saved')
    }
    save()
    return
  }
  if (action === 'answer') {
    if (p.air) return
    p.knock = 0.26
    modal(
      'win',
      'The seventh chime',
      'Two knocks',
      '<p>Galena taps twice. A little brass chime drops into her palm and plays her father’s goodbye.</p><p>“If you’re listening, spark, you got out. I was scared you’d wait for me on that step.”</p><p>She closes her hand. “I got out, Dad. We all did.”</p><p>Where should his chime ring from now on?</p>' +
        btn('keep', 'Keep the chime on your satchel', 'primary') +
        btn('send', 'Hang it on the ferry'),
    )
    return
  }
  if (action === 'board') tableMode(true)
  if (action === 'join') {
    narrate(s, p, 'join')
    p.knock = 0.26
    s.companion = true
    s.items = s.items.filter((i) => i[0] !== 'Map')
    toast('Agathe joined · F to shoot · C to guard')
    save()
  }
  if (action === 'portal') {
    start(arrive(arg, s))
    return
  }
  if (action === 'item') {
    p.pickup = 0.48
    s.items.splice(s.items.indexOf(arg), 1)
    if (arg[0] === 'Health') s.food++
    if (arg[0] === 'Crystal') {
      s.mana = s.ammo = 6
      p.reload = 0
    }
    if (arg[0] === 'Scroll') {
      s.scroll = true
      narrate(s, p, 'scroll')
      equip(1)
      save()
      toast('Dad’s notebook · Press 2 for Fire')
    }
  }
  if (action === 'save') {
    if (p.air || p.ride) return
    s.hp = 100
    p.reload = 0
    s.mana = s.ammo = 6
    save()
    toast('Checkpoint saved')
  }
  if (action === 'clean' && !p.air) beginRitual()
}
function heal() {
  if (!s.food || s.hp >= 100) {
    toast(s.food ? 'Health is full' : 'No mushrooms')
    return
  }
  s.food--
  p.heal = 0.74
  s.hp = Math.min(100, s.hp + (s.mineral === 2 ? 65 : 45))
  play('galena_heal')
  if (dialog === 'journal') journal()
}
const dist = (e) => distance(s, [e.x, e.y, e.z])
const closest = (range = Infinity) =>
  s.foes
    .filter((e) => e.hp > 0 && dist(e) < range && world.canSee(s, e))
    .sort((a, b) => dist(a) - dist(b))[0]
function changeMineral(i) {
  if (!available(s).includes(i)) return
  s.mineral = i
  p.tuning = 0.56
  world.ripple(s, tint(s), 2.1)
  play('briNote4_1', 0.84 + i * 0.12)
  if (dialog !== 'journal') feedback(minerals[i].name)
}
function cycleMineral() {
  const options = available(s)
  if (options.length === 1) {
    if (dialog !== 'journal')
      toast('X changes mineral bonuses · Unlock one at an Isle 1 switch')
    return
  }
  changeMineral(options[(options.indexOf(s.mineral) + 1) % options.length])
  if (dialog === 'journal') journal()
}
function equip(i) {
  if (!s.companion || i < 0 || i >= s.powers || s.spell === i) return
  s.spell = i
  p.tuning = 0.56
  world.ripple(s, colors[i], 1.85)
  play('briNote4_1', 0.84 + i * 0.18)
}
window.onwheel = (e) => {
  if (!playing() || !s.companion || s.powers < 2) return
  e.preventDefault()
  if (p.tuning > 0.35) return
  equip((s.spell + Math.sign(e.deltaY) + s.powers) % s.powers)
}
function reload() {
  if (!s.companion || s.ammo === 6 || p.reload > 0) return
  p.reload = s.mineral === 3 ? 1 : 1.48
  play('briNote1_1', 0.75)
}
function updateShots(dt) {
  if (p.reload > 0) {
    p.reload -= dt
    if (p.reload <= 0) {
      s.ammo = 6
      play('briNote4_1')
    }
  } else if (!s.ammo) reload()
  world.fly(s, p, dt, (shot, foe, pos) => {
    if (foe?.lantern !== undefined) {
      const n = foe.lantern
      if (shot.spell !== 1) {
        toast('Press 2 to channel Fire')
        return
      }
      s.lit[n] = true
      play('briNote4_1', s.lit.every(Boolean) ? 1.2 : 0.95)
      world.ripple(pos, colors[1], 3)
      narrate(s, p, s.lit.every(Boolean) ? 'light' : 'wick')
      if (s.lit.every(Boolean)) toast('The ink returns · Portal open')
      save()
      return
    }
    if (foe) {
      const interrupted = !!foe.target
      const stagger = hitShot(s, foe, shot)
      if (interrupted && stagger) feedback('Interrupted')
      else if (shot.critical) feedback('Core hit')
      play('fireball_impact')
    }
    if (shot.spell === 1 && shot.critical) {
      world.ripple(pos, shot.color, 4)
      for (const e of s.foes) {
        if (
          e !== foe &&
          e.hp > 0 &&
          distance(e, [pos.x, pos.y, pos.z]) < 4 &&
          world.canSee(pos, e)
        ) {
          damage(e, 18)
          e.burn = 3
        }
      }
    }
  })
}
function usePower() {
  if (!s.companion) return
  if (p.power > 0 || s.mana < 3) {
    toast('Power recharging')
    return
  }
  if (s.spell === 0) p.shield = 4.5
  if (s.spell === 1) {
    for (const e of s.foes) {
      if (e.hp > 0 && dist(e) < 8 && world.canSee(s, e)) {
        damage(e, 44)
        e.burn = 5
      }
    }
  }
  if (s.spell === 2) {
    p.air = true
    p.launchSpeed = p.vy = 11.4
    p.grace = 0
    p.jumpBuffer = 0
    p.inv = 0.35
  }
  s.mana -= 3
  p.power = 2.8
  p.channel = 0.55
  play('galena_heal', 0.9 + s.spell * 0.18)
  world.ripple(s, colors[s.spell], s.spell === 1 ? 8 : 2.5, 0.57)
  feedback(powers[s.spell])
}
function attack(magic) {
  if (p.attack > 0 || p.dash > 0) {
    if (Math.max(p.attack, p.dash) < 0.22) p.queued = magic ? 'shot' : 'melee'
    return
  }
  if (magic) {
    if (!s.companion) return
    let target = p.aim
      ? null
      : p.lock && world.canSee(s, p.lock)
        ? p.lock
        : closest(27)
    if (!p.aim && s.isle === 4 && s.scroll) {
      // Quick cast assists the closest visible unlit lantern. Manual fire uses the reticle.
      target = lanterns
        .flatMap(([x, y, z], i) => (s.lit[i] ? [] : [{ x, y: y - 0.9, z }]))
        .filter((e) => world.canSee(s, e))
        .sort((a, b) => dist(a) - dist(b))[0]
    }
    const shot = loadShot(s, p, p.aim)
    if (!shot) {
      reload()
      return
    }
    p.angle = target ? Math.atan2(target.x - s.x, target.z - s.z) : s.yaw
    world.shoot(s, p, shot, target)
    play('fireball_muzzle', 1 - 0.1 * s.spell)
    return
  }
  beginMelee(p)
  const e =
    p.lock && dist(p.lock) < 5.2 && world.canSee(s, p.lock)
      ? p.lock
      : closest(5.2)
  if (e) {
    p.angle = Math.atan2(e.x - s.x, e.z - s.z)
    if (!p.air)
      p.stepIn = Math.min(1.05, Math.max(0, dist(e) - (e.boss ? 3.58 : 1.68)))
  }
  play(
    ['galena_lightattack', 'galena_mediumattack', 'galena_heavyattack'][
      p.combo
    ],
  )
}
function swing() {
  const enemies = strikeTargets(s, p, world.canSee)
  if (enemies.length) {
    p.pauseHit = p.combo === 2 ? 0.055 : 0.023
    for (const e of enemies) {
      damage(
        e,
        [17, 23, s.mineral === 1 ? 54 : 39][p.combo] +
          (p.counter > 0 ? 24 : 0) +
          (isOpen(e) ? 10 : 0),
      )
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
  pushStone()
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
function approach(e, d, dt) {
  const angle = Math.atan2(s.x - e.x, s.z - e.z)
  const side = e.round % 2 ? 1 : -1
  const trial = trials[e.trial]
  const circling = e.boss && d < (trial ? trial.orbit + 2 : 6)
  e.speed = (e.speed || 0) + (1 - (e.speed || 0)) * (1 - Math.exp(-dt * 9))
  const speed =
    (e.boss ? (circling ? 2.45 : e.enraged ? 4.7 : 3.55) : 3.25) *
    dt *
    e.speed *
    (trial?.speed ?? 1)
  e.pace = 0.6 + 0.55 * e.speed
  // Keep the leg span clear of Galena while circling. Close for a melee
  // windup and give her room again before a ranged cast.
  const orbit = trial?.orbit ?? (e.round % 2 ? 5.15 : 4.05)
  const direction = circling
    ? side * (Math.PI / 2 + Math.max(-0.87, Math.min(0.87, (orbit - d) * 0.92)))
    : 0
  for (const offset of [
    direction,
    direction + 0.8,
    direction - 0.8,
    1.48 * side,
    -1.48 * side,
  ]) {
    const x = e.x + Math.sin(angle + offset) * speed,
      z = e.z + Math.cos(angle + offset) * speed
    const y = world.floor(x, e.y, z)
    if (
      y > e.y - 0.85 &&
      world.canSee(e, { x, y, z }) &&
      (!e.boss || world.roomToTurn(x, y, z))
    ) {
      e.x = x
      e.z = z
      e.y = y
      e.moving = true
      return
    }
  }
}
function focusOn(e) {
  p.lock = e
  p.manualCamera = 0
}
function lockToggle() {
  p.choseCamera = true
  const target = p.lock ? null : closest(28)
  focusOn(target)
  if (!target) feedback('Free camera')
}
function tryDodge() {
  const forward = +keys.has('KeyW') - keys.has('KeyS'),
    right = +keys.has('KeyD') - keys.has('KeyA')
  if (sidestep(s, p, forward, right)) {
    play('galena_dodge1')
  } else if (p.dodge < 0.15) p.dodgeBuffer = 0.16
}
function track(dt) {
  if (!p.lock) return
  const target = p.lock
  if (target.hp <= 0 || dist(target) > 31) {
    focusOn(null)
    return
  }
  if (
    keys.has('ArrowLeft') ||
    keys.has('ArrowRight') ||
    keys.has('ArrowUp') ||
    keys.has('ArrowDown')
  )
    p.manualCamera = 1.35
  p.manualCamera -= dt
  if (p.aim || p.manualCamera > 0 || p.dash > 0) return
  // Return smoothly to the arena after manual aim, including steep pitches.
  const height = Math.atan2(s.y - target.y, Math.max(6, dist(target)))
  s.pitch += (height + 0.025 - s.pitch) * (1 - Math.exp(-dt * 3.4))
  const heading = Math.atan2(target.x - s.x, target.z - s.z)
  const d = heading - s.yaw
  const turn = Math.atan2(Math.sin(d), Math.cos(d))
  s.yaw += Math.max(-dt * 5, Math.min(dt * 5, turn * (1 - Math.exp(-dt * 7))))
}
function windUp(e, follow = false) {
  planAttack(s, e, follow, world.floor)
  if (e.boss) play('briNote1_1', follow ? 1.54 : s.isle === 3 ? 0.67 : 1.04)
}

function fight(dt) {
  if (p.impact > 0) {
    p.impact -= dt
    if (p.impact <= 0) swing()
  }
  if (p.queued && p.attack <= 0 && p.dash <= 0) {
    const shot = p.queued === 'shot'
    p.queued = false
    attack(shot)
  }
  for (const e of s.foes) {
    if (!e.moving) e.speed = 0
    e.moving = false
    e.flash = Math.max(0, (e.flash || 0) - dt)
    e.resist = Math.max(0, (e.resist || 0) - dt)
    e.recover = Math.max(0, (e.recover || 0) - dt)
    if (e.hp <= 0) {
      e.death = Math.max(0, (e.death || 0) - dt)
      if (e.boss && !e.death && !e.fallen) {
        e.fallen = true
        if (s.trial) {
          journey.victories ??= []
          if (!journey.victories.includes(s.trial))
            journey.victories.push(s.trial)
          localStorage.setItem(cache, JSON.stringify(journey))
          const trial = trials[s.trial]
          modal(
            'win',
            trial.name,
            'A hidden inscription',
            '<p>' +
              trial.reward +
              '</p>' +
              btn('leaveTrial', 'Return to journey', 'primary') +
              btn('retryTrial', 'Fight again'),
          )
          return
        }
        if (s.isle === 7) {
          narrate(s, p, 'still')
          toast('Find the brass tongue · E to answer')
        } else toast('Approach the crystal · E to purify')
        save()
      }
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
    if (!e.engaged && (d > (e.boss ? 25 : 14) || !world.canSee(s, e))) continue
    if (e.boss && !p.metBoss) {
      p.metBoss = true
      if (!p.choseCamera && d < 28) focusOn(e)
    }
    e.engaged = true
    if (e.boss && !e.enraged && e.hp <= e.max * 0.5) {
      e.enraged = true
      e.next = false
      e.release = null
      e.recover = 0
      e.target = null
      e.wait = 1.32
      e.roar = 1.2
      e.resist = 1.35
      world.ripple(e, s.isle === 3 ? colors[1] : colors[2], 8, 1.15)
      play('boss_meteorboom', 0.73)
    }
    e.wait -= dt
    if (e.roar > 0) {
      e.roar -= dt
      continue
    }
    if (e.next && e.recover <= 0) {
      e.next = false
      if (d < 22 && world.canSee(s, e)) windUp(e, true)
      else e.wait = 0.6
      continue
    }
    if (e.target) {
      if (e.wait <= perfectWindow && !e.target.cued && danger(e.target, s)) {
        e.target.cued = true
        play('briNote4_1', 1.45)
      }
      if (e.wait > 0) continue
      const a = e.target
      const result = resolveAttack(s, p, e)
      if (e.boss) {
        play('boss_meteorboom', s.isle === 3 ? 0.92 : 1.33)
        p.kick = dist(a) < 9 ? 0.18 : 0
      }
      if (result === 'evade' || result === 'guard') {
        feedback(result === 'guard' ? 'Guard' : 'Perfect dodge')
        p.pauseHit = 0.045
        play('briNote4_1')
      }
      if (result === 'hit') {
        play('galena_hitreact3')
        $('main').animate([{ boxShadow: 'inset 0 0 115px #aa1d1cc9' }, {}], 400)
        if (s.hp <= 0) {
          if (s.trial)
            return modal(
              'death',
              'Artifact trial',
              trials[s.trial].name,
              btn('retryTrial', 'Try again', 'primary') +
                btn('leaveTrial', 'Return to journey'),
            )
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
    } else if (
      e.wait <= 0 &&
      (d < 2.1 || (e.boss && d < 19)) &&
      world.canSee(s, e)
    ) {
      windUp(e)
    } else if (e.recover <= 0 && (e.boss || d > 1.35)) approach(e, d, dt)
  }
}
window.oncontextmenu = (e) => e.preventDefault()
window.onpointerdown = (e) => {
  if (!playing() || e.target.tagName !== 'CANVAS') return
  if (!document.pointerLockElement && e.button === 0 && !p.aim) {
    if (e.target.requestPointerLock) {
      e.target.requestPointerLock()?.catch(() => {
        if (playing()) attack(false)
      })
      return
    }
  }
  if (e.button === 1) {
    e.preventDefault()
    lockToggle()
    return
  }
  if (e.button === 2) p.aim = true
  if (e.button === 0) attack(p.aim)
}
window.onpointerup = (e) => {
  if (p && e.button === 2) {
    p.aim = false
    p.focus = 0
  }
}
window.onmousemove = (e) => {
  if (playing() && (document.pointerLockElement || p.aim)) {
    if (Math.abs(e.movementX) + Math.abs(e.movementY) > 1) p.manualCamera = 1.2
    s.yaw -= e.movementX * 0.003
    s.pitch = Math.max(-0.45, Math.min(1.05, s.pitch + e.movementY * 0.0025))
  }
}
document.onpointerlockchange = () => {
  if (!document.pointerLockElement && playing()) pause()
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
    if (dialog === 'loading') {
      e.preventDefault()
      return
    }
    if (k === 'KeyJ' && dialog === 'story') return act('back')
    if (!s?.trial && k === 'KeyJ' && ['journal', 'pause'].includes(dialog))
      return recap()
    if (dialog === 'archive' && ['ArrowLeft', 'ArrowRight', 'KeyI'].includes(k))
      return act(k === 'KeyI' ? 'journal' : k === 'ArrowLeft' ? 'prev' : 'next')
    if (dialog === 'lockbox' && k === 'KeyZ') return act('undo')
    if (k === 'Escape' && !['loading', 'death', 'win'].includes(dialog))
      act('back')
    else if (k === 'KeyI' && dialog === 'journal') hide()
    else if (k === 'KeyX' && dialog === 'journal') cycleMineral()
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
  if (p.ritual) {
    if (k === 'Enter' || k === 'Space') {
      e.preventDefault()
      finishRitual()
    }
    if (k === 'Escape') pause()
    return
  }
  if (p.board?.open) {
    e.preventDefault()
    boardInput(k)
    return
  }
  if (k === 'Enter') p.speech = 0
  keys.add(k)
  if (k === 'Escape') pause()
  if (k === 'KeyE') {
    interact()
    return
  }
  if (k === 'KeyI') journal()
  if (k === 'KeyJ') recap()
  if (k === 'KeyQ') heal()
  if (k === 'KeyH' && s.isle === 7 && !tuned(s))
    toast('Agathe points to bell ' + (hint(s) + 1) + ' from the left')
  if (k === 'KeyL') lockToggle()
  if (k === 'KeyF') attack(true)
  if (k === 'Tab') wheel()
  if (k === 'Space') {
    e.preventDefault()
    p.jumpBuffer = 0.14
  }
  if (k === 'ControlLeft' || k === 'KeyV') tryDodge()
  if (k === 'KeyX') cycleMineral()
  if (k === 'KeyR') reload()
  if (k === 'KeyC') usePower()
  if (k.startsWith('Digit') && +k.at(-1) > 0 && +k.at(-1) <= s.powers)
    equip(+k.at(-1) - 1)
}
const striking = (e) => e.hp > 0 && (e.target || e.next || e.roar > 0)
function move(dt) {
  if (p.ritual) {
    const r = p.ritual
    const before = r.t
    r.t += dt
    if (before < r.duration * 0.55 && r.t >= r.duration * 0.55)
      play('briNote4_1')
    if (r.t >= r.duration) finishRitual()
    return
  }
  updateBoard(dt)
  if (p.board?.open) return
  if (!s.foes.some(striking)) voice(p, dt)
  if (p.knock > 0) {
    p.knock -= dt
    if (p.knock <= 0) play('briNote4_1')
  }
  const held = (k) => +keys.has(k)
  const prevDash = p.dash
  for (const k of [
    'hurt',
    'landing',
    'shield',
    'power',
    'heal',
    'pickup',
    'channel',
    'attack',
    'dash',
    'evade',
    'dodgeBuffer',
    'dodge',
    'inv',
    'tuning',
    'counter',
    'chain',
    'jumpBuffer',
  ])
    p[k] -= dt
  if (p.dodgeBuffer > 0 && p.dodge <= 0) tryDodge()
  if (p.kick > 0) p.kick -= dt
  track(dt)
  p.focus = p.aim ? Math.min(0.6, p.focus + dt) : 0
  p.grace = p.air ? p.grace - dt : 0.11
  if (p.grace > 0 && p.jumpBuffer > 0) {
    p.launchSpeed = p.vy = 9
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
  const heading = p.walk ? Math.atan2(dx, dz) : s.yaw
  if (p.dash > 0) p.angle = p.dashHeading
  else if (p.aim) p.angle = s.yaw
  else if (p.lock && p.attack <= 0)
    p.angle = Math.atan2(p.lock.x - s.x, p.lock.z - s.z)
  else if (p.walk && p.attack <= 0) p.angle = heading
  const wasAir = p.air
  world.platform(s, dt, p)
  if (p.ride && !p.ride.lift && s.isle === 2) {
    narrate(s, p, 'ferry')
    if (
      s.history[7]?.ending === 'send' &&
      p.ride.hold > 0 &&
      p.crossing !== p.ride.sign
    ) {
      play('briNote4_1', 1.18)
      p.crossing = p.ride.sign
    }
  }
  const drift = p.air ? dt : 0
  if (p.air) {
    const damping = Math.exp(-dt * (p.walk ? 4 : 1.75))
    p.driftX *= damping
    p.driftZ *= damping
  }
  const dodging = prevDash > 0 || p.dash > 0
  const travel = dodging
    ? dashDistance *
      (dashProgress(p.dash) - dashProgress(prevDash > 0 ? prevDash : p.dash))
    : p.walk
      ? (p.aim || p.attack > 0 ? 2.5 : p.run ? 7 : 4.7) * dt
      : 0
  const forwardStep = (t) => clamp01(t) ** 2 * (3 - 2 * clamp01(t))
  const lunge =
    p.stepIn && p.impact > 0 && !p.air && !dodging
      ? p.stepIn *
        (forwardStep(p.impact / p.contact) -
          forwardStep((p.impact - dt) / p.contact))
      : 0
  const bearing = dodging ? p.dashHeading : heading
  const impactSpeed = -p.vy
  world.movePlayer(
    s,
    p,
    Math.sin(bearing) * travel + drift * p.driftX + lunge * Math.sin(p.angle),
    Math.cos(bearing) * travel + drift * p.driftZ + lunge * Math.cos(p.angle),
    dt,
  )
  if (wasAir && !p.air) {
    p.landing = impactSpeed > 2.5 ? 0.26 : 0
    p.impactWeight = clamp01(impactSpeed / 10)
  }
  if (p.pendingSave && !p.air && !p.ride && !p.board?.slide) save()
  // Checkpoint the permanent landings along the long ascent, never a moving surface.
  if (s.isle === 5 && s.stairs && !s.pads[0] && !p.air && !p.ride) {
    const tier =
      s.y >= 96.8 && s.z > 18
        ? 3
        : s.y >= 89 && s.x > 14
          ? 2
          : s.y >= 80 && s.x < -12 && s.z > 15.5
            ? 1
            : 0
    if (tier > (s.tier || 0)) {
      s.tier = tier
      save()
      toast('Ascent saved · ' + tier + ' / 3')
    }
  }
  if (!s.companion && distance(s, agathe) < 2.5) interact()
  if (s.y < levels[s.isle - 1].portals[s.isle === 1 ? 2 : s.isle - 1][1] - 18) {
    act('continue')
    return
  }
  levels[s.isle - 1].plates.forEach((plate, i) => {
    if (!s.pads[i] && distance(s, plate) < 1.36) {
      s.pads[i] = true
      play('briNote4_1')
      if (s.isle === 1) {
        narrate(s, p, 'first')
        changeMineral(i + 1)
        toast(
          (ready(s) ? 'Portal open · ' : '') +
            minerals[i + 1].name +
            ' equipped · ' +
            minerals[i + 1].perk,
        )
      } else {
        if (s.isle === 2) narrate(s, p, 'bell')
        toast(
          s.isle === 2
            ? 'Shift token recovered · I to inspect'
            : ready(s)
              ? 'Portal open'
              : 'Switch activated',
        )
      }
      save()
    }
  })
  updateShots(dt)
  fight(dt)
  if (p.lock?.hp <= 0) focusOn(null)
}
function set(selector, html) {
  let el = $(selector)
  if (el.last !== html) {
    el.innerHTML = html
    el.last = html
  }
}
function hud() {
  set(
    '#chimes',
    s.isle === 7 && !tuned(s)
      ? '<div>' +
          s.bells
            .map(
              (lit, i) =>
                '<b class="' + (lit ? 'lit' : '') + '">' + (i + 1) + '</b>',
            )
            .join('') +
          '</div>Ring a bell to flip it and its neighbors · <kbd>H</kbd> Hint'
      : '',
  )
  const bOpen = !!p.board?.open,
    r = p.ritual
  $('main').classList.toggle('table', bOpen)
  $('main').classList.toggle('ritual', !!r)
  $('#board').hidden = !bOpen
  $('#cinema').hidden = !r
  if (bOpen) return
  if (r) {
    const [speaker, line] =
      lines[r.key][Math.min(lines[r.key].length - 1, Math.floor(r.t / 4.8))]
    set(
      '#cinema',
      '<header>' +
        (r.key === 'air' ? 'The last breath' : 'A fire that remembers') +
        '</header><section><strong>' +
        speaker +
        '</strong>' +
        line +
        '</section><small>Enter · Skip</small>',
    )
    return
  }
  set(
    '#voice',
    p.caption && !s.foes.some(striking)
      ? '<strong>' + p.caption.speaker + '</strong>' + p.caption.text
      : '',
  )
  const a = near()
  const warning = s.foes
    .filter((e) => e.hp > 0 && e.target && danger(e.target, s))
    .sort((a, b) => a.wait - b.wait)[0]
  set(
    '#hint',
    warning
      ? ''
      : a
        ? '<kbd>E</kbd> ' + a[0]
        : p.aim
          ? p.focus >= 0.6
            ? 'Focused shot'
            : 'Hold to focus'
          : '',
  )
  set(
    '#quest',
    '<h3>Isle ' +
      s.isle +
      '</h3><div>' +
      chapters[s.isle - 1] +
      '</div>' +
      objective(s)[0],
  )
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
      '</div>' +
      (available(s).length > 1
        ? '<div class="mineral" style="color:' +
          tint(s) +
          '"><kbd>X</kbd> Cycle mineral · ' +
          minerals[s.mineral].name +
          '<span>' +
          minerals[s.mineral].perk +
          '</span></div>'
        : '') +
      (s.companion
        ? '<div class="ammo" style="--ore:' +
          colors[s.spell] +
          '">' +
          Array.from(
            { length: 6 },
            (_, i) => '<i class="' + (s.ammo > i ? 'loaded' : '') + '"></i>',
          ).join('') +
          '<span>' +
          (p.reload > 0 ? 'Reloading' : s.ammo + ' / 6') +
          '</span></div><div class="attune" style="color:' +
          colors[s.spell] +
          '"><kbd>C</kbd> ' +
          (p.shield > 0
            ? 'Guard · ' + p.shield.toFixed(1)
            : powers[s.spell] +
              (p.power > 0
                ? ' · ' + p.power.toFixed(1)
                : s.mana < 3
                  ? ' · 3 mana'
                  : '')) +
          '</div>'
        : ''),
  )
  set(
    '#hotbar',
    btn('heal', '<kbd>Q</kbd> Heal × ' + s.food) +
      (s.companion ? btn('wheel', '<kbd>Tab</kbd> ' + spells[s.spell]) : '') +
      btn('journal', '<kbd>I</kbd> Inventory') +
      (s.trial ? '' : btn('story', '<kbd>J</kbd> Story')) +
      btn('pause', '<kbd>Esc</kbd> Pause'),
  )
  const b = s.foes.find((e) => e.boss && e.engaged && e.hp > 0)
  const nearby = s.foes.find((e) => e.hp > 0 && e.engaged && dist(e) < 15)
  const activeFoe = warning || b || p.lock || nearby
  $('main').classList.toggle('duel', !!activeFoe)
  $('#hotbar').hidden = p.aim || !!activeFoe
  set(
    '#boss',
    b
      ? '<h3>' +
          (s.trial ? trials[s.trial].name : wardens[s.isle]) +
          '</h3><div class="bar"><b style="width:' +
          (100 * b.hp) / b.max +
          '%"></b></div><small>' +
          (b.enraged ? 'Phase II' : 'Phase I') +
          (b.resist > 0 ? ' · Fortified' : '') +
          '</small>'
      : '',
  )
  const cue = $('#cue')
  const attack = activeFoe?.target
  let text = '',
    mode = '',
    charge = 0
  if (activeFoe?.roar > 0) text = 'Paired strikes'
  else if (attack) {
    charge = 1 - activeFoe.wait / attack.duration
    const label =
      attacks[attack.kind] +
      (attack.second ? ' · 2/2' : attack.follow ? ' · 1/2' : '')
    const guarding = warning && p.shield > warning.wait
    const ready = !!warning && warning.wait <= perfectWindow && p.dodge <= 0.15
    mode = guarding ? 'clear' : ready ? 'evade' : warning ? 'danger' : 'clear'
    text =
      label +
      '<small>' +
      (guarding
        ? 'Guard active'
        : warning
          ? ready
            ? '<kbd>V</kbd> Dodge now'
            : attack.half
              ? 'Leave the lane'
              : 'Move clear'
          : 'Clear') +
      '</small>'
  } else if (activeFoe?.next) text = 'Second strike'
  else if (activeFoe && isOpen(activeFoe)) {
    mode = 'open'
    text = activeFoe.stun > 0 ? 'Staggered · Strike' : 'Opening · Strike'
  } else if (p.counter > 0) {
    mode = 'open'
    text = 'Counter ready'
  }
  cue.className = mode
  cue.style.setProperty('--charge', charge)
  set('#cue', text)
  set(
    '#focus',
    activeFoe
      ? '<kbd>L</kbd> ' + (p.lock ? 'Release lock' : 'Lock target')
      : '',
  )
}
let previous = performance.now()
function tick(now) {
  const dt = Math.min(0.05, (now - previous) / 1000)
  previous = now
  if (active()) {
    // Briefly hold a connected strike, never stall input or the render loop.
    const hold = Math.min(p.pauseHit, dt)
    p.pauseHit -= hold
    const elapsed = dt - hold * 0.8
    clock += elapsed
    const steps = Math.max(1, Math.ceil(elapsed * 90))
    for (let i = 0; i < steps && active(); i++) move(elapsed / steps)
    if (active()) {
      world.draw(s, elapsed, clock, p)
      hud()
    }
  }
  requestAnimationFrame(tick)
}
home()
requestAnimationFrame(tick)
