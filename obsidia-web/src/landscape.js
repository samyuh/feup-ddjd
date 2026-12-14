import { grove } from './grove'
import * as T from 'three'

import { maps } from './textures'
const [moss, limestone, gravel, slate] = await maps(
  'moss',
  'limestone',
  'gravel',
  'slate',
)
for (const texture of [moss, limestone, gravel, slate]) {
  texture.anisotropy = 4
  texture.wrapS = texture.wrapT = T.MirroredRepeatWrapping
}
const palette = [
  0xa59548, 0xb9974a, 0xac542d, 0x679575, 0x8c9248, 0x8c7088, 0xbda361,
]
const groundTint = { value: new T.Color() }

// Use the original painted grass distribution to keep the paths clear.
const coverage = new T.DataTexture(
  new Uint8Array(4096 * 4096),
  4096,
  4096,
  T.RedFormat,
)
coverage.magFilter = coverage.minFilter = T.LinearFilter
coverage.needsUpdate = true
export function surface(name) {
  const green = name.includes('grass'),
    dark = name.includes('dark')
  const m = new T.MeshStandardMaterial({
    roughness: 0.92,
    side: T.DoubleSide,
    map: dark ? slate : limestone,
    bumpMap: gravel,
  })
  m.customProgramCacheKey = () =>
    green ? 'meadow' : dark ? 'slate' : 'limestone'
  m.onBeforeCompile = (shader) => {
    shader.uniforms.greenery = { value: moss }
    shader.uniforms.coverage = { value: coverage }
    shader.uniforms.groundTint = groundTint
    shader.vertexShader =
      'varying vec3 wp; varying vec3 wn;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
 #ifdef USE_INSTANCING
 wp=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;
 #else
 wp=(modelMatrix*vec4(position,1.)).xyz;
 #endif
 #ifdef USE_INSTANCING
 wn=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);
 #else
 wn=normalize(mat3(modelMatrix)*normal);
 #endif`,
      )
    shader.fragmentShader =
      `varying vec3 wp;varying vec3 wn;
 uniform sampler2D greenery;uniform sampler2D coverage;
 uniform vec3 groundTint;
 ` +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
 vec3 axis=abs(wn);
 vec2 coord=axis.y>max(axis.x,axis.z)?wp.xz:axis.x>axis.z?wp.zy:wp.xy;
 coord+=.072*sin(coord.yx*2.7)+.12*sin(coord*.8);
 vec3 stone=texture2D(map,coord*.235).rgb;
 vec3 moss=texture2D(greenery,coord*.4).rgb;
 vec3 soil=texture2D(bumpMap,coord*.44).rgb;
 vec3 fine=texture2D(bumpMap,coord*2.7).rgb;
 float grain=dot(stone,vec3(.28,.61,.11));
 float dirt=dot(soil,vec3(.28,.61,.11));
 float grass=texture2D(coverage,wp.xz/128.+.5).r;
 float erosion=sin(wp.x*.76+wp.y*.29)+sin(wp.z*.74+wp.y*.86);
 vec3 ground=mix(soil*.85,moss*groundTint*1.32,smoothstep(.02,.62,grass*.8+dirt*.55+.07*erosion));
 float stain=smoothstep(.23,.59,dirt+.14*erosion+.2*max(wn.y,0.));
 vec3 rock=mix(stone*(.64+soil*.54),moss*vec3(.39,.34,.27),stain*.9);
 float flatland=${green ? 'smoothstep(.41,.84,wn.y)' : '0.'};
 vec3 albedo=mix(rock,ground,flatland);
 float relief=mix(grain,dirt,flatland)+fine.g*.28;
 diffuseColor.rgb*=albedo*(.64+fine*.96)*(.78+.23*smoothstep(-1.,1.,erosion));
 `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
 normal=perturbNormalArb(-vViewPosition,normal,vec2(dFdx(relief),dFdy(relief))*.024,faceDirection);
 `,
        )
  }
  return m
}

