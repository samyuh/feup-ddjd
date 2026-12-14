import * as T from 'three'
import { modelPlant } from './botany'

// Stems are rooted at y=0 in local space, also for hanging and tilted plants.
// Apply the same deflection in the shadow pass so the two silhouettes agree.
function materials(wind) {
  const visible = new T.MeshLambertMaterial({ vertexColors: true })
  const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking })
  for (const mat of [visible, depth])
    mat.onBeforeCompile = (shader) => {
      shader.uniforms.wind = wind
      shader.vertexShader =
        'uniform float wind;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
   float sway=wind*1.72+instanceMatrix[3].x*.62+instanceMatrix[3].z*.82;
   vec3 transformed=position+position.y*position.y*vec3(.044*sin(sway),0.,.048*cos(sway*.85));`,
        )
      if (mat === visible) {
        // Ease nearby leaves down as they cross the lens. Keep their shadows
        // in place, and keep plants at Galena's feet at their full height.
        shader.vertexShader = shader.vertexShader.replace(
          '#include <project_vertex>',
          `
          vec3 anchorView=(modelViewMatrix*instanceMatrix[3]).xyz;
          transformed*=smoothstep(.82,2.4,length(anchorView));
          #include <project_vertex>
        `,
        )
        shader.defines = { ...shader.defines, USE_UV: 1 }
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <color_fragment>',
          `
   #include <color_fragment>
   if(vUv.y>=0.){
    float rib=abs(vUv.x);
    float phase=vUv.y*8.-rib*(1.9-rib*.8);
    float minor=abs(fract(phase)-.5);
    float fade=1.-smoothstep(.15,.55,fwidth(phase));
    float vein=1.-smoothstep(.015,.07,rib);
    float lace=1.-smoothstep(.01,.06,minor);
    diffuseColor.rgb*=1.+fade*(.22*lace+.38*vein-.19*rib);
   }`,
        )
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <lights_lambert_pars_fragment>',
          T.ShaderChunk.lights_lambert_pars_fragment.replace(
            'saturate( dot( geometryNormal, directLight.direction ) )',
            '(.31+.69*abs(dot(geometryNormal,directLight.direction)))',
          ),
        )
      }
    }
  return { visible, depth }
}

// Bin by position so triangles outside the view are culled in groups.
// Both distance levels use closed meshes, including the distant crowns.
export function vegetation(group, wind) {
  const batches = new Map()
  const transform = new T.Object3D()
  const { visible, depth } = materials(wind)
  function plant(name, base, size, heading, tilt, tint, width = 1) {
    transform.position.copy(base)
    transform.rotation.set(tilt, heading, 0, 'YXZ')
    if (name === 'pine') transform.rotateY(Math.sin(heading * 31) * 1.1)
    transform.scale.set(width * size, size, width * size)
    transform.updateMatrix()
    const key =
      name + ':' + Math.floor(base.x / 11) + ':' + Math.floor(base.z / 11)
    if (!batches.has(key)) batches.set(key, { name, entries: [] })
    batches
      .get(key)
      .entries.push({ matrix: transform.matrix.clone(), color: tint })
  }
  function build() {
    const models = new Map()
    const cells = []
    for (const { name, entries } of batches.values()) {
      const low = ['fern', 'lupine', 'poppy', 'tuft', 'oats'].includes(name)
      if (!models.has(name))
        models.set(name, [modelPlant(name, false), modelPlant(name, true)])
      const [far, near] = models.get(name)
      const mesh = new T.InstancedMesh(far, visible, entries.length)
      mesh.name = name
      mesh.customDepthMaterial = depth
      entries.forEach(({ matrix, color }, j) => {
        mesh.setMatrixAt(j, matrix)
        mesh.setColorAt(j, color)
      })
      mesh.computeBoundingSphere()
      mesh.boundingSphere.radius += 1
      mesh.receiveShadow = true
      mesh.castShadow = !low
      group.add(mesh)
      const c = mesh.boundingSphere.center
      cells.push({ mesh, c, far, near, low })
    }
    batches.clear()
    return {
      update({ x, y, z }) {
        for (const { mesh, c, far, near, low } of cells) {
          const d = (x - c.x) ** 2 + (y - c.y) ** 2 + (z - c.z) ** 2
          mesh.geometry = d < (low ? 90 : 154) ? near : far
          mesh.visible = !low || d < 38 * 38
        }
      },
      dispose() {
        for (const { mesh } of cells) {
          group.remove(mesh)
          mesh.dispose()
        }
        for (const pair of models.values())
          for (const geo of pair) geo.dispose()
        visible.dispose()
        depth.dispose()
      },
    }
  }
  return { plant, build }
}
