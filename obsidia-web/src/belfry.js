import * as T from 'three'
import { bells, heart, threshold, tuned } from './chimes'
const pi = Math.PI
// A ruined clock face forms the fighting floor. The chimes lift clear once
// the clock wakes, keeping every attack lane visible from the shoulder camera.
export function belfryView(root, s, stone) {
  const geometries = new Set(),
    paints = []
  function metal(color, emissive = 0) {
    const m = new T.MeshStandardMaterial({
      color,
      emissive,
      roughness: 0.29,
      metalness: 0.63,
    })
    paints.push(m)
    return m
  }
  const brass = metal(0xe4a454, 0x331600),
    dark = metal(0x302440),
    lit = metal(0xffcc66, 0xff950f),
    violet = metal(0x8356ff, 0x6327ff)
  function group(parent, x, y, z) {
    const g = new T.Group()
    parent.add(g)
    g.position.set(x, y, z)
    return g
  }
  function mesh(parent, g, m, x = 0, y = 0, z = 0) {
    geometries.add(g)
    const obj = new T.Mesh(g, m)
    obj.position.set(x, y, z)
    obj.castShadow = obj.receiveShadow = true
    parent.add(obj)
    return obj
  }
  const hoop = (r, w) => new T.TorusGeometry(r, w, 8, 72)
  const cut = new T.OctahedronGeometry(1)
  const gateway = group(root, ...(s.isle === 6 ? threshold : [0, 54, 18]))
  if (s.isle === 6) gateway.rotation.y = pi / 2
  mesh(gateway, hoop(2, 0.17), brass, 0, 1.68)
  mesh(gateway, hoop(1.74, 0.046), violet, 0, 1.68)
  const halo = group(gateway, 0, 1.68, 0)
  for (let i = 0; i < 12; i++) {
    const t = (i * pi) / 6
    mesh(
      halo,
      cut,
      i % 3 ? brass : lit,
      2 * Math.sin(t),
      2 * Math.cos(t),
    ).scale.setScalar(0.24)
  }
  const view = {
    gateway,
    update(t) {
      gateway.visible = s.isle === 7 || s.purified
      halo.rotation.z = t * 0.22
    },
    dispose() {
      geometries.forEach((g) => g.dispose())
      paints.forEach((m) => m.dispose())
    },
  }
  if (s.isle === 6) return view
  const island = group(root, 0, 54, 0)
  mesh(island, new T.CylinderGeometry(21, 19, 3, 80), stone, 0, -1.5)
  const column = new T.CylinderGeometry(0.69, 0.94, 1, 12)
  const capital = new T.CylinderGeometry(1.16, 1.04, 0.44, 12)
  const arch = new T.TorusGeometry(3.13, 0.53, 8, 24, pi)
  const key = new T.BoxGeometry(0.14, 0.07, 1.4)
  for (let i = 0; i < 60; i++) {
    const t = (pi * i) / 30
    const mark = mesh(root, key, brass, 14 * Math.sin(t), 54, 14 * Math.cos(t))
    mark.rotation.y = t
    if (i % 5 === 0) mark.scale.set(4, 1, 2.4)
    if (i % 3 || i === 0) continue
    const h = i >= 21 && i <= 39 ? 9 : 2 + 4 * Math.sin(i) ** 2
    const pier = group(island, 19.5 * Math.sin(t), 0, 19.5 * Math.cos(t))
    mesh(pier, column, stone, 0, h / 2).scale.y = h
    for (const y of [0.2, 0.7, h - 0.4, h]) mesh(pier, capital, stone, 0, y)
    mesh(pier, cut, brass, 0, h + 1.12).scale.set(0.38, 1.2, 0.38)
    if (i >= 21 && i < 39) {
      const a = t + pi / 20
      mesh(
        island,
        arch,
        stone,
        19.26 * Math.sin(a),
        h,
        19.26 * Math.cos(a),
      ).rotation.y = a
    }
  }
  for (const r of [3, 12.4, 12.7, 15.7])
    mesh(root, hoop(r, 0.048), brass, 0, 54).rotation.x = pi / 2
  const bell = new T.LatheGeometry(
    [
      [0.04, 1],
      [0.28, 0.96],
      [0.44, 0.78],
      [0.52, 0.25],
      [0.76, 0.04],
      [0.76, -0.07],
      [0.67, -0.07],
      [0.43, 0.2],
      [0.35, 0.76],
      [0.04, 0.84],
    ].map((p) => new T.Vector2(...p)),
    32,
  )
  const row = bells.map((pos) => {
    const g = group(root, ...pos)
    mesh(g, hoop(1.22, 0.07), brass, 0, 1.52)
    mesh(g, bell, brass, 0, 1.3)
    mesh(g, hoop(0.76, 0.05), brass, 0, 1.35).rotation.x = pi / 2
    const clapper = mesh(g, cut, dark, 0, 0.98)
    clapper.scale.set(0.32, 0.54, 0.32)
    const ring = mesh(g, hoop(1.08, 0.054), dark, 0, 1.52)
    const base = mesh(root, hoop(1.25, 0.06), dark, ...pos)
    base.rotation.x = pi / 2
    return { g, clapper, ring, base }
  })
  const m = group(root, ...heart)
  const dial = group(m, 0, 2.3, 0)
  const core = mesh(dial, new T.DodecahedronGeometry(1.14), violet)
  const wheels = [0, 1, 2].map((i) => {
    const wheel = group(dial, 0, 0, 0)
    mesh(wheel, hoop(1.41 + i * 0.35, 0.105), i === 1 ? dark : brass)
    for (let k = 0; k < 12; k++) {
      const a = (k * pi) / 6,
        r = 1.41 + i * 0.35
      const tooth = mesh(
        wheel,
        cut,
        i === 1 ? lit : brass,
        r * Math.sin(a),
        r * Math.cos(a),
      )
      tooth.scale.set(0.125, i === 2 ? 0.52 : 0.24, 0.15)
      tooth.rotation.z = -a
    }
    return wheel
  })
  const pendulum = group(dial, 0, 0, -1.19)
  mesh(pendulum, new T.CylinderGeometry(0.044, 0.094, 1.94), brass, 0, -0.94)
  mesh(pendulum, cut, lit, 0, -1.88).scale.set(0.28, 0.47, 0.28)
  const relic = mesh(root, cut, lit, ...heart)
  relic.scale.set(0.35, 0.76, 0.35)
  // The relic determines the guardian's silhouette as well as its attacks.
  const crown = group(dial, 0, 0, 0)
  const ruby = metal(0xe86a29, 0xb21904),
    ice = metal(0x82e0ff, 0x056388)
  const wings = []
  if (s.trial) {
    pendulum.visible = false
    wheels.forEach((w) => (w.visible = false))
    row.forEach(({ g, base }) => (g.visible = base.visible = false))
    if (s.trial === 'bell') {
      mesh(crown, bell, brass, 0, -0.52).scale.setScalar(2.85)
      mesh(crown, hoop(2.13, 0.1), lit, 0, -0.38).rotation.x = pi / 2
      core.position.y = -1
      core.scale.setScalar(0.78)
      for (let j = 0; j < 8; j++) {
        const a = (pi * j) / 4
        mesh(
          crown,
          cut,
          dark,
          2.52 * Math.cos(a),
          0.38,
          2.52 * Math.sin(a),
        ).scale.set(0.39, 1.08, 0.39)
      }
    } else if (s.trial === 'fire') {
      for (let i = 0; i < 14; i++) {
        const a = (i * pi) / 7
        const blade = mesh(
          crown,
          cut,
          i % 2 ? ruby : dark,
          1.96 * Math.sin(a),
          1.96 * Math.cos(a),
        )
        blade.rotation.z = -a + 0.6
        blade.scale.set(0.36, i % 2 ? 1.31 : 1, 0.44)
      }
      mesh(crown, hoop(1.35, 0.16), brass)
    } else {
      mesh(crown, hoop(1.41, 0.16), brass)
      for (const sign of [-1, 1]) {
        const wing = group(crown, sign * 1.1, 0, 0)
        wings.push(wing)
        for (let j = 0; j < 8; j++) {
          const feather = mesh(
            wing,
            cut,
            j % 2 ? ice : brass,
            sign * (1.72 - 0.11 * j),
            1.35 - j * 0.33,
            0.14 * j,
          )
          feather.rotation.z = -sign * (0.75 + j * 0.14)
          feather.scale.set(0.22, 1.8 - j * 0.09, 0.24)
        }
      }
    }
  }
  const portal = view.update
  const e = s.foes[0]
  island.updateMatrixWorld(true)
  return {
    ...view,
    island,
    m,
    update(t, dt) {
      portal(t)
      const awake = tuned(s)
      row.forEach(({ g, clapper, ring, base }, i) => {
        const on = s.bells[i]
        clapper.material = ring.material = base.material = on ? lit : dark
        g.position.y +=
          ((awake ? 62 : 54) - g.position.y) * (1 - Math.exp(-dt * 3))
        g.rotation.z = Math.sin(t * 2 + i) * (on ? 0.15 : 0.033)
      })
      relic.visible = awake && e.fallen && !s.ending
      relic.position.y = 55.24 + Math.sin(t * 2) * 0.17
      relic.rotation.y = t
      const charge = e.target ? 1 - e.wait / e.target.duration : 0
      dial.position.y = 2.44 + 0.16 * Math.sin(t * 2) + charge * 0.58
      const scale = e.hp ? 1 : Math.max(0, e.death || 0) / 1.26
      dial.scale.setScalar(scale)
      core.rotation.y = t
      core.material =
        e.flash > 0 || charge > 0.77
          ? lit
          : s.trial === 'fire'
            ? ruby
            : s.trial === 'stairs'
              ? ice
              : violet
      if (s.trial === 'bell')
        crown.rotation.z = Math.sin(t * 4) * (0.12 + charge * 0.35)
      if (s.trial === 'fire') crown.rotation.z += dt * (0.53 + charge * 3.4)
      wings.forEach(
        (wing, i) =>
          (wing.rotation.z =
            (i ? 1 : -1) * (0.4 * Math.sin(t * 3) + charge * 0.61)),
      )
      pendulum.rotation.z = Math.sin(t * (e.enraged ? 4 : 2)) * 0.73
      wheels.forEach((w, i) => {
        w.rotation.z += dt * (i === 1 ? -1 : 1) * (0.36 + i * 0.26 + charge * 4)
        w.rotation.y = (1 - charge) * Math.sin(t + i * 2) * 1.12
      })
    },
  }
}