// Each original grass position stamps a soft patch at centimetre precision.
// One texel covers 3.125 cm across the islands' 128 m working area.
function paintDensity(anchors) {
  const pixels = coverage.image.data
  pixels.fill(0)
  const offsets = [],
    weights = []
  for (let a = -19; a <= 19; a++)
    for (let b = -19; b <= 19; b++) {
      const falloff = 1 - (a * a + b * b) / 361
      if (falloff > 0) {
        offsets.push(a * 4096 + b)
        weights.push(Math.round(68 * falloff))
      }
    }
  for (let i = 0; i < anchors.length; i += 3) {
    const x = Math.round(anchors[i] * 0.32) + 2048
    const z = Math.round(anchors[i + 2] * 0.32) + 2048
    if (x < 19 || x >= 4077 || z < 19 || z >= 4077) continue
    const center = z * 4096 + x
    for (let n = 0; n < offsets.length; n++) {
      const k = center + offsets[n]
      pixels[k] = Math.min(255, pixels[k] + weights[n])
    }
  }
  coverage.needsUpdate = true
}
const bend = `
 vec3 base=anchor*.01;
 float n=fract(sin(dot(base.xz,vec2(13.45,17.21)))*4356.);
 float h=position.y*2.35;
 vec3 transformed=position;
 float clump=smoothstep(.15,1.9,sin(base.x*1.1)+cos(base.z*.91));
 float turn=42.*n;
 transformed.xz=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*transformed.xz;
 transformed.y*=(.37+.69*n)*(1.+clump*.74);
 transformed.y-=.036;
 transformed.z+=h*h*.16*clump*sin(time*1.25+base.x*.37);
 transformed.x+=h*.086*sin(time*1.8+base.z*.65+base.x*.47);
 transformed+=base;`
function blades(anchors, i, wind) {
  const geo = new T.InstancedBufferGeometry()
  // Six tapered, curved blades per clump. Triangular cross sections
  // keep their thickness from all angles, even in the depth pass.
  const points = [],
    indices = []
  for (let j = 0; j < 6; j++) {
    const a = 2.399 * j,
      x = Math.cos(a),
      z = Math.sin(a)
    const length = 0.237 + 0.037 * j
    const base = points.length / 3
    for (let section = 0; section < 2; section++) {
      const radius = 0.07 + 0.019 * section
      const half = 0.009 - 0.002 * section
      const y = section * 0.59 * length
      points.push(
        radius * x - z * half,
        y,
        radius * z + x * half,
        radius * x + z * half,
        y,
        radius * z - x * half,
        (radius + 0.005) * x,
        y,
        (radius + 0.005) * z,
      )
    }
    const reach = 0.17 + 0.044 * Math.sin(j * 12.7)
    points.push(reach * x, length, reach * z)
    indices.push(base, base + 1, base + 2)
    for (let k = 0; k < 3; k++) {
      const b = base + k,
        c = base + ((k + 1) % 3)
      indices.push(b, b + 3, c, b + 3, c + 3, c, b + 3, base + 6, c + 3)
    }
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  geo.setAttribute('anchor', new T.InstancedBufferAttribute(anchors, 3))
  const m = new T.MeshLambertMaterial({
    color: palette[i - 1],
  })
  const depth = new T.MeshDepthMaterial({
    depthPacking: T.RGBADepthPacking,
  })
  for (const mat of [m, depth])
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.time = wind
      shader.vertexShader =
        'attribute vec3 anchor; uniform float time; varying float shade;varying float rust;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          bend +
            'rust=clump*smoothstep(.25,.75,h);shade=(n*.59+.55+.27*sin(base.x*1.6+cos(base.z*.7)))*(.17+1.53*h);',
        )
      if (mat === m) {
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <normal_fragment_begin>',
          `#include <normal_fragment_begin>
 normal=normalize(normal*.36+mat3(viewMatrix)*vec3(0.,1.,0.));`,
        )
        shader.fragmentShader =
          'varying float shade;varying float rust;\n' +
          shader.fragmentShader.replace(
            '#include <opaque_fragment>',
            'outgoingLight=(outgoingLight+diffuse*.052)*shade*mix(vec3(1.),vec3(1.28,.78,.39),rust);\n#include <opaque_fragment>',
          )
      }
    }
  const grass = new T.Mesh(geo, m)
  grass.customDepthMaterial = depth
  grass.castShadow = grass.receiveShadow = true
  grass.frustumCulled = false
  return grass
}

