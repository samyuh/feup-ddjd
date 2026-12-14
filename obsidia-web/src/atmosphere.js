import * as T from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'

// Direction of the sun in the spherical cloud bake.
export const daylight = new T.Vector3(-0.6524, 0.3, -0.696).normalize()

const vertexShader = `
varying vec2 coord;
void main(){
 coord=uv;
 gl_Position=vec4(position.xy,0.,1.);
}`
const common = `
varying vec2 coord;
uniform sampler2D sceneColor;
uniform sampler2D sceneDepth;
uniform vec2 pixel;
uniform vec2 lens;
uniform mat3 orientation;
uniform vec3 sunlight;
uniform vec2 clipping;
float distanceAt(vec2 uv) {
 float z=texture2D(sceneDepth,uv).r;
 return clipping.x/(1.-z*(1.-clipping.x/clipping.y));
}
vec3 worldRay(){
 return orientation*vec3((coord*2.-1.)*lens,-1.);
}
float dither(){
 return fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
}`
// Integrate through the same depth field that casts shadows on the ground.
// RGB stores bright areas for the lens glow, alpha stores lit path length.
const scattering =
  common +
  `
uniform highp sampler2DShadow sunDepth;
uniform mat4 shadowSpace;
uniform vec3 eye;
void main(){
 vec3 ray=worldRay();
 float len=min(32.,distanceAt(coord)*length(ray));
 vec3 segment=normalize(ray)*len;
 vec3 start=(shadowSpace*vec4(eye,1.)).xyz;
 vec3 stride=(shadowSpace*vec4(segment,0.)).xyz/32.;
 vec3 at=start+stride*dither();
 float lit=0.;
 for(int i=0;i<32;i++){
   vec2 edge=abs(at.xy-.5);
   float weight=smoothstep(.43,.5,max(edge.x,edge.y));
   lit+=mix(texture(sunDepth,at),.54,weight);
   at+=stride;
 }
 vec3 bright=vec3(0.);
 for(int x=-1;x<=1;x++){
   for(int y=-1;y<=1;y++){
    vec3 c=texture2D(sceneColor,coord+pixel*vec2(x,y)).rgb;
    bright+=max(c-.53,0.);
   }
 }
 gl_FragColor=vec4(bright/9.,lit*len/1024.);
}`
const finish =
  common +
  `
uniform sampler2D scatter;
float occlusion(float z){
 // Opposite samples cancel on flat, inclined surfaces.
 float angle=dither()*3.141593;
 vec2 dir=vec2(cos(angle),sin(angle));
 float sum=0.;
 for(int i=0;i<6;i++){
   vec2 delta=dir*pixel*clamp(115./z,3.,30.)*(.14+.15*float(i));
   vec2 dz=z-vec2(distanceAt(coord-delta),distanceAt(coord+delta));
   dz*=1.-smoothstep(.2,1.1,abs(dz));
   sum+=smoothstep(.018,.28,dz.x+dz.y);
   dir=mat2(.362,-.932,.932,.362)*dir;
 }
 return 1.-sum*.078;
}
void main(){
 vec3 ray=worldRay();
 float z=distanceAt(coord);
 float distanceToSurface=z*length(ray);
 float mu=max(0.,dot(normalize(ray),sunlight));
 vec3 c=texture2D(sceneColor,coord).rgb;
 vec4 shafts=vec4(0.);
 vec3 bloom=vec3(0.);
 for(int i=0;i<12;i++){
  float a=2.39996*float(i);
  vec2 dir=vec2(cos(a),sin(a));
  float radius=sqrt((float(i)+.5)/12.);
  shafts+=texture2D(scatter,coord+dir*pixel*4.*radius);
  bloom+=texture2D(scatter,coord+dir*pixel*radius*22.).rgb;
 }
 shafts/=12.;
 bloom/=12.;
 if(z<clipping.y*.97){
  c*=occlusion(z);
  float veil=1.-exp(-.0025*max(distanceToSurface-4.,0.)-.0000085*distanceToSurface*distanceToSurface);
  vec3 mist=mix(vec3(.172,.122,.29),vec3(.34,.16,.193),pow(mu,9.));
  c=mix(c,mist,veil);
 }
 float haze=.014+.056*pow(mu,5.)+.145*pow(mu,32.);
 c+=vec3(1.,.46,.18)*haze*shafts.a;
 c+=.072*shafts.rgb+.115*bloom;
 float vignette=dot(coord-.5,coord-.5);
 c*=1.08-.84*vignette;
 // Keep the shadows cool and retain the warm highlights.
 c=mix(vec3(dot(c,vec3(.26,.64,.10))),c,1.04);
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 gl_FragColor.rgb+=vec3(.003,.005,.012)*exp(-9.*gl_FragColor.g);
 #include <colorspace_fragment>
 gl_FragColor.rgb+=(dither()-.5)/255.;
}`

export function atmosphere(renderer, camera, sun) {
  const type = renderer.extensions.has('EXT_color_buffer_float')
    ? T.HalfFloatType
    : T.UnsignedByteType
  const frame = new T.WebGLRenderTarget(1, 1, {
    type,
    depthTexture: new T.DepthTexture(1, 1),
    samples: Math.min(4, renderer.capabilities.maxSamples),
  })
  const rays = new T.WebGLRenderTarget(1, 1, { type, depthBuffer: false })
  const uniforms = {
    sceneColor: { value: frame.texture },
    sceneDepth: { value: frame.depthTexture },
    scatter: { value: rays.texture },
    sunDepth: { value: null },
    pixel: { value: new T.Vector2() },
    lens: { value: new T.Vector2() },
    clipping: { value: new T.Vector2(camera.near, camera.far) },
    orientation: { value: new T.Matrix3() },
    sunlight: { value: daylight },
    shadowSpace: { value: sun.shadow.matrix },
    eye: { value: camera.position },
  }
  const pass = (fragmentShader) =>
    new FullScreenQuad(
      new T.ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms,
        depthWrite: false,
        depthTest: false,
      }),
    )
  const light = pass(scattering),
    composite = pass(finish)
  const size = new T.Vector2()
  return (scene) => {
    renderer.getDrawingBufferSize(size)
    frame.setSize(size.x, size.y)
    rays.setSize(Math.ceil(size.x / 3), Math.ceil(size.y / 3))
    uniforms.pixel.value.set(1 / size.x, 1 / size.y)
    const projection = camera.projectionMatrix.elements
    uniforms.lens.value.set(1 / projection[0], 1 / projection[5])
    uniforms.orientation.value.setFromMatrix4(camera.matrixWorld)
    renderer.setRenderTarget(frame)
    renderer.render(scene, camera)
    uniforms.sunDepth.value = sun.shadow.map.depthTexture
    renderer.setRenderTarget(rays)
    light.render(renderer)
    renderer.setRenderTarget(null)
    composite.render(renderer)
  }
}
