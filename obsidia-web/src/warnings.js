import * as T from 'three'
import { impacts, clamp01, perfectWindow } from './combat'

// Ground silhouettes and damage share the same centre, width and half-length.
// A thin advancing line reaches the rim at the instant damage is sampled.
const vertexShader = `
varying vec2 local;
void main(){
 local=position.xz;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`
const fragmentShader = `
varying vec2 local;
uniform float span,radius,charge,urgent,release;
uniform vec3 tint;
void main(){
 vec2 uv=vec2(local.x,max(0.,abs(local.y)-span));
 float r=length(uv)/radius;
 float aa=clamp(fwidth(r),.004,.05);
 float edge=1.-smoothstep(.007,.018+aa,abs(r-.986));
 float line=1.-smoothstep(.002,.012+aa,abs(r-charge));
 float fill=1.-smoothstep(.94,1.,r);
 float wave=exp(-abs(r-charge)*14.);
 float markings=span>.0 ? abs(fract((local.y+.7*abs(local.x))*.68-charge*2.)-.5) :
 abs(fract(atan(local.x,local.y)*3.81972+.5)-.5);
 float ticks=(1.-smoothstep(.035,.07,markings))*smoothstep(.64,.85,r)*fill;
 float bloom=exp(-max(0.,r-.96)*18.);
 float ink=edge+.4*ticks+.63*line+.33*wave;
 vec3 hot=mix(tint,vec3(1.,.79,.25),urgent*.54);
 vec3 color=mix(hot*.16,hot*2.7,clamp(ink+.23*r+.16*urgent,0.,1.));
 color+=vec3(1.,.76,.38)*(edge*urgent+line*.33+ticks*.42);
 float alpha=(.19+.23*urgent)*fill+ink*.94+.12*bloom;
 if(release>0.){
   float peak=exp(-abs(r-sqrt(release)*1.3)*8.);
   color=hot*3.+vec3(1.7)*peak;
   alpha=(1.-release)*(.76*peak+bloom*.45);
 }
 gl_FragColor=vec4(color,min(1.,alpha));
}`
const meteor = new T.DodecahedronGeometry(0.44, 0)
const magma = new T.MeshStandardMaterial({
  color: 0x471009,
  emissive: 0xff5811,
  emissiveIntensity: 1.75,
  flatShading: true,
})
function zoneView(parent, zone, fire, fall, floor) {
  const radius = zone.r,
    span = zone.half || 0
  const uniforms = {
    radius: { value: radius },
    span: { value: span },
    charge: { value: 0 },
    urgent: { value: 0 },
    release: { value: 0 },
    tint: { value: new T.Color(fire ? 0xff5420 : 0x54dfff) },
  }
  const material = new T.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
  })
  const angle = zone.angle || 0
  const geo = new T.PlaneGeometry(
    radius * 2.8,
    (radius * 1.4 + span) * 2,
    10,
    span ? 32 : 10,
  )
  geo.rotateX(-Math.PI / 2)
  const pos = geo.attributes.position
  const cos = Math.cos(angle),
    sin = Math.sin(angle)
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i)
    const level = floor(
      zone.x + x * cos + z * sin,
      zone.y + 0.58,
      zone.z + z * cos - x * sin,
    )
    pos.setY(
      i,
      Number.isFinite(level)
        ? T.MathUtils.clamp(level - zone.y, -0.92, 0.9)
        : 0,
    )
  }
  const patch = new T.Mesh(geo, material)
  patch.position.set(zone.x, zone.y + 0.085, zone.z)
  patch.rotation.y = angle
  patch.renderOrder = 3
  parent.add(patch)
  const stone = fall ? new T.Mesh(meteor, magma) : null
  if (stone) parent.add(stone)
  return {
    update(t, wait, release) {
      uniforms.charge.value = t
      uniforms.urgent.value = clamp01((perfectWindow + 0.06 - wait) * 13)
      uniforms.release.value = release
      if (stone) {
        stone.visible = release <= 0
        stone.position.copy(patch.position)
        stone.position.y += 0.21 + 10 * (1 - t * t)
        stone.rotation.set(t * 5, t * 4, 0)
        stone.scale.set(0.84, 1.3, 0.84)
      }
    },
    dispose() {
      geo.dispose()
      material.dispose()
      patch.removeFromParent()
      stone?.removeFromParent()
    },
  }
}
export function telegraph(root, actor, s, floor) {
  const { e } = actor
  const target = e.hp > 0 && (e.target || (e.recover > 0 && e.release))
  if (actor.marked !== target) {
    actor.warning?.forEach((view) => view.dispose())
    actor.warning = target
      ? impacts(target).map((zone) =>
          zoneView(
            root,
            zone,
            s.isle < 4 || s.trial === 'fire',
            ['meteor', 'toll'].includes(target.kind),
            floor,
          ),
        )
      : null
    actor.marked = target
  }
  if (!target) return
  const t = e.target ? clamp01(1 - e.wait / target.duration) : 1
  const release = e.target ? 0 : clamp01((e.recovery - e.recover + 0.01) / 0.36)
  for (const view of actor.warning) view.update(t, e.wait, release)
}