// Soften the borders of the old island roads. Sample triangles on the
// actual mesh so added plants follow the slope and stop at the cliff.
function undergrowth(island, isle, painted) {
  const extra = []
  let seed = 812 * isle
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const a = new T.Vector3(),
    b = a.clone(),
    c = a.clone(),
    p = a.clone(),
    normal = a.clone()
  island.traverse((mesh) => {
    if (!mesh.isMesh || !mesh.name.includes('grass_road')) return
    const {
      index,
      attributes: { position },
    } = mesh.geometry
    const vertex = (v, j) =>
      v
        .fromBufferAttribute(position, index ? index.getX(j) : j)
        .applyMatrix4(mesh.matrixWorld)
    for (let j = 0; j < (index?.count ?? position.count); j += 3) {
      vertex(a, j)
      vertex(b, j + 1).sub(a)
      vertex(c, j + 2).sub(a)
      normal.crossVectors(b, c)
      if (normal.y < normal.length() * 0.7) continue
      const samples = Math.floor(normal.y * 7 + random())
      for (let n = 0; n < samples; n++) {
        const r = Math.sqrt(random()),
          t = random()
        p.copy(a)
          .addScaledVector(b, r * t)
          .addScaledVector(c, r * (1 - t))
        const { x, y, z } = p
        if (y < 43) continue
        const patch =
          Math.sin(0.86 * x + Math.sin(z * 1.1)) +
          Math.cos(z * 1.3 + 0.5 * x) +
          0.45 * Math.sin(2.4 * x - z)
        if (isle === 1 && x > 6 && z < 4) {
          const road = Math.abs(
            z -
              Math.max(
                -16,
                (x - 23.5) * 0.98 + 2.6 + 0.94 * Math.sin(x * 0.63),
              ),
          )
          if (road < 1.46 + 0.47 * patch || (x > 23.6 && z > 1)) continue
        } else if (patch < 1.42) continue
        extra.push(
          Math.round(x * 100),
          Math.round(y * 100),
          Math.round(z * 100),
        )
      }
    }
  })
  const result = new Int16Array(painted.length + extra.length)
  result.set(painted)
  result.set(extra, painted.length)
  return result
}
export async function landscape(root, island, i) {
  const rim = []
  if (i === 7) {
    for (let n = 0; n < 4900; n++) {
      const a = n * 2.39996,
        r = 15.9 + (4.9 * ((n * 137) % 503)) / 503
      if (Math.cos(a) > 0.94) continue
      rim.push(
        Math.round(100 * r * Math.sin(a)),
        5400,
        Math.round(100 * r * Math.cos(a)),
      )
    }
  }
  const painted =
    i === 7
      ? new Int16Array(rim)
      : new Int16Array(await (await fetch('/grass' + i + '.bin')).arrayBuffer())
  let anchors = undergrowth(island, i, painted)
  // Thin the painted grass at the head of the path, including the camera side.
  if (i === 1) {
    let end = 0
    for (let k = 0; k < anchors.length; k += 3) {
      const x = anchors[k] * 0.01,
        z = anchors[k + 2] * 0.01
      if (x > 17 && Math.abs(z - 2.6 - (x - 23.5) * 0.84) < 2.06) continue
      anchors[end++] = anchors[k]
      anchors[end++] = anchors[k + 1]
      anchors[end++] = anchors[k + 2]
    }
    anchors = anchors.subarray(0, end)
  }
  paintDensity(anchors)
  groundTint.value.set(palette[i - 1]).lerp(new T.Color(0xffffff), 0.38)
  const wind = { value: 0 }
  const group = new T.Group()
  root.add(group)
  group.add(blades(anchors, i, wind))
  const { colliders, foliage } = grove(
    group,
    i,
    anchors,
    wind,
    surface('stone_dark'),
    island,
  )
  return {
    colliders,
    update(t, player) {
      foliage.update(player)
      wind.value = t
    },
    dispose() {
      foliage.dispose()
      for (const mesh of group.children) {
        mesh.geometry.dispose()
        mesh.material.dispose()
        mesh.customDepthMaterial?.dispose()
        if (mesh.isInstancedMesh) mesh.dispose()
      }
    },
  }
}
