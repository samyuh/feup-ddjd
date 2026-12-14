import * as T from 'three'

// Sweep one tapering, fluted cross section along each continuous limb.
// Transport the frame around bends to keep the grooves and grain aligned.
export function timber(points, radius, tip, sides, steps) {
  const spine = new T.CatmullRomCurve3(points)
  const path = spine.getSpacedPoints(steps)
  const frame = spine.computeFrenetFrames(steps, false)
  const pos = [],
    uv = [],
    faces = []
  const length = spine.getLength()
  const twist = Math.sin(points[0].x + points[0].z)
  for (let row = 0; row <= steps; row++) {
    const t = row / steps
    const joint = 1 + 0.2 * Math.exp(-14 * t) + 0.06 * Math.sin(13 * t)
    const r = T.MathUtils.lerp(radius, tip, t) * joint
    for (let col = 0; col <= sides; col++) {
      const u = col / sides
      const a = 2 * Math.PI * u + 0.42 * twist * t
      const ridge =
        1 +
        0.081 * Math.sin(5 * a + 2 * t) +
        0.045 * Math.sin(13 * a - t * 3) +
        0.053 * Math.cos(3 * a + 9 * t)
      const v = path[row]
        .clone()
        .addScaledVector(frame.normals[row], r * ridge * Math.cos(a))
        .addScaledVector(frame.binormals[row], r * ridge * Math.sin(a))
      pos.push(v.x, v.y, v.z)
      uv.push(u * Math.max(1, Math.round(radius * 3)), t * length * 0.32)
      if (row && col) {
        const d = pos.length / 3 - 1,
          a = d - sides - 2
        faces.push(a, a + 1, d, a, d, d - 1)
      }
    }
  }
  for (const row of [0, steps]) {
    const offset = row * (sides + 1)
    for (let j = 1; j < sides - 1; j++) {
      if (row === 0) faces.push(offset, offset + j + 1, offset + j)
      else faces.push(offset, offset + j, offset + j + 1)
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(faces)
  g.computeVertexNormals()
  return g
}

export function barkMaterial(grain) {
  const m = new T.MeshStandardMaterial({
    roughness: 0.92,
    map: grain,
    bumpMap: grain,
  })
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <map_fragment>',
        `
 vec2 p=vMapUv;
 float warp=texture2D(map,p*vec2(1.7,1.3)).g;
 float rough=texture2D(map,p*vec2(1.4,.32)).r;
 p.x+=.025*sin(p.y*8.+warp*2.)+.032*warp;
 float flakes=texture2D(map,p*vec2(2.4,.48)).r;
 float lines=texture2D(map,p*vec2(5.3,.62)).g;
 float split=abs(fract(p.x*12.+.8*rough+lines*1.6)-.5);
 float relief=.58*flakes+.72*lines+.072*smoothstep(.02,.16,split);
 vec3 bark=mix(vec3(.028,.016,.009),vec3(.245,.16,.098),smoothstep(.085,.52,relief));
 float lichen=smoothstep(.147,.31,warp+flakes*.42);
 diffuseColor.rgb*=mix(bark,vec3(.067,.093,.027)*(.8+1.6*lines),lichen*.82);
 `,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `
 normal=perturbNormalArb(-vViewPosition,normal,vec2(dFdx(relief),dFdy(relief))*.027,faceDirection);
 `,
      )
  }
  return m
}
