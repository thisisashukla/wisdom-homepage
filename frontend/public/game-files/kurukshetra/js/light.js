// Screen-space light: soft shading where things meet (ambient occlusion) and true reflections in the wet ground.
// Works from the depth of the finished frame, so it costs the same however many men are on the field.
import * as THREE from 'three';
import {Pass,FullScreenQuad} from 'three/addons/postprocessing/Pass.js';
import {HG,WET,trip,time} from './world.js';
const VS='varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',DEPTH=`uniform sampler2D tDepth;uniform mat4 PI;vec3 vp(vec2 q){float d=texture2D(tDepth,q).r;vec4 p=PI*vec4(vec3(q,d)*2.-1.,1.);return p.xyz/p.w;}`;
export class LightPass extends Pass{
 constructor(cam){super();this.cam=cam;this.level=2;this.needsSwap=true;this.ao=new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,depthBuffer:false});
  const base=()=>({tDepth:{value:null},PI:{value:cam.projectionMatrixInverse},P:{value:cam.projectionMatrix},px:{value:new THREE.Vector2()}});
  this.a=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:base(),vertexShader:VS,fragmentShader:`varying vec2 u;uniform mat4 P;uniform vec2 px;${DEPTH}
   void main(){float d0=texture2D(tDepth,u).r;if(d0>.99999){gl_FragColor=vec4(1.,900.,0.,1.);return;}vec3 p=vp(u);float z=-p.z;if(z>60.){gl_FragColor=vec4(1.,z,0.,1.);return;}
   vec3 r=vp(u+vec2(px.x,0.))-p,l=p-vp(u-vec2(px.x,0.)),t=vp(u+vec2(0.,px.y))-p,b=p-vp(u-vec2(0.,px.y));vec3 dx=abs(r.z)<abs(l.z)?r:l,dy=abs(t.z)<abs(b.z)?t:b;vec3 n=normalize(cross(dx,dy));
   float R=mix(.22,.75,smoothstep(1.5,14.,z)),sr=clamp(R*P[1][1]*.5/z,.004,.16);float ang=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))))*6.2832,o=0.;
   for(int i=0;i<9;i++){float k=(float(i)+.5)/9.,a=ang+float(i)*2.39996;vec2 q=u+vec2(cos(a)*P[0][0]/P[1][1],sin(a))*sr*k;vec3 v=vp(q)-p;float d2=dot(v,v);o+=max(dot(v,n)-.012*z*.12-.006,0.)/(d2+.0006)*max(0.,1.-d2/(R*R))*R;}
   float ao=clamp(1.-o*.28,0.,1.);gl_FragColor=vec4(mix(ao,1.,smoothstep(28.,60.,z)),z,0.,1.);}`});
  this.c=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,uniforms:{...base(),tDiffuse:{value:null},tAO:{value:this.ao.texture},V:{value:cam.matrixWorldInverse},W:{value:cam.matrixWorld},D:trip,T:time,ap:{value:new THREE.Vector2()},ssr:{value:1},cp:{value:cam.position}},vertexShader:VS,fragmentShader:`varying vec2 u;uniform mat4 P,V,W;uniform vec2 px,ap;uniform sampler2D tDiffuse,tAO;uniform float T,ssr;uniform vec3 cp;${DEPTH}${HG}${WET}
   void main(){vec3 c=texture2D(tDiffuse,u).rgb;float dd=texture2D(tDepth,u).r;if(dd>.99999){gl_FragColor=vec4(c,1.);return;}vec3 p=vp(u);float z=-p.z;
   float s=0.,w=0.;for(int i=-1;i<=2;i++)for(int j=-1;j<=2;j++){vec2 t=texture2D(tAO,u+(vec2(i,j)-.5)*ap).rg;float k=1./(.02+abs(t.g-z)/z*14.);s+=t.r*k;w+=k;}float ao=s/w;float lum=dot(c,vec3(.3,.59,.11));ao=mix(ao,1.,smoothstep(.9,2.6,lum)*.7);c*=mix(vec3(.16,.10,.09),vec3(1.),ao);
   if(ssr>.5&&z<120.){vec3 g=(W*vec4(p,1.)).xyz;float h=H(g.x,g.z);if(abs(g.y-h)<.14+z*.003){float m=wet(vec2(g.x,g.z-D));if(m>.02){vec3 e=normalize(g-cp);vec2 rp=g.xz-vec2(0.,D);vec3 n=normalize(vec3((n2(rp*3.1+T*.7)-.5)*.035,1.,(n2(rp*2.3-T*.6)-.5)*.05));vec3 r=reflect(e,n);r.y=max(r.y,.01);vec3 rv=normalize((V*vec4(r,0.)).xyz);float st=.09+z*.006,t=st*(.5+.5*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))));vec3 hit=vec3(0.);float ok=0.;
     for(int i=0;i<30;i++){vec3 q=p+rv*t;vec4 cq=P*vec4(q,1.);vec2 a=cq.xy/cq.w*.5+.5;if(a.x<0.||a.x>1.||a.y>1.||a.y<0.||q.z>-.1)break;float sz=-vp(a).z,dz=-q.z-sz;if(dz>.03&&dz<st*2.+.4){hit=texture2D(tDiffuse,a).rgb;ok=1.;break;}t+=st;st*=1.13;}
     if(ok<.5){vec4 cq=P*vec4(p+rv*400.,1.);vec2 a=clamp(cq.xy/cq.w*.5+.5,vec2(.004),vec2(.996));hit=texture2D(tDiffuse,a).rgb;}
     float F=.30+.70*pow(1.-max(dot(-e,n),0.),3.);c=mix(c,min(hit,vec3(2.2))*vec3(.82,.76,.72),m*F);}}}
   gl_FragColor=vec4(c,1.);}`});this.q=new FullScreenQuad(this.a)}
 setSize(w,h){const a=Math.max(2,w>>1),b=Math.max(2,h>>1);this.ao.setSize(a,b);this.a.uniforms.px.value.set(1/w,1/h);this.c.uniforms.px.value.set(1/w,1/h);this.c.uniforms.ap.value.set(1/a,1/b)}
 render(R,write,read){const D=read.depthTexture;this.a.uniforms.tDepth.value=this.c.uniforms.tDepth.value=D;this.c.uniforms.tDiffuse.value=read.texture;this.c.uniforms.ssr.value=this.level>1?1:0;R.setRenderTarget(this.ao);this.q.material=this.a;this.q.render(R);R.setRenderTarget(this.renderToScreen?null:write);this.q.material=this.c;this.q.render(R)}
}
