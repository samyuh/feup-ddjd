import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// Keys are the original story flags, so a returning player's case fills itself.
const records = [
  [
    1,
    'The kitchen key',
    'Galena’s house',
    'A brass key, warm on one side. Flour has worked its way into the teeth.',
    'Gale, the front step sticks in the rain. Lift the door with your shoulder. If you’re back before me, put a bowl out for your uncle.',
    'He gave me my own key that morning. I’d been asking since I was six. I never got to try it.',
  ],
  [
    'join',
    'A folded map',
    'Agathe’s shell',
    'A shopping list folded into six squares. The ink runs straight across the creases.',
    'Milk. Lamp oil. Two small hinges for the box. Sugar if there’s any left.',
    'Hold it to the light and the roads meet. Dad drew the cuts over a map of the town. Our street ends at the edge of his thumbprint.',
  ],
  [
    'bell',
    'Shift token',
    'Foundry landing',
    'The number 17 is punched through a wheel of blue enamel. The cord snapped under tension.',
    'Night shift. Account for all six crews before sounding the bell. A lit lamp means the last miner of that crew is aboard.',
    'Four words scratched with a nail. “Count the empty chairs.” The tally beside them is one short.',
  ],
  [
    'fire',
    'Furnace seal',
    'Ferrum’s forge',
    'A black stone in a copper cage. Where the metal melted, a second signature shows through.',
    'Emergency release authorized. Cut away the furnace floor. One operator must remain below to pull the pin by hand.',
    'The first signature is Ferrum’s. Someone crossed it out and wrote our family name. I know the way Dad made his G.',
  ],
  [
    'scroll',
    'The missing line',
    'Notebook island',
    'Two leaves of a notebook sewn together with a single red thread.',
    'Stone holds a moment. Fire gives it motion. Air carries it away. If the hands cross, read the outer ring first.',
    'A message between the leaves. “Zeph, when the ferry clears the fire, finish the stroke. Promise me you’ll go home.”',
  ],
  [
    'stairs',
    'The seventh step',
    'The training board',
    'A little model staircase. Seven steps on top. A tune cut into the underside.',
    'One foot, then the other. You can lift the whole stair if you like, but you still have to land on every step.',
    'The last step is worn smooth. I used to sit there for hours. He’d sit on the other side of the door and knock until I answered.',
  ],
  [
    'air',
    'Keeper’s watch',
    'Zephyr’s tower',
    'A hairline crack splits the glass between eleven and twelve.',
    'Day 4,016. My brother said one minute. Every morning I tell myself it might still be that minute.',
    'The spring is loose. I can wind it again. I leave it alone.',
  ],
  [
    'still',
    'Brass tongue',
    'The bell above the clouds',
    'A tiny clapper caught in the gears of a tower clock. It fits inside Agathe’s shell.',
    'Two small dents. One more, a hand’s width away. The marks are bright under eleven years of soot.',
    'Agathe carried his voice out. The clock kept repeating the last order it heard. All this time I thought it was him asking us to wait.',
  ],
]
export function collection(s) {
  // Saves from before the journal only recorded island and ability progress.
  const recovered = new Set([1, ...s.memories])
  const island = (i) => (s.isle === i ? s : s.history?.[i])
  if (s.companion) recovered.add('join')
  if (island(2)?.pads?.some(Boolean) || s.isle > 2) recovered.add('bell')
  if (island(3)?.purified || s.isle > 3) recovered.add('fire')
  if (s.scroll || s.isle > 4) recovered.add('scroll')
  if (island(5)?.stairs || s.isle > 5) recovered.add('stairs')
  if (island(6)?.purified || s.isle > 6) recovered.add('air')
  return records.filter(([key]) => recovered.has(key))
}
let renderer
export function inspect(host, key, environment) {
  if (!renderer) {
    renderer = new T.WebGLRenderer({ antialias: true, alpha: true })
    renderer.toneMapping = T.ACESFilmicToneMapping
  }
  const canvas = renderer.domElement
  host.append(canvas)
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(33, 1, 0.1, 30)
  camera.position.z = 6
  scene.environment = environment
  const obj = new T.Group()
  scene.add(obj, new T.HemisphereLight(0xfffaff, 0x966cad, 1.56))
  const lamp = new T.DirectionalLight(0xffdb9c, 4.7)
  lamp.position.set(3, 5, 4)
  scene.add(lamp)
  const metal = (color, m = 0.72) =>
    new T.MeshStandardMaterial({ color, metalness: m, roughness: 0.31 })
  const gold = metal(0xe9aa55),
    ink = metal(0x342137, 0.23),
    blue = metal(0x214664),
    paper = metal(0xe2bc7c, 0.04),
    ruby = metal(0xa02642, 0.35)
  function piece(g, m, x = 0, y = 0, z = 0) {
    const o = new T.Mesh(g, m)
    obj.add(o)
    o.position.set(x, y, z)
    return o
  }
  const ring = (r, w, y = 0, z = 0) =>
    piece(new T.TorusGeometry(r, w, 12, 64), gold, 0, y, z)
  const box = (x, y, z, w, h, d, m) =>
    piece(new RoundedBoxGeometry(w, h, d, 2, 0.028), m, x, y, z)
  const gem = (x, y, z, r, m) => piece(new T.OctahedronGeometry(r), m, x, y, z)
  if (key === 1) {
    ring(0.48, 0.092, 0.73)
    ring(0.28, 0.034, 0.73)
    gem(0, 0.73, 0, 0.24, ruby)
    piece(new T.CylinderGeometry(0.087, 0.12, 1.65, 14), gold, 0, -0.52)
    for (const y of [-0.03, -0.21, -0.85])
      piece(new T.CylinderGeometry(0.161, 0.16, 0.07, 12), gold, 0, y)
    for (const y of [-1, -1.25]) box(0.2, y, 0, 0.48, 0.12, 0.19, gold)
    obj.rotation.z = -0.42
  } else if (key === 'join' || key === 'scroll') {
    const book = key === 'scroll'
    if (book) box(0, 0, -0.09, 2.1, 2.49, 0.21, ink)
    for (let i = 0; i < 2; i++) {
      const x = i - 0.5
      box(x, 0, 0, 0.98, 2.29, 0.17, paper).rotation.y = (i - 0.5) * -0.24
      for (let j = 0; j < 12; j++) {
        const len = 0.53 + 0.24 * Math.cos(i + j * 3)
        const line = box(
          x - 0.39 + len * 0.5,
          0.92 - j * 0.163,
          0.11,
          len,
          0.018,
          0.015,
          ink,
        )
        line.rotation.z = book ? 0 : Math.sin(j) * 0.41
      }
    }
    box(0, 0, 0.135, 2.15, 0.095, 0.07, ruby)
    piece(
      new T.CylinderGeometry(0.24, 0.23, 0.09, 18),
      ruby,
      0.13,
      0,
      0.2,
    ).rotation.x = Math.PI / 2
    gem(0.13, 0, 0.27, 0.12, gold)
  } else if (key === 'stairs') {
    for (let i = 0; i < 7; i++) {
      box(i * 0.29 - 0.87, i * 0.29 - 0.85, 0, 0.31, 0.29, 1.24, blue)
      box(i * 0.29 - 0.87, i * 0.29 - 0.7, 0, 0.33, 0.06, 1.29, gold)
      gem(i * 0.29 - 0.87, i * 0.29 - 0.85, 0.62, 0.077, gold)
    }
    obj.rotation.y = -0.43
  } else if (key === 'fire' || key === 'still') {
    gem(0, 0, 0, 0.84, key === 'fire' ? ink : gold).scale.y = 1.48
    for (let i = 0; i < 4; i++) {
      const rail = ring(0.78, 0.045)
      rail.scale.y = 1.56
      rail.rotation.y = (i * Math.PI) / 4
    }
    ring(0.94, 0.07).rotation.x = Math.PI / 2
    ring(0.72, 0.035).rotation.x = Math.PI / 2
    gem(0, 0, 0.88, 0.18, ruby)
  } else {
    const watch = key === 'air'
    piece(new T.CylinderGeometry(1.03, 1.08, 0.22, 64), blue).rotation.x =
      Math.PI / 2
    ring(1.04, 0.086)
    ring(0.79, 0.032, 0, 0.13)
    ring(0.22, 0.047, 1.24)
    for (let j = 0; j < 12; j++) {
      const t = (j * Math.PI) / 6
      box(
        0.9 * Math.sin(t),
        0.9 * Math.cos(t),
        0.13,
        0.052,
        0.131,
        0.05,
        gold,
      ).rotation.z = -t
    }
    if (watch) {
      box(-0.17, 0.304, 0.15, 0.062, 0.76, 0.045, gold).rotation.z = 0.5
      box(0.18, 0.22, 0.21, 0.068, 0.62, 0.046, gold).rotation.z = -0.67
    } else
      for (let i = 0; i < 6; i++)
        gem(
          Math.sin((i * Math.PI) / 3) * 0.51,
          Math.cos((i * Math.PI) / 3) * 0.51,
          0.116,
          0.16,
          gold,
        )
    gem(0, 0, 0.2, 0.17, ruby)
  }
  const rest = obj.rotation.clone()
  let yaw = -0.35,
    pitch = 0.12
  function draw() {
    obj.rotation.set(rest.x + pitch, rest.y + yaw, rest.z, 'YXZ')
    renderer.render(scene, camera)
  }
  const observer = new ResizeObserver(() => {
    const w = host.clientWidth,
      h = host.clientHeight
    if (!w || !h) return
    camera.aspect = w / h
    camera.position.z = 6 / Math.min(1, camera.aspect)
    camera.updateProjectionMatrix()
    renderer.setSize(w * 2, h * 2, false)
    draw()
  })
  observer.observe(host)
  canvas.onpointerdown = (e) => canvas.setPointerCapture(e.pointerId)
  canvas.onpointermove = (e) => {
    if (!canvas.hasPointerCapture(e.pointerId)) return
    yaw += e.movementX * 0.015
    pitch = T.MathUtils.clamp(pitch + e.movementY * 0.014, -1.4, 1.4)
    draw()
  }
  return {
    flip() {
      yaw += Math.PI
      draw()
    },
    dispose() {
      observer.disconnect()
      canvas.onpointerdown = canvas.onpointermove = null
      canvas.remove()
      obj.children.forEach((o) => o.geometry.dispose())
      for (const m of [gold, ink, blue, paper, ruby]) m.dispose()
    },
  }
}
