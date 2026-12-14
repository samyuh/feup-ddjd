import * as T from 'three'

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
const radial = (angle, r, h = 0) =>
  V(Math.sin(angle) * r, h, Math.cos(angle) * r)
const spiral = 2.39996323
const brown = 0x594334
const colors = new Map()
function pigment(hex) {
  if (!colors.has(hex)) colors.set(hex, new T.Color(hex))
  return colors.get(hex)
}

// A continuous sweep follows the stem. The narrow, ridged leaf sections
// close underneath so a leaf has a silhouette even when viewed edge-on.
class Growth {
  positions = []
  colors = []
  uvs = []
  indices = []
  vertex(p, color, shade, u = 0, v = -1) {
    this.uvs.push(u, v)
    this.positions.push(p.x, p.y, p.z)
    this.colors.push(color.r * shade, color.g * shade, color.b * shade)
    return this.positions.length / 3 - 1
  }
  sweep(a, b, curve, axis, profile, hex, tone = 1, sides = 4) {
    const color = pigment(hex)
    const length = b.clone().sub(a)
    const point = (t) =>
      a
        .clone()
        .addScaledVector(length, t)
        .addScaledVector(curve, 4 * t * (1 - t))
    const leaf = sides === 4
    const root = this.vertex(a, color, tone * 0.44, 0, leaf ? 0 : -1)
    let last
    for (const [t, r, d] of profile) {
      const tangent = length
        .clone()
        .addScaledVector(curve, 4 - 8 * t)
        .normalize()
      const normal = V().crossVectors(tangent, axis).normalize()
      const side = V().crossVectors(normal, tangent)
      const center = point(t)
      const ring = this.positions.length / 3
      for (let j = 0; j < sides; j++) {
        const angle = (j * 2 * Math.PI) / sides
        const p = center
          .clone()
          .addScaledVector(side, r * Math.cos(angle))
          .addScaledVector(normal, d * Math.sin(angle))
        this.vertex(
          p,
          color,
          tone * (0.62 + 0.54 * t) * (j === 1 && r > d ? 1.21 : 1),
          Math.cos(angle),
          leaf ? t : -1,
        )
        const k = (j + 1) % sides
        if (last === undefined) this.indices.push(root, ring + k, ring + j)
        else
          this.indices.push(
            last + j,
            last + k,
            ring + j,
            ring + j,
            last + k,
            ring + k,
          )
      }
      last = ring
    }
    const tip = this.vertex(b, color, tone * 1.22, 0, leaf ? 1 : -1)
    for (let j = 0; j < sides; j++)
      this.indices.push(last + j, last + ((j + 1) % sides), tip)
    return point
  }
  stem(a, b, bend, r, hex = brown) {
    const side =
      Math.abs(b.x - a.x) > Math.abs(b.z - a.z) ? V(0, 0, 1) : V(1, 0, 0)
    return this.sweep(
      a,
      b,
      bend,
      side,
      [
        [0.02, r, r],
        [0.47, r * 0.71, r * 0.71],
        [0.86, r * 0.38, r * 0.38],
      ],
      hex,
      1,
      3,
    )
  }
  leaf(base, angle, reach, height, width, hex, tone, arch, detail) {
    const tip = base.clone().add(radial(angle, reach, height))
    const shape = detail
      ? [
          [0.24, 0.75],
          [0.54, 1],
          [0.81, 0.59],
        ]
      : [[0.5, 1]]
    const section = shape.map(([t, w]) => [t, width * w, width * w * 0.14])
    const bend = radial(angle + Math.PI / 2, 0.12 * reach, arch)
    this.sweep(
      base,
      tip,
      bend,
      radial(angle + Math.PI / 2, 1, 0.28 * Math.sin(angle * 7)),
      section,
      hex,
      tone,
    )
  }
  geometry() {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.positions, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uvs, 2))
    g.setAttribute('color', new T.Float32BufferAttribute(this.colors, 3))
    g.setIndex(this.indices)
    g.computeVertexNormals()
    g.computeBoundingSphere()
    return g
  }
}

