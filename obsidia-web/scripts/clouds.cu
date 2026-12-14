// Bake a continuous spherical cloudscape. Requires nvcc only when regenerating.
// nvcc -O3 --use_fast_math -arch=native scripts/clouds.cu -o /tmp/clouds
// /tmp/clouds 8192 | ffmpeg -i pipe:0 -q:v 1 -pix_fmt yuvj444p public/firmament.jpg
#include <cuda_runtime.h>
#include <cstdio>
#include <cmath>
#include <cstdlib>
#define D __device__ inline
using V=float3;
D V operator+(V a,V b){return {a.x+b.x,a.y+b.y,a.z+b.z};}
D V operator*(V a,float b){return {a.x*b,a.y*b,a.z*b};}
D V mix(V a,V b,float f){return a*(1-f)+b*f;}
D float sat(float x){return fminf(1,fmaxf(0,x));}
D float ease(float x){x=sat(x);return x*x*(3-2*x);}
D float noise(cudaTextureObject_t t,V p){
 return tex3D<float>(t,p.x/128,p.y/128,p.z/128);
}
D float density(cudaTextureObject_t t,V p,int detail){
 float height=p.y;
 // Separate high cloud banks from the undercast.
 p.y*=1.24;
 p.x+=.22*p.y;
 float large=noise(t,p*.27f);
 float cover=large*.63f+noise(t,p*.56f)*.37f;
 float mask=cover-.594f-.55f*sat((height-2.3f)*.7f);
 mask+=.8f*sat((-height-.72f)*.49f)-.31f*sat((3.2f-sqrtf(p.x*p.x+p.z*p.z))*.46f);
 if(mask<-.28)return 0;
 float a=.31f;
 for(int k=0;k<detail;k++){
 mask+=a*(noise(t,p*1.35f)-.5f);
 p=V{p.y*1.67f+p.x*1.31f,p.z*2.08f,p.x*1.67f-p.y*1.31f}+V{8,29,53};
 a*=.54f;
 }
 return sat(mask*7.8f);
}
D float shadow(cudaTextureObject_t t,V p,V sun){
 float optical=0,ds=.027f;
 for(int j=0;j<10;j++){
 p=p+sun*ds;
 optical+=density(t,p,j<5?6:4)*ds;
 ds*=1.59;
 }
 return expf(-optical*7.7f)+.29f*expf(-optical*1.72f);
}
D float tonemap(float x){
 return powf(sat((x*(2.51f*x+.03f))/(x*(2.43f*x+.59f)+.14f)),.454545f);
}
__global__ void render(cudaTextureObject_t tex,uchar3 *image,int width,int first){
 int x=blockIdx.x*blockDim.x+threadIdx.x,y=first+blockIdx.y*blockDim.y+threadIdx.y;
 float angle=((x+.5f)/width-.5f)*6.2831853f;
 float lat=(.25f-(y+.5f)/width)*6.2831853f;
 V dir={cosf(angle)*cosf(lat),sinf(lat),sinf(angle)*cosf(lat)};
 V sun={-.6524f,.3f,-.696f};
 float mu=sat(dir.x*sun.x+dir.y*sun.y+dir.z*sun.z);
 float haze=expf(-4.9f*fabsf(dir.y));
 V mist=mix({.39f,.20f,.44f},{1.35f,.48f,.25f},powf(mu,5));
 V sky=mix({.028f,.033f,.16f},mist,haze);
 sky=sky+V{1,.42f,.17f}*(powf(mu,15)*.23f+powf(mu,160)*1.1f+powf(mu,760)*3);
 if(dir.y>0){ V c=dir*(3.4f/(dir.y+.08f)); c.x*=.45f;c.y+=.36f*c.x;float w=0,a=.53f;for(int j=0;j<7;j++){w+=a*noise(tex,c);c=c*2.045f;a*=.51f;} sky=mix(sky,V{1.05f,.52f,.36f},sat((w-.54f)*1.12f)*ease(dir.y*3));}
 float trans=1;
 V radiance={0,0,0};
 float seed=noise(tex,V{(float)x,(float)y,44});
 float step=.0125f;
 for(float d=.32f+step*seed;d<23&&trans>.003f;){
 V p=dir*d;
 if(p.y>4.1f||p.y< -4.7f)break;
 float rho=density(tex,p,7)*ease((d-.32f)*.9f)*ease((.99965f-mu)*195.f);
 step=.0045f+d*.0016f;
 if(rho>.0001f){
 float visibility=shadow(tex,p,sun);
 float h=sat((p.y+2.35f)*.34f);
 V amb=mix({.042f,.039f,.12f},{.106f,.095f,.27f},h)*(.65f+.35f*(1-rho));
 V light=amb+V{2.36f,.79f,.43f}*(visibility*(.68f+1.4f*powf(mu,12)+3*powf(mu,72)));
 light=mix(light,mist,1-expf(-d*.013f));
 float alpha=1-expf(-rho*step*15.0f);
 radiance=radiance+light*(trans*alpha);
 trans*=1-alpha;
 }
 d+=step;
 }
 V c=radiance+sky*trans;
 image[y*width+x]=make_uchar3(255*tonemap(c.x),255*tonemap(c.y),255*tonemap(c.z));
}
int main(int argc,char**argv){
 int w=atoi(argv[1]),size=w*w/2;
 unsigned char *data=new unsigned char[128*128*128];
 srand(178);
 for(int i=0;i<128*128*128;i++)data[i]=rand()%256;
 cudaArray_t a;
 auto ext=make_cudaExtent(128,128,128);
 auto desc=cudaCreateChannelDesc<unsigned char>();
 cudaMalloc3DArray(&a,&desc,ext);
 cudaMemcpy3DParms cp={};
 cp.srcPtr=make_cudaPitchedPtr(data,128,128,128);cp.dstArray=a;cp.extent=ext;cp.kind=cudaMemcpyHostToDevice;
 cudaMemcpy3D(&cp);
 cudaResourceDesc r={};r.resType=cudaResourceTypeArray;r.res.array.array=a;
 cudaTextureDesc d={};d.normalizedCoords=1;d.filterMode=cudaFilterModeLinear;d.readMode=cudaReadModeNormalizedFloat;
 cudaTextureObject_t texture;cudaCreateTextureObject(&texture,&r,&d,nullptr);
 uchar3 *image;cudaMallocManaged(&image,size*3);
 for(int row=0;row<w/2;row+=32){
 render<<<dim3(w/16,4),dim3(16,8)>>>(texture,image,w,row);
 auto err=cudaDeviceSynchronize();
 if(err!=cudaSuccess){fprintf(stderr,"%s\n",cudaGetErrorString(err));return 1;}
 }
 printf("P6\n%d %d\n255\n",w,w/2);fwrite(image,3,size,stdout);
}
