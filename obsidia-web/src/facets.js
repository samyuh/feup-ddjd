import * as T from 'three'

// FBX meshes split vertices at material and UV seams. Match by position and
// suppress the triangulation within each flat gemstone face. Coordinates stay
// attached to the original skinned vertices as the crystals turn.
export function cuts(geometry) {
  if (geometry.hasAttribute('cutDistance')) return
  const p = geometry.getAttribute('position')
  const coords = new Float32Array(p.count * 3)
  const edges = new Map()
  const a = new T.Vector3(),
    b = a.clone(),
    c = a.clone()
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i)
    b.fromBufferAttribute(p, i + 1)
    c.fromBufferAttribute(p, i + 2)
    const points = [a, b, c].map((v) =>
      v
        .toArray()
        .map((n) => Math.round(n * 1000))
        .join(','),
    )
    const normal = b.sub(a).cross(c.sub(a)).normalize()
    for (let k = 0; k < 3; k++) {
      coords[(i + k) * 3 + k] = 1
      const u = points[(k + 1) % 3],
        v = points[(k + 2) % 3]
      const key = u < v ? u + '|' + v : v + '|' + u
      const other = edges.get(key)
      if (!other) edges.set(key, { i, k, normal })
      else if (other.normal.dot(normal) > 0.975) {
        for (let j = 0; j < 3; j++) {
          coords[(other.i + j) * 3 + other.k] = 1
          coords[(i + j) * 3 + k] = 1
        }
      }
    }
  }
  geometry.setAttribute('cutDistance', new T.BufferAttribute(coords, 3))
}
export function crystalLight(shader, stone) {
  shader.uniforms.mineral = { value: stone }
  const varying = `
 varying vec3 localPos;
 #ifdef USE_SKINNING
 attribute vec3 cutDistance;
 varying vec3 facets;
 #endif
 `
  shader.vertexShader =
    varying +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
 #include <begin_vertex>
 localPos=position;
 #ifdef USE_SKINNING
 facets=cutDistance;
 #endif`,
    )
  // Share the material with the non-skinned crystal inlays and lanterns.
  shader.defines = { ...shader.defines, SKINNED_GEM: shader.skinning ? 1 : 0 }
  shader.fragmentShader =
    `
 uniform sampler2D mineral;
 varying vec3 localPos;
 #if SKINNED_GEM == 1
 varying vec3 facets;
 #endif
 ` +
    shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
 vec2 cut=(localPos.xy+localPos.z*vec2(.43,.64))*.006;
 float n=texture2D(mineral,cut).r;
 float strata=texture2D(mineral,cut*.27+vec2(n*.19)).r;
 float rim=1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.);
 float vein=smoothstep(.22,.37,strata+n*.24);
 outgoingLight=outgoingLight*(.59+vein*.68)+diffuse*(rim*rim*.69+vein*.18);
 #if SKINNED_GEM == 1
 vec3 width=max(fwidth(facets),vec3(.00001));
 vec3 pixels=facets/width;
 float bevel=1.-smoothstep(.06,1.12,min(min(pixels.x,pixels.y),pixels.z));
 float glint=pow(abs(dot(normal,normalize(vec3(.64,.62,.49)))),5.);
 vec3 sky=mix(vec3(.42,.52,1.),vec3(1.,.68,.36),smoothstep(.18,.76,normal.y+normal.x*.35));
 float fire=smoothstep(.50,.73,sin(dot(localPos,vec3(.16,.14,.08))+n*3.1))*.18;
 outgoingLight*=.45+.84*rim+.27*glint;
 outgoingLight+=diffuse*(.14+fire+rim*rim*.61);
 outgoingLight+=sky*(.25*glint+pow(rim,5.)*.46+bevel*(.12+glint*2.+rim*.72));
 #endif
 #include <opaque_fragment>`,
    )
}