function broadleaf(g, fine, shrub) {
  const count = shrub ? 7 : 6
  for (let j = 0; j < count; j++) {
    const a = j * spiral
    const tip = radial(a, 0.28 + (0.27 * j) / count, 1 - (0.56 * j) / count)
    const twig = g.stem(V(), tip, radial(a, 0.09, -0.09), 0.014)
    const leaves = fine ? 12 : 7
    for (let i = 0; i < leaves; i++) {
      const angle = a + i * spiral
      const t = 0.24 + (0.76 * i) / (leaves - 1)
      const size =
        (fine ? 0.16 : 0.23) *
        (0.91 + 0.3 * Math.sin(i + 3 * j)) *
        (shrub ? 0.71 : 0.55)
      const shade = shrub && j % 3 === 0 ? 0x8a4724 : 0x8eaa54
      g.leaf(
        twig(t),
        angle,
        size,
        size * (0.54 + 0.42 * Math.cos(i * 17)),
        size * 0.411,
        shade,
        0.64 + 0.73 * t,
        0.017,
        fine,
      )
    }
  }
}
function pine(g, fine) {
  const trunk = g.stem(V(), V(0.06, 1, 0.035), V(-0.03, 0, 0.105), 0.019)
  for (let j = 0; j < (fine ? 15 : 11); j++) {
    const a = j * spiral
    const t = 0.13 + 0.067 * j
    const base = trunk(t),
      size = 0.52 - 0.27 * t
    const tip = base.clone().add(radial(a, size * 0.72, size * 0.48))
    const sprig = g.stem(base, tip, V(0, -0.045, 0.025), 0.009, 0x645233)
    const n = fine ? 17 : 9
    for (let i = 0; i < n; i++) {
      const h = i / n,
        reach = 0.175 - 0.086 * h
      g.leaf(
        sprig(h),
        a + i * spiral,
        reach,
        reach * 0.83,
        fine ? 0.014 : 0.028,
        0x405723,
        1.15 + h * 0.54,
        0.008,
        false,
      )
    }
  }
}
function vine(g, fine) {
  for (let j = 0; j < 3; j++) {
    const a = j * spiral
    const tip = radial(a, 0.33, 0.97 - 0.21 * j)
    const path = g.stem(V(), tip, radial(a, 0.23, 0), 0.009, 0x615c29)
    const n = fine ? 15 : 9
    for (let i = 0; i < n; i++) {
      const h = i / n
      const size = (0.12 - 0.076 * h) * (fine ? 1 : 1.26)
      g.leaf(
        path(h),
        i * spiral + a,
        size,
        size * 0.67,
        size * 0.6,
        0x889d39,
        1.15 - h * 0.43,
        -size * 0.19,
        fine,
      )
    }
  }
}
function fern(g, fine) {
  const n = fine ? 7 : 5
  for (let j = 0; j < n; j++) {
    const angle = j * spiral
    const tip = radial(angle, 0.33 + (0.5 * j) / n, 0.9 - (0.76 * j) / n)
    const rachis = g.stem(V(), tip, radial(angle, -0.09, 0.32), 0.012, 0x9fa34e)
    const pairs = fine ? 10 : 5
    for (let i = 0; i < pairs; i++) {
      const h = 0.14 + (0.85 * i) / pairs
      const length = 0.163 * (1 - h * h) + 0.025
      for (const sign of [-1, 1]) {
        g.leaf(
          rachis(h + 0.015 * sign),
          angle + sign * 1.14,
          length,
          0.048 - h * 0.089,
          fine ? 0.03 : 0.067,
          0x799a32,
          0.82 + 0.42 * h,
          0.025,
          false,
        )
      }
    }
  }
}
function flower(g, fine) {
  for (let j = 0; j < (fine ? 4 : 2); j++) {
    const angle = j * spiral
    const head = radial(angle, 0.145 + 0.049 * j, 1 - 0.115 * j)
    const stem = g.stem(V(), head, radial(angle, 0.11, -0.04), 0.01, 0x778437)
    for (let i = 0; i < 4; i++)
      g.leaf(
        stem(0.06 + i * 0.17),
        angle + i * spiral,
        0.15,
        0.13,
        0.057,
        0x85953c,
        1,
        0.03,
        false,
      )
    for (let i = 0; i < 6; i++)
      g.leaf(
        head,
        i * 1.047 + angle,
        0.099,
        0.048 + 0.02 * Math.sin(i),
        0.068,
        0xea4515,
        1.12,
        -0.017,
        fine,
      )
    g.leaf(head, angle, 0.012, 0.05, 0.043, 0xffac20, 1, 0, false)
  }
}
function tuft(g, fine, grain) {
  const n = fine ? 17 : 8
  for (let j = 0; j < n; j++) {
    const angle = j * spiral
    const base = radial(angle, (0.13 * j) / n)
    const reach = 0.14 + (0.29 * j) / n
    const length = 0.85 - (0.61 * j) / n + 0.05 * Math.sin(5 * j)
    if (grain && j < (fine ? 4 : 2)) {
      const top = radial(angle, reach, 1.15 - 0.08 * j)
      const stem = g.stem(base, top, V(-0.041, 0, 0.055), 0.007, 0xafa356)
      for (let i = 0; i < (fine ? 8 : 4); i++) {
        g.leaf(
          stem(0.77 + 0.026 * i),
          i * spiral,
          0.029,
          0.092,
          fine ? 0.013 : 0.025,
          0xe3ba67,
          1,
          0.008,
          false,
        )
      }
    } else {
      g.leaf(
        base,
        angle,
        reach,
        length,
        fine ? 0.012 : 0.028,
        grain ? 0xb0a746 : 0x91aa43,
        0.94,
        0.18,
        fine,
      )
    }
  }
}

// Tapered violet flower spikes follow the stonework in the sunlit clearings.
function lupine(g, fine) {
  for (let n = 0; n < (fine ? 4 : 2); n++) {
    const a = spiral * n
    const stem = g.stem(
      V(),
      radial(a, 0.22, 1 - 0.092 * n),
      radial(a, 0.05),
      0.009,
      0x829c46,
    )
    for (let i = 0; i < 6; i++)
      g.leaf(
        stem(0.055 + i * 0.054),
        a + i * spiral,
        0.18,
        0.11,
        0.038,
        0x85a359,
        1,
        0.065,
        fine,
      )
    const buds = fine ? 24 : 11
    for (let i = 0; i < buds; i++) {
      const t = i / buds
      g.leaf(
        stem(0.6 + t * 0.39),
        a + i * spiral,
        0.071 - 0.037 * t,
        0.063,
        fine ? 0.044 : 0.056,
        t > 0.76 ? 0xffcdf6 : t > 0.29 ? 0xc17aff : 0x7541e8,
        1.3 + t * 0.68,
        0.008,
        false,
      )
    }
  }
}

const species = {
  lupine,
  crown: (g, f) => broadleaf(g, f, false),
  bramble: (g, f) => broadleaf(g, f, true),
  pine,
  ivy: vine,
  fern,
  poppy: flower,
  tuft: (g, f) => tuft(g, f, false),
  oats: (g, f) => tuft(g, f, true),
}
export const plants = Object.keys(species)
export function modelPlant(name, fine) {
  const g = new Growth()
  species[name](g, fine)
  return g.geometry()
}
