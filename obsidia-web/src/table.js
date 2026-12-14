import * as T from 'three'
import {
  center,
  deck,
  position,
  moves,
  targets,
  progress,
  notation,
} from './board'
const V = (...xyz) => new T.Vector3(...xyz)
export function table(root, island) {
  const group = new T.Group()
  root.add(group)
  const slab = new T.BoxGeometry(1.66, 0.047, 1.66)
  const paints = [0x263244, 0x897761, 0x137579, 0xcc9431, 0x47754f].map(
    (color, i) =>
      new T.MeshStandardMaterial({
        color,
        roughness: 0.65,
        metalness: 0.24,
        emissive: color,
        emissiveIntensity: i < 2 ? 0.13 : 0.54,
      }),
  )
  const tiles = Array.from({ length: 36 }, (_, n) => {
    const mesh = new T.Mesh(slab, paints[(n + Math.floor(n / 6)) % 2])
    mesh.position.fromArray(position(n))
    mesh.receiveShadow = true
    group.add(mesh)
    return mesh
  })
  const above = ['island5_platforms', 'island5_fachada'].map((name) =>
    island.getObjectByName(name),
  )
  return {
    view(camera, b) {
      for (const part of above) if (part) part.visible = !b.open
      const legal = moves(b, b.selected)
      for (const [n, tile] of tiles.entries()) {
        const i = b.cells.indexOf(n)
        const color =
          i >= 0 && b.selected === i
            ? 3
            : legal.includes(n)
              ? 2
              : targets.includes(n)
                ? 4
                : (n + Math.floor(n / 6)) % 2
        tile.material = paints[color]
      }
      const zoom = b.open ? 2.45 : 1
      if (camera.zoom !== zoom) {
        camera.zoom = zoom
        camera.updateProjectionMatrix()
      }
      if (!b.open) return
      const d =
        zoom *
        Math.max(12.6, (camera.aspect < 1.2 ? 10.4 : 20.9) / camera.aspect)
      camera.position.set(center[0], deck + d, center[2] + 0.025)
      camera.lookAt(V(...center))
      camera.updateMatrixWorld()
    },
    dispose() {
      slab.dispose()
      paints.forEach((m) => m.dispose())
      group.removeFromParent()
    },
  }
}
export function boardLabels(el, camera, b, blocks) {
  const label = (index, pos, cls, text, description) => {
    const p = V(...pos).project(camera)
    return (
      '<button data-cell="' +
      index +
      '" aria-label="' +
      description +
      '" class="' +
      cls +
      '" style="left:' +
      (p.x + 1) * 50 +
      '%;top:' +
      (1 - p.y) * 50 +
      '%"><span>' +
      text +
      '</span></button>'
    )
  }
  const legal = moves(b, b.selected)
  const spacing =
    V(...position(1)).project(camera).x - V(...position(0)).project(camera).x
  el.style.setProperty('--cell', spacing * 49 + 'vw')
  let html = ''
  for (let i = 0; i < 6; i++) {
    for (const axis of [0, 2]) {
      const pos = position(axis === 0 ? i : i * 6)
      pos[axis === 0 ? 2 : 0] -= 1.36
      const pt = V(...pos).project(camera)
      html +=
        '<span class="coord" style="left:' +
        (pt.x + 1) * 50 +
        '%;top:' +
        (1 - pt.y) * 50 +
        '%">' +
        (axis === 0 ? 'ABCDEF'[i] : i + 1) +
        '</span>'
    }
  }
  for (let n = 0; n < 36; n++) {
    const i = b.cells.indexOf(n)
    const target = targets.indexOf(n) + 1
    const allowed = legal.includes(n)
    const pos = position(n)
    if (i >= 0) {
      // Project the whole footprint at deck level to keep corner towers selectable.
      const rank = b.numbers[i]
      const cls =
        'piece' +
        (b.selected === i ? ' picked' : '') +
        (target === rank ? ' placed' : '')
      const pt = blocks[i].slice()
      pt[1] += 0.14
      html += label(n, pt, cls, rank, 'Stone ' + rank + ' on ' + notation(n))
    } else {
      html += label(
        n,
        pos,
        (allowed ? 'legal ' : '') + (target ? 'goal' : ''),
        target || (allowed ? '✦' : '·'),
        notation(n) + (target ? ' goal ' + target : ''),
      )
    }
  }
  const goal = targets[b.numbers[b.selected] - 1]
  const status =
    b.selected < 0
      ? 'Select a stone'
      : 'Stone ' + b.numbers[b.selected] + ' → ' + notation(goal)

  html +=
    '<header>THE SEVEN STEPS <b>' +
    progress(b) +
    ' / 7</b></header><aside>' +
    status +
    '<small>Match each stone to its numbered square. Move straight across clear squares.</small><small>1–7 select · Arrows slide</small><button data-board="undo">Undo · Z</button><button data-board="reset">Reset · R</button><button data-board="exit">Leave · Esc</button></aside>'
  if (el.last !== html) {
    el.innerHTML = html
    el.last = html
  }
}
