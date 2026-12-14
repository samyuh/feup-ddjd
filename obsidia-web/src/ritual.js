import * as T from 'three'
import { colors } from './campaign'

const sweep = new T.TorusGeometry(1, 0.009, 8, 120)
const V = (...xyz) => new T.Vector3(...xyz)
const smooth = T.MathUtils.smoothstep

// Two matching cross sections replace the black glass from the roots upwards.
export function shrine(root, altar, cores, element, physics) {
  const color = colors[element]
  // Pick a continuous camera arc through a gap in the original ring of pillars.
  const focus = altar.clone().add(V(0, 5.9, 0))
  function chooseAngle(start) {
    let best = start,
      score = -Infinity
    for (let i = 0; i < 36; i++) {
      const angle = start + (Math.PI * i) / 18
      let value = Math.cos(angle - start) * 2
      for (const side of [-0.42, -0.22, 0, 0.22, 0.42]) {
        for (const y of [-0.06, 0.14, 0.3]) {
          const dir = V(
            Math.sin(angle + side),
            y,
            Math.cos(angle + side),
          ).normalize()
          value += Math.min(19, physics.trace(focus, dir, 20))
        }
      }
      if (value > score) {
        best = angle
        score = value
      }
    }
    return best
  }
  const up = new T.Plane(V(0, 1, 0)),
    down = new T.Plane(V(0, -1, 0))
  const materials = []
  for (const m of cores) {
    const pure = m.name.startsWith('pure')
    const cut = (mat) => {
      const fresh = mat.clone()
      fresh.onBeforeCompile = mat.onBeforeCompile
      fresh.clippingPlanes = [pure ? down : up]
      fresh.clipShadows = true
      materials.push(fresh)
      return fresh
    }
    m.material = Array.isArray(m.material)
      ? m.material.map(cut)
      : cut(m.material)
    m.frustumCulled = false
  }
  const light = new T.PointLight(color, 0, 24)
  const band = new T.Mesh(
    sweep,
    new T.MeshBasicMaterial({
      color: new T.Color(color).multiplyScalar(5),
      depthWrite: false,
      transparent: true,
      blending: T.AdditiveBlending,
    }),
  )
  band.rotation.x = -Math.PI / 2
  root.add(light, band)
  function animate(s, p, camera, player, companion) {
    const r = p.ritual
    const t = r ? r.t / r.duration : s.purified ? 1 : 0
    const level = altar.y + 14 * smooth(t, 0.23, 0.79)
    up.constant = -level
    down.constant = level
    for (const m of cores)
      m.visible = m.name.startsWith('pure') ? t > 0.23 : t < 0.79
    band.visible = !!r
    light.intensity = s.purified ? 32 : 0
    light.position.copy(altar).y += 6
    if (!r) return
    const fade = smooth(t, 0, 0.13) * (1 - smooth(t, 0.88, 1))
    const angle = Math.atan2(s.x - altar.x, s.z - altar.z)
    r.angle ??= chooseAngle(angle)
    const arc = r.angle + 0.38 * (t - 0.46)
    const radius = Math.max(16, 18 / camera.aspect) + 2 * Math.cos(t * 6)
    const eye = altar
      .clone()
      .add(V(radius * Math.sin(arc), 6 + 4 * t, radius * Math.cos(arc)))
    const q = new T.Quaternion().setFromRotationMatrix(
      new T.Matrix4().lookAt(eye, focus, camera.up),
    )
    camera.position.lerp(eye, fade)
    camera.quaternion.slerp(q, fade)
    camera.updateMatrixWorld()
    player.m.visible = true
    player.m.rotation.y = angle
    const theta = angle + r.t * 1.14
    const orbit = altar
      .clone()
      .add(
        V(
          7.5 * Math.sin(theta),
          4.6 + 4.8 * Math.sin(t * Math.PI),
          7.5 * Math.cos(theta),
        ),
      )
    companion.m.position.lerp(orbit, fade)
    companion.m.rotation.y = theta
    band.position.copy(altar)
    band.position.y = altar.y + 2 + 10 * smooth(t, 0.23, 0.79)
    band.scale.setScalar(1 + 6.15 * fade + 14 * smooth(t, 0.7, 0.98))
    band.material.opacity = 0.52 * fade
    light.position.y = band.position.y + 0.45
    light.intensity = fade * (170 + 350 * Math.sin(t * Math.PI) ** 6)
  }
  return {
    animate,
    dispose() {
      materials.forEach((m) => m.dispose())
      band.material.dispose()
    },
  }
}
