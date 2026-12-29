import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {buildWorld,onField,trip,gust,HG,SUN,time,hgt,rnd,mat4,shadowMat,shadowGeo,SHYAW} from './world.js';
import {materials,dress,Rig,buildChariot,buildHorses,reins,flagTexture,wheel,Bow,arrowGeo,conch,toMetres,FLOOR} from './hero.js';
import {sound} from './audio.js';
import {WAVES,pressure} from './director.js';
import {ASTRAS,NEED,FULL,RETURN,advise,AstraArt} from './astras.js';
import {LightPass} from './light.js';
const $=i=>document.getElementById(i),V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),clamp=THREE.MathUtils.clamp,lerp=THREE.MathUtils.lerp,damp=THREE.MathUtils.damp;
// The page that hosts the game listens to these and sends them to analytics; the game itself tracks nothing.
const t00=performance.now(),framed=parent!==self,tell=(type,data={})=>{if(framed)parent.postMessage({source:'wisdom-game',type,...device(),...data},location.origin)};
const device=()=>({input:touch?'touch':'mouse',orientation:innerWidth>innerHeight?'landscape':'portrait'});
// What this player has done before, on this device only.
const record={runs:0,wins:0,best_score:0,best_wave:0};try{Object.assign(record,JSON.parse(localStorage.getItem('kuru-record')||'{}'))}catch{}const keep=()=>{try{localStorage.setItem('kuru-record',JSON.stringify(record))}catch{}};
const touch=matchMedia('(pointer:coarse)').matches,calm=matchMedia('(prefers-reduced-motion:reduce)').matches,hi=!touch;
const R=new THREE.WebGLRenderer({canvas:$('c'),antialias:false,powerPreference:'high-performance'});
R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;R.toneMapping=THREE.NoToneMapping;
let quality=1,ratio=1;const pick=()=>{ratio=Math.min(devicePixelRatio||1,touch?1.5:1.6,Math.sqrt((touch?1.0e6:2.05e6)/(innerWidth*innerHeight)))*quality};pick();
const scene=new THREE.Scene(),cam=new THREE.PerspectiveCamera(50,1,.08,1200);
// ---------- picture ----------
const comp=new EffectComposer(R,new THREE.WebGLRenderTarget(4,4,{type:THREE.HalfFloatType,samples:hi?4:2,...(hi?{depthTexture:new THREE.DepthTexture(4,4)}:{})}));comp.addPass(new RenderPass(scene,cam));const light=hi?new LightPass(cam):null;if(light)comp.addPass(light);
const bloom=new UnrealBloomPass(new THREE.Vector2(256,256),.26,.7,1.1);comp.addPass(bloom);
const grade=new ShaderPass({uniforms:{tDiffuse:{value:null},sun:{value:new THREE.Vector2(.5,.5)},T:time,rays:{value:1},slow:{value:0},hurt:{value:0},astra:{value:new THREE.Vector4()}},vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader:`varying vec2 u;uniform sampler2D tDiffuse;uniform vec2 sun;uniform float T,rays,slow,hurt;uniform vec4 astra;
 vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
 float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+T)*43758.5453);}
 void main(){vec3 c=texture2D(tDiffuse,u).rgb;
 ${hi?`vec2 d=(sun-u)/26.;vec2 p=u+d*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));vec3 r=vec3(0.);float w=.69;for(int i=0;i<24;i++){vec3 s=min(texture2D(tDiffuse,p).rgb,vec3(3.2));r+=max(s-vec3(.95),0.)*w;p+=d;w*=.95;}c+=min(r,vec3(14.))*vec3(1.,.72,.42)*.016*rays;`:''}
 c*=1.10;c=aces(c);c=pow(c,vec3(1./2.2));float l=dot(c,vec3(.3,.59,.11));c=mix(vec3(l),c,1.10-.35*slow);c+=vec3(-.012,-.004,.018)*(1.-l)+vec3(.018,.006,-.016)*l;vec2 q=u-.5;c*=1.-dot(q,q)*(.62+.5*slow);c=mix(c,c*(.55+.75*astra.rgb)+astra.rgb*.05,astra.a*smoothstep(.10,.62,length(q)));c+=(h(u*713.)-.5)*.022;gl_FragColor=vec4(c,1.);}`});comp.addPass(grade);
let portrait=false,menuT=1,introT=0,halfX=.55,midX=.05;
const CAM={p:V(),t:V()};
function resize(){const w=innerWidth,h=innerHeight;pick();R.setPixelRatio(ratio);R.setSize(w,h,false);comp.setPixelRatio(ratio);comp.setSize(w,h);cam.aspect=w/h;portrait=cam.aspect<.85;cam.fov=portrait?54:cam.aspect<1.4?56:49;cam.updateProjectionMatrix();
 if(portrait){CAM.p.set(.30,3.62,2.75);CAM.t.set(1.30,-.9,-20)}else{CAM.p.set(.62,2.98,1.62);CAM.t.set(1.5,1.9,-20)}{const t=Math.tan(cam.fov*Math.PI/360)*cam.aspect;midX=(CAM.t.x-CAM.p.x)/20;halfX=Math.min(.56,t*.78);midX+=halfX*(portrait?.1:.24);halfX*=portrait?.86:.72}$('warn').setAttribute('viewBox',`0 0 ${w} ${h}`)}
addEventListener('resize',resize);
// ---------- load ----------
let done=0;const total=17,step=p=>p.then(r=>{done++;$('lb').style.width=Math.min(100,done/total*100)+'%';return r});
const gl=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),glb=n=>step(gl.loadAsync(`./assets/${n}.glb`));
const tl=new THREE.TextureLoader(),tx=(u,c)=>step(tl.loadAsync(u).then(t=>{t.wrapS=t.wrapT=THREE.RepeatWrapping;if(c)t.colorSpace=THREE.SRGBColorSpace;return t}));
resize();
const js=n=>step(fetch(`./assets/${n}.json`).then(r=>r.json())),img=u=>step(new THREE.ImageLoader().loadAsync(u));
const [world,ga,gk,gb,gr,wd,wn,gh,va,vs,ia,is]=await Promise.all([buildWorld(scene,R,hi,step),glb('arjuna'),glb('krishna'),glb('beasts'),glb('army'),tx('./assets/wood.webp',1),tx('./assets/wood_n.webp'),glb('horse'),js('archer'),js('spear'),img('./assets/archer.webp'),img('./assets/spear.webp')]);
wd.repeat.set(1,2.4);wn.repeat.set(1,2.4);
// compressed meshes keep their real size in the node transform; bring it into the geometry
for(const g of[gb,gr]){g.scene.updateMatrixWorld(true);g.scene.traverse(o=>{if(!o.isMesh)return;const s=o.geometry.attributes,q=new THREE.BufferGeometry();q.setIndex(o.geometry.index);for(const k in s){const n=s[k].itemSize,c=s[k].count,f=new Float32Array(c*n);for(let i=0;i<c;i++)for(let j=0;j<n;j++)f[i*n+j]=s[k].getComponent(i,j);q.setAttribute(k,new THREE.BufferAttribute(f,n))}o.geometry=q.applyMatrix4(o.matrixWorld)})}
[ga,gk,gh].forEach(toMetres);
const M=materials(wd,wn),ftex=flagTexture(),chariot=buildChariot(M,ftex);scene.add(chariot.group);
const horses=buildHorses(gh,M);horses.elephant=gb.scene.getObjectByName('elephant').geometry;scene.add(horses.team);chariot.group.add(reins({hleather:new THREE.MeshStandardMaterial({color:0x5a2216,roughness:.6})}));
// Arjuna
const hero=new THREE.Group();hero.add(dress(ga,M));hero.rotation.y=Math.PI;scene.add(hero);const rig=new Rig(hero);
// Krishna, seated, reins in hand. He guides. Nothing on the field ever touches him.
const kr=new THREE.Group();kr.add(dress(gk,M,{skin:'kskin',cloth:'kcloth'}));kr.rotation.y=Math.PI;kr.position.set(.12,.36,-1.52);scene.add(kr);const kig=new Rig(kr);
{const b=kig.b.root;b.position.y+=0;kr.updateMatrixWorld(true);for(const[s,x]of[['L',.17],['R',-.17]]){kig.reach('l',s,x,.52,.52,x*2,.8,.6);kig.aim('foot'+s,0,-.4,1)}kig.turn('spine04',V(1,0,0),.12);kig.reach('a','L',.13,1.16,.42,1,-.6,-.4);kig.reach('a','R',-.13,1.16,.42,-1,-.6,-.4);kig.aim('wristL',-.1,.1,1);kig.aim('wristR',.1,.1,1);kig.curl('L',1.1);kig.curl('R',1.1)}
const bow=new Bow(M);scene.add(bow.g);const panch=conch(),deva=conch();panch.scale.setScalar(1.15);scene.add(panch,deva);
// Krishna's right arm: rest pose is remembered so it can lift the conch and come back to the reins
const armR=['upperarm01R','lowerarm01R','wristR','head','spine03'],krest=Object.fromEntries(armR.map(n=>[n,kig.b[n].quaternion.clone()]));
function krishnaBlows(k){for(const n of armR)kig.b[n].quaternion.copy(krest[n]);kr.updateMatrixWorld(true);panch.visible=k>.04;if(k<=0)return;const h=kig.pos('head'),f=kig.toW(V(0,.10*k,1)).normalize(),m=h.clone().addScaledVector(f,.135).add(V(0,.015,0)),rest=kig.pos('wristR');kig.turn('spine03',V(1,0,0),-.10*k);const t=rest.lerp(m.clone().addScaledVector(f,.035).add(V(0,-.06,0)),k);kig.reachW('a','R',t,kig.toW(V(-1,-.5,.1)));kig.aimW('wristR',f.clone().add(V(0,.5,0)));place(panch,kig,'R',m,f,k)}
function place(o,g,s,m,f,k){const hand=g.pos('finger2-1'+s).addScaledVector(f,-.085).add(V(0,.03,0)),q=clamp((k-.7)/.3,0,1);o.position.copy(hand.lerp(m,q*q*(3-2*q)));o.quaternion.setFromUnitVectors(V(0,0,-1),f)}
// ---------- armies ----------
const poses={};gr.scene.traverse(o=>{if(o.isMesh)poses[o.name]=o.geometry});
const amat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.62,metalness:.12,side:2,envMapIntensity:.9});
// Animated soldiers: positions for every frame live in a texture, two frames are blended per soldier.
const CAP=48,VK={};
function vat(k,d,im){const W=d.verts,N=d.rows,c=document.createElement('canvas');c.width=W;c.height=N*3;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0);const p=g.getImageData(0,0,W,N*3).data,F=new Uint16Array(W*N*4),B=new Uint8Array(W*N*4),o1=W*N*4,o2=o1*2;for(let i=0;i<W*N;i++)for(let j=0;j<4;j++){const q=i*4+j;F[q]=j<3?THREE.DataUtils.toHalfFloat((p[q]*256+p[o1+q])/65535*5-2.5):15360;B[q]=p[o2+q]}
 const tp=new THREE.DataTexture(F,W,N,THREE.RGBAFormat,THREE.HalfFloatType),tn=new THREE.DataTexture(B,W,N);for(const t of[tp,tn]){t.magFilter=t.minFilter=THREE.NearestFilter;t.needsUpdate=true}
 const q=new THREE.BufferGeometry();q.setAttribute('position',new THREE.BufferAttribute(new Float32Array(W*3),3));q.setAttribute('color',new THREE.Float32BufferAttribute(d.color,3));q.setIndex(d.index);const fr=new THREE.InstancedBufferAttribute(new Float32Array(CAP*4),4);q.setAttribute('fr',fr);
 const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.62,metalness:.12,side:2,envMapIntensity:.9});m.customProgramCacheKey=()=>'vat'+k;m.onBeforeCompile=s=>{s.uniforms.vp={value:tp};s.uniforms.vn={value:tn};s.vertexShader='attribute vec4 fr;uniform highp sampler2D vp;uniform sampler2D vn;\n'+s.vertexShader.replace('#include <color_vertex>','#include <color_vertex>\nif(fr.w>.5&&color.r>color.g*2.6&&color.r>.08)vColor.xyz=vec3(1.5,1.12,.62)*color.r*1.5;').replace('#include <beginnormal_vertex>','ivec2 ca=ivec2(gl_VertexID,int(fr.x+.5)),cb=ivec2(gl_VertexID,int(fr.y+.5));vec3 objectNormal=normalize(mix(texelFetch(vn,ca,0).xyz,texelFetch(vn,cb,0).xyz,fr.z)*2.-1.);').replace('#include <begin_vertex>','vec3 transformed=mix(texelFetch(vp,ca,0).xyz,texelFetch(vp,cb,0).xyz,fr.z);')};
 const I=new THREE.InstancedMesh(q,m,CAP);I.count=0;I.frustumCulled=false;I.setColorAt(0,new THREE.Color(1,1,1));scene.add(I);VK[k]={I,fr,clips:d.clips}}
vat('a',va,ia);vat('s',vs,is);
const LOOP={run:1,thrust:1};
function putSoldier(k,x,y,z,ry,clip,ph,o,tint,team,rx=0){const v=VK[k],I=v.I;if(I.count>=CAP)return;const[s,n]=v.clips[clip];let f=LOOP[clip]?((ph%1+1)%1)*n:clamp(ph,0,1)*(n-1),a=Math.floor(f),b=LOOP[clip]?(a+1)%n:Math.min(n-1,a+1),t=f-a;a+=s;b+=s;
 if(o){if(o.clip!==clip){if(o.clip)Object.assign(o,{from:o.row,fade:0});o.clip=clip}o.row=t<.5?a:b;if(o.fade<1){a=o.from;b=o.row;t=o.fade*o.fade*(3-2*o.fade)}}
 const i=I.count++;v.fr.setXYZW(i,a,b,t,team?1:0);qa.setFromEuler(eu.set(rx,ry,0));m2.compose(sc.set(x,y,z),qa,one);I.setMatrixAt(i,m2);col.setRGB(tint,tint*.97,tint*.93);I.setColorAt(i,col)}
const shM=shadowMat(),shG=shadowGeo(),shE=new THREE.InstancedMesh(shG,shM,CAP*2+8);shE.frustumCulled=false;shE.count=0;scene.add(shE);
const flags=[];
const farM=onField(amat.clone(),0,0,'float fp=w0.x*3.1+w0.z*1.7;wp.y+=abs(sin(T*4.6+fp))*.07;wp.x+=sin(T*4.6+fp)*.03*(wp.y+1.);'),farS=onField(shadowMat(),0,0);
{ // the great host behind, in blocks, thinning into haze
 const spots=[];for(let b=0;b<(hi?17:11);b++){const z=-74-(b%4)*17-rnd(0,6),x=(Math.floor(b/4)-2)*42+(b%4)*11+rnd(-7,7);const c=hi?11:7,r=hi?6:4;for(let i=0;i<c;i++)for(let j=0;j<r;j++)spots.push([x+i*1.7+rnd(-.3,.3),z-j*2+rnd(-.35,.35),b]);for(let k=0;k<3;k++)flags.push([x+rnd(0,c*1.7),z-rnd(-1,8),rnd(5,8)])}
 for(const[n,odd]of[['archer_idle_far',1],['spear_stand_far',0]]){const l=spots.filter(s=>s[2]%2===odd),m=new THREE.InstancedMesh(poses[n],farM,l.length);l.forEach(([x,z],i)=>{m.setMatrixAt(i,mat4(x,0,z,rnd(-.3,.3),rnd(.96,1.08)));const t=rnd(.7,1.1);m.setColorAt(i,new THREE.Color(t,t*rnd(.85,1),t*rnd(.8,1)))});m.frustumCulled=false;scene.add(m)}
 const sh=new THREE.InstancedMesh(shG,farS,spots.length);spots.forEach(([x,z],i)=>sh.setMatrixAt(i,mat4(x,.05,z,SHYAW,[1,1,5])));sh.frustumCulled=false;scene.add(sh);
 
 const SWAY='wp.x+=sin(T*2.3+w0.x)*.03*wp.y;wp.y+=abs(sin(T*4.6+w0.x))*.07;';const pg=new THREE.CylinderGeometry(.03,.04,1,5).translate(0,.5,0),pm=new THREE.InstancedMesh(pg,onField(new THREE.MeshStandardMaterial({color:0x3a2416}),0,0,SWAY),flags.length),fg=new THREE.PlaneGeometry(1,1,10,3).translate(.5,0,0),fm=new THREE.MeshStandardMaterial({color:0xffffff,side:2,roughness:.9});
 {const p=fg.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,p.getY(i)*(1-p.getX(i)*.75))}
 fm.onBeforeCompile=s=>{s.uniforms.T=time;s.vertexShader='uniform float T;\n'+s.vertexShader.replace('#include <begin_vertex>','vec3 transformed=position;float fz=instanceMatrix[3].x*1.7;transformed.z+=sin(position.x*5.-T*5.+fz)*.13*position.x;transformed.y+=sin(position.x*3.-T*4.+fz)*.06*position.x;')};
 onField(fm,0,0,SWAY.replace('*wp.y','*5.'));const im=new THREE.InstancedMesh(fg,fm,flags.length);flags.forEach(([x,z,h],i)=>{const y=0;pm.setMatrixAt(i,mat4(x,y,z,0,[1,h,1]));im.setMatrixAt(i,mat4(x,y+h-.6,z,Math.PI+.4,[2.4,1.1,1.6]));im.setColorAt(i,new THREE.Color([0xa8341a,0xd08a2a,0x5a2a4a,0x7a1a14][i%4]))});pm.frustumCulled=im.frustumCulled=false;scene.add(pm,im)}
const elM=amat.clone();elM.onBeforeCompile=s=>{s.uniforms.T=time;s.vertexShader='uniform float T;\n'+s.vertexShader.replace('#include <begin_vertex>','vec3 transformed=position;float eg=T*3.1+modelMatrix[3].x;float le=smoothstep(1.75,.9,position.y)*step(-1.5,-position.z);float eq=eg+(position.x*position.z>0.?0.:3.1416)+(position.z>0.?.7:0.);transformed.z+=le*sin(eq)*(1.75-position.y)*.26;transformed.y+=le*max(0.,cos(eq))*.16;float tr=smoothstep(2.3,.4,position.y)*step(1.62,position.z);transformed.x+=tr*sin(eg*.6)*.28;transformed.z+=tr*sin(eg*.6+1.)*.10;')};
const far=[];for(const[x,z]of[[-34,-78],[27,-86],[-9,-104],[52,-99],[-62,-101]]){const e=new THREE.Mesh(horses.elephant,elM);e.position.set(x,hgt(x,z),z);e.rotation.y=rnd(-.4,.4);scene.add(e);far.push(e)}
const litter=[];// what the day has left behind
{const ag=arrowGeo(),am=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.8,side:2}),n=hi?420:180,m=new THREE.InstancedMesh(ag,onField(am,64,3),n);for(let i=0;i<n;){const z=3-rnd()*64,x=rnd(-1,1)*(3+rnd()*34);if(Math.abs(x)<2.6)continue;m.setMatrixAt(i++,mat4(x,-.05,z,rnd(-.5,.5)+(rnd()<.3?3:0),1.05,-rnd(.7,1.35)))}m.frustumCulled=false;scene.add(m);
 for(const[x,z,rx,ry,rz]of[[4.6,-10,1.25,.4,.2],[-6.5,-35,1.0,1.1,.3],[11,-60,.2,.9,.35]]){const w=wheel(M,.82);w.rotation.set(0,ry,rx);scene.add(w);litter.push([w,x,z,.22])}
 const sg=new THREE.SphereGeometry(.36,24,10,0,6.3,0,1.05),sm=M.metal;for(let i=0;i<14;i++){const z=-i*6-rnd(0,5),x=(i%2?1:-1)*rnd(3.3,15);const s=new THREE.Mesh(sg,i%2?sm:M.leather);s.material=i%2?sm:new THREE.MeshStandardMaterial({color:0x4a2416,roughness:.6,side:2});litter.push([s,x,z,-.12]);s.rotation.set(rnd(-.4,.4),0,rnd(-.4,.4));s.castShadow=s.receiveShadow=true;scene.add(s)}}
// ---------- dust, embers, sparks ----------
const dustTex=(()=>{const k=document.createElement('canvas');k.width=k.height=128;const g=k.getContext('2d');for(let i=0;i<34;i++){const a=rnd(0,6.28),r=rnd(0,30),x=64+Math.cos(a)*r,y=64+Math.sin(a)*r,s=rnd(12,30),q=g.createRadialGradient(x,y,0,x,y,s);q.addColorStop(0,'rgba(255,255,255,.16)');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.fillRect(0,0,128,128)}return new THREE.CanvasTexture(k)})();
class Puffs{constructor(n,map,add,light){this.n=n;this.i=0;this.d=Array.from({length:n},()=>({l:0,m:1,p:V(),v:V(),s:1,g:0,a:1,c:new THREE.Color(1,1,1)}));const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,0,2,3]);this.a=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4);this.b=new THREE.InstancedBufferAttribute(new Float32Array(n*4),4);g.setAttribute('ia',this.a);g.setAttribute('ib',this.b);g.instanceCount=n;
  this.m=new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:add?THREE.AdditiveBlending:THREE.NormalBlending,uniforms:{t:{value:map}},vertexShader:'attribute vec4 ia,ib;varying vec2 q;varying vec4 c;varying float r;varying vec3 w;void main(){q=position.xy;c=ib;r=ia.x*1.3;vec4 p=viewMatrix*vec4(ia.xyz,1.);w=ia.xyz-cameraPosition;p.xy+=position.xy*ia.w;gl_Position=projectionMatrix*p;}',
   fragmentShader:`uniform sampler2D t;varying vec2 q;varying vec4 c;varying float r;varying vec3 w;void main(){${add?'float a=exp(-dot(q,q)*5.);gl_FragColor=vec4(c.rgb*a*c.a,1.);':`float s=sin(r),k=cos(r);vec2 u=mat2(k,-s,s,k)*q*.7;float a=texture2D(t,u*.5+.5).a*smoothstep(1.,.5,length(q));float g=pow(max(dot(normalize(w),vec3(${SUN.x},${SUN.y},${SUN.z})),0.),6.);gl_FragColor=vec4(c.rgb*mix(vec3(.36,.25,.20),vec3(1.05,.62,.32),g),a*c.a);`}}`}));this.m.frustumCulled=false;this.m.renderOrder=5;scene.add(this.m)}
 add(p,v,s,g,life,a,c){const o=this.d[this.i=(this.i+1)%this.n];o.p.copy(p);o.v.copy(v);o.s=s;o.g=g;o.l=o.m=life;o.a=a;if(c)o.c.set(c)}
 tick(dt,gr,dz=0){const A=this.a.array,B=this.b.array;this.d.forEach((o,i)=>{if(o.l>0){o.l-=dt;o.v.y-=gr*dt;o.v.multiplyScalar(1-dt*.9);o.p.addScaledVector(o.v,dt);o.p.z+=dz;o.s+=o.g*dt}const k=Math.max(0,o.l/o.m);A[i*4]=o.p.x;A[i*4+1]=o.p.y;A[i*4+2]=o.p.z;A[i*4+3]=k>0?o.s:0;B[i*4]=o.c.r;B[i*4+1]=o.c.g;B[i*4+2]=o.c.b;B[i*4+3]=o.a*Math.min(1,k*2.2)*Math.min(1,(1-k)*7+.15)});this.a.needsUpdate=this.b.needsUpdate=true}}
const dust=new Puffs(hi?150:70,dustTex,false),spark=new Puffs(120,dustTex,true);
const puff=(p,n=4,s=.5,a=.4)=>{for(let i=0;i<n;i++)dust.add(V(p.x+rnd(-.3,.3),p.y+rnd(0,.2),p.z+rnd(-.3,.3)),V(rnd(-.6,.6)+.4,rnd(.2,.9),rnd(-.3,.7)),s*rnd(.6,1.2),rnd(.7,1.5),rnd(1.2,2.4),a)};
const sparks=(p,n,c=0xffb050)=>{for(let i=0;i<n;i++)spark.add(p,V(rnd(-4,4),rnd(-1,4.5),rnd(-4,4)),rnd(.03,.07),0,rnd(.25,.7),6,c)};
let dustClock=0;
// ---------- arrows ----------
const AG=arrowGeo(),AMAX=90,aMesh=new THREE.InstancedMesh(AG,new THREE.MeshStandardMaterial({vertexColors:true,roughness:.55,side:2}),AMAX);aMesh.frustumCulled=false;aMesh.castShadow=true;scene.add(aMesh);
const trailG=new THREE.BufferGeometry(),TR=AMAX;trailG.setAttribute('position',new THREE.BufferAttribute(new Float32Array(TR*12),3));trailG.setAttribute('color',new THREE.BufferAttribute(new Float32Array(TR*16),4));{const ix=[];for(let i=0;i<TR;i++)ix.push(i*4,i*4+1,i*4+2,i*4+1,i*4+3,i*4+2);trailG.setIndex(ix)}const trail=new THREE.Mesh(trailG,new THREE.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,side:2,fog:false}));trail.frustumCulled=false;trail.renderOrder=6;scene.add(trail);
let arrows=[];const G=9.8,F0=V(0,0,-1),qa=new THREE.Quaternion(),ma=new THREE.Matrix4(),one=V(1,1,1);
function shootVel(a,b,sp){const d=b.clone().sub(a),x=Math.hypot(d.x,d.z),y=d.y,s2=sp*sp,k=s2*s2-G*(G*x*x+2*y*s2),th=k>0?Math.atan2(s2-Math.sqrt(k),G*x):Math.PI/4;const h=V(d.x,0,d.z).normalize().multiplyScalar(Math.cos(th)*sp);h.y=Math.sin(th)*sp;return h}
const segDist=(p,q,a,b)=>{const u=q.clone().sub(p),v=b.clone().sub(a),w=p.clone().sub(a),A=u.dot(u),B=u.dot(v),C=v.dot(v),D=u.dot(w),E=v.dot(w),k=A*C-B*B;let s=k<1e-7?0:clamp((B*E-C*D)/k,0,1),t=C<1e-7?0:clamp((B*s+E)/C,0,1);s=A<1e-7?0:clamp((B*t-D)/A,0,1);return{d:w.addScaledVector(u,s).addScaledVector(v,-t).length(),s}};
// ---------- game state ----------
const G0=()=>({on:false,t:0,wave:-1,score:0,hp:100,charge:1,clean:0,earned:0,astra:null,used:{},casts:0,advice:'',streak:0,best:0,shots:0,hits:0,cuts:0,felled:0,queue:[],over:false,rest:0,evades:0,air:-9,later:[],st:{wounds:{},lost:0,blocked:0,perfect:0,steps:0,ducks:0,offered:0,astraFelled:0,time:0,frames:0,skipped:false,by:''}});
let ease=0;const press=()=>pressure(S.wave,ease,S.hp,S.t),inAir=()=>arrows.reduce((n,a)=>n+(a.foe&&!a.stuck&&!a.missed?1:0),0)+foes.reduce((n,f)=>n+(f.st==='draw'&&!f.shot?1:0),0),mayShoot=()=>{const q=press();return !S.over&&!S.astra&&inAir()<q.air&&S.t-S.air>q.gap*(touch?1.12:1)};
// Rhythm: hits in a row quicken the hand. A miss or a wound ends it.
const flow=()=>Math.min(1,S.streak/10),mult=()=>1+Math.floor(Math.min(12,S.streak)/3);
let sunk=0,speed=0,gait=0,hoofN=0,bounce=0,roll=0,dz=0;const mates=[];for(let i=0;i<(hi?13:6);i++){const s=i%2?1:-1;mates.push({k:i%3?'s':'a',x:s*(7.5+rnd(0,13)),z:-3-rnd(0,19),ph:rnd(),w:rnd(0,6),tint:rnd(.8,1.15)})}
let S=G0(),foes=[],state='load',slow=1,slowT=0,shake=0;
const me={x:-.10,tx:-.10,lane:1,duck:0,dT:0,lean:0,draw:0,want:0,aim:V(0,.02,-1).normalize(),rel:0,full:0,nock:1};
const LANES=[-.50,-.04,.42];
function spawn(k){if(k==='x'){const a=[-1,1][rnd()<.5?0:1]*rnd(1.75,2.9);incoming(V(Math.sin(a)*34,2.2,-Math.cos(a)*34),1);return}
 if(k==='e'){const s=rnd()<.5&&!portrait?-1:1;foes.push({k,x:s*rnd(portrait?4.5:5.5,portrait?6:9.5),z:-70,hp:7,st:'walk',t:0,cd:3,ph:rnd(0,6),tint:1,r:1.15,f:0});return}
 const sl=(S.slot=(S.slot||0)+1);let x,tr=0;do{x=(midX+rnd(-1,1)*halfX)*(k==='a'?30:36);if(Math.abs(x)<3.5)x=(x<0?-1:1)*(3.5+rnd(0,2))}while(foes.some(f=>f.k===k&&f.z<-40&&Math.abs(f.x-x)<1.8)&&tr++<12);
 const f={k,x,ax:x,z:-rnd(66,74),hp:1,st:'run',t:0,cd:rnd(0,.5),hold:rnd(.7,1.7),ph:rnd(),tint:rnd(.78,1.12),r:.52,f:0,ry:0,gx:(sl%3?1:-1)*(portrait?2.3+(sl%3)*.3:2.65+(sl%3)*.5),gz:(portrait?-9:-6.6)-(sl%5)*.85,fade:1};foes.push(f)}
const body=()=>{const y=FLOOR-me.duck*.62;return[V(me.x,y+.75,.05),V(me.x,y+1.72-me.duck*.12,.0)]};
const chest=()=>V(me.x,FLOOR+1.36-me.duck*.55,.02);
function incoming(from,rear,by=rear?'side_arrow':'archer'){const to=chest().add(V(rnd(-.08,.08),rnd(-.15,.12),0));S.air=S.t;const v=shootVel(from,to,press().speed*(rear?.92:rnd(.96,1.06)));arrows.push({p:from.clone(),q:from.clone(),v,foe:1,life:7,rear,to,by});if(rear)sound.warn(clamp(from.x/20,-1,1))}
function loose(target,pull,perfect,f){const p0=bow.g.localToWorld(V(0,0,-.2)),v=shootVel(p0,target,pace(pull));arrows.push({p:p0,q:p0.clone(),v,foe:0,life:4,pull,pierce:perfect?3:0,perfect,f,hit:new Set()})}
// ---------- the bow ----------
// Every press ends in an arrow. A release that comes before the string is ready is kept and loosed the moment it is.
// Power changes speed and force, never whether the arrow reaches: the arc is solved for the speed it really has.
const FAST=88,SLOW=58,RELOAD=.10,pace=p=>lerp(SLOW,FAST,p),PERFECT=.36;
const lead=(t,sp)=>{const p0=chest();if(t.a){const a=t.a;if(a.dead||a.stuck||a.missed)return null;let k=a.p.distanceTo(p0)/(sp+25);const f=V();for(let i=0;i<4;i++){f.copy(a.p).addScaledVector(a.v,k);f.y-=.5*G*k*k;k=f.distanceTo(p0)/sp}return f.z<-1?f:null}
 if(t.f){const f=t.f;if(f.st==='dead'||f.z>-1.5)return null;let k=Math.hypot(f.x,f.z)/sp;for(let i=0;i<2;i++)k=Math.hypot(f.x+(f.vx||0)*k-p0.x,f.z+(f.vz||0)*k)/sp;const x=f.x+(f.vx||0)*k,z=f.z+(f.vz||0)*k;return V(x,hgt(x,z)+t.h,z)}return t.p};
const buzz=n=>{try{navigator.vibrate&&navigator.vibrate(n)}catch{}};
// ---------- aiming ----------
const ray=new THREE.Raycaster(),ndc=new THREE.Vector2();
const scr=p=>{const q=p.clone().project(cam);return[(q.x+1)/2*innerWidth,(1-q.y)/2*innerHeight,q.z]};
function targetAt(sx,sy,near,wide){let best=null,bd=near||wide||(touch?58:46);
 for(const a of arrows)if(a.foe&&!a.stuck&&!a.missed&&a.v.z>0){const[x,y,z]=scr(a.p),d=Math.hypot(x-sx,y-sy)/1.2;if(z<1&&d<bd){const p=lead({a},FAST);if(p){bd=d;best={k:'cut',a,p}}}}
 if(best)return best;bd=wide||(touch?58:46);
 for(const f of foes)if(f.st!=='dead'&&f.z<-1.5){const y=hgt(f.x,f.z),e=f.k==='e',[x1,y1,z]=scr(V(f.x,y+.2,f.z)),[,y2]=scr(V(f.x,y+(e?4:1.75),f.z)),cy=clamp(sy,y2,y1),d=(Math.hypot(sx-x1,sy-cy)-(e?34:0))/clamp(24/Math.hypot(f.x,f.z),.30,1);if(z<1&&d<bd){const k=(y1-cy)/Math.max(1,y1-y2),t={k:'foe',f,h:e?.9+k*2.2:.55+k*.95},p=lead(t,FAST);if(p){bd=d;t.p=p;best=t}}}
 if(best)return best;ndc.set(sx/innerWidth*2-1,1-sy/innerHeight*2);ray.setFromCamera(ndc,cam);const o=ray.ray.origin,d=ray.ray.direction;let t=d.y<-.005?Math.min(95,-(o.y)/d.y):95;return{p:o.clone().addScaledVector(d,t),k:'sky'}}
let clock=0;const ptr={id:null,x:0,y:0,sx:0,sy:0,t:0,mx:0,my:0};let sw={};
const cv=$('c');
cv.addEventListener('pointerdown',e=>{sound.start();if(state!=='play'||S.over)return;e.preventDefault();if(S.intro>0){skip();return}const z=sw[e.pointerId]={x:e.clientX,y:e.clientY,t:clock};if(ptr.id===null&&e.button===0){ptr.id=e.pointerId;ptr.mouse=e.pointerType==='mouse';ptr.held=0;me.go=null;ptr.fx=e.clientX;ptr.fy=e.clientY;let t=targetAt(e.clientX,e.clientY),x=e.clientX,y=e.clientY;
 // a thumb laid down anywhere takes up the aim where it was; laid on a man, it takes him
 if(!ptr.mouse){z.on=t.k==='sky'?null:t;if(!z.on){x=ptr.cx??innerWidth*.6;y=ptr.cy??innerHeight*.45;t=targetAt(x,y,0,110)}}
 ptr.x=ptr.ax=x;ptr.y=ptr.ay=y;ptr.lock=t.k==='sky'?null:t;aimPt=t;stick(1);try{cv.setPointerCapture(e.pointerId)}catch{}sound.draw()}});
addEventListener('pointermove',e=>{ptr.mx=e.clientX;ptr.my=e.clientY;if(e.pointerId!==ptr.id)return;if(ptr.mouse){ptr.x=e.clientX;ptr.y=e.clientY;return}
 // the aim moves further than the thumb, and slows while it rests on a man
 const g=ptr.lock?.8:1.5;ptr.x=clamp(ptr.x+(e.clientX-ptr.fx)*g,8,innerWidth-8);ptr.y=clamp(ptr.y+(e.clientY-ptr.fy)*g,innerHeight*.12,innerHeight*.86);ptr.fx=e.clientX;ptr.fy=e.clientY});
// Under a thumb the aim travels with the man it holds, so a still thumb stays on him and a slide starts from where he is now.
function stick(land){const t=ptr.lock;if(!t||ptr.mouse||!(t.f||t.a)){ptr.on=null;return}const o=t.f||t.a,q=t.f?scr(V(t.f.x,hgt(t.f.x,t.f.z)+(t.f.k==='e'?2:1.1),t.f.z)):scr(t.a.p);if(land){ptr.x=ptr.ax=q[0];ptr.y=ptr.ay=q[1]}else if(ptr.on===o){const dx=q[0]-ptr.q[0],dy=q[1]-ptr.q[1];ptr.x+=dx;ptr.y+=dy;ptr.ax+=dx;ptr.ay+=dy}ptr.q=q;ptr.on=o}
const cancel=()=>{ptr.id=null;me.go=null;me.want=0};
const up=e=>{const w=sw[e.pointerId];delete sw[e.pointerId];const mine=e.pointerId===ptr.id;if(state!=='play'){if(mine)ptr.id=null;return}
 // a flick: sideways steps, down ducks. A quick pull down that began on a man is still a shot at him.
 if(w&&e.pointerType!=='mouse'){const dx=e.clientX-w.x,dy=e.clientY-w.y;if(clock-w.t<.21&&Math.hypot(dx,dy)>38){if(Math.abs(dx)>Math.abs(dy)*1.4){if(mine)cancel();dodge(Math.sign(dx));return}if(dy>0&&!(mine&&w.on)){if(mine)cancel();duck();return}if(mine&&w.on){ptr.lock=w.on;ptr.id=null;release();return}}}
 if(mine){if(ptr.mouse){ptr.x=e.clientX;ptr.y=e.clientY}ptr.id=null;release()}};
addEventListener('pointerup',up);addEventListener('pointercancel',e=>{delete sw[e.pointerId];if(e.pointerId===ptr.id)cancel()});cv.addEventListener('contextmenu',e=>e.preventDefault());
cv.addEventListener('touchstart',e=>e.preventDefault(),{passive:false});addEventListener('gesturestart',e=>e.preventDefault());
let aimPt={p:V(4,1,-40),k:'sky'};
function dodge(d){const l=clamp(me.lane+d,0,2);if(l!==me.lane){me.lane=l;me.tx=LANES[l];me.lean=d;me.safe=.30;me.step=.5;S.st.steps++;sound.step();buzz(6)}}
function duck(){if(me.dT<.2){S.st.ducks++;me.safe=.30;me.step=.5}me.dT=.75}
// The pointer (or the sliding thumb) is the aim for as long as the string is held. Move it and the aim goes with it; keep it still and the
// bow stays on the man under it. A foe already in the aim is only given up to an arrow in the air when the pointer is right on it.
function slideAim(force){const d=Math.hypot(ptr.x-ptr.ax,ptr.y-ptr.ay);if(!(d>3||force&&d>0))return;ptr.ax=ptr.x;ptr.ay=ptr.y;const t=targetAt(ptr.x,ptr.y,ptr.lock&&ptr.lock.f?16:0);ptr.lock=t.k==='sky'?null:t;aimPt=t}
function release(){if(ptr.mouse||!ptr.lock)slideAim(true);ptr.cx=ptr.x;ptr.cy=ptr.y;me.go={t:ptr.lock||{...aimPt},x:ptr.ax,y:ptr.ay};fire()}
// Called on release and then every frame until the arrow is away.
function fire(){if(!me.go||me.nock<.55||me.draw<.30)return;const g=me.go,p=me.draw,perfect=me.full>0&&me.full<PERFECT&&p>.97;let at=lead(g.t,pace(p));if(!at){const t=targetAt(g.x,g.y);at=lead(t,pace(p))||t.p}
 me.go=null;S.shots++;loose(at,p,perfect,g.t.f);bow.kick=1;me.rel=RELOAD;me.draw=me.want=0;me.full=0;me.nock=0;me.recoil=perfect?1:.55+p*.2;sound.twang(p);buzz(perfect?18:9);if(perfect){S.st.perfect++;gain(.02);say('Clean',.45)}}
// ---------- divya astras ----------
// Three men felled without a wound earns one, five fills it. It then takes RETURN seconds to come back; clean play shortens the wait.
const gain=x=>{if(!S.astra)S.charge=Math.min(1,S.charge+x);astraHud()};
const NAMES={v:'wind',t:'many_arjunas',n:'serpents'};
const canCast=()=>state==='play'&&!S.over&&!(S.intro>0)&&S.rest<=0&&!S.astra&&S.charge>=1&&S.earned;
function cast(k){if(!canCast()){if(state==='play'&&!S.astra&&!(S.intro>0)&&S.rest<=0)$('astra').animate?.([{transform:'none'},{transform:'translateX(-5px)'},{transform:'translateX(4px)'},{transform:'none'}],{duration:220});return}
 const A=ASTRAS[k],lvl=S.clean>=FULL?1:0;tell('astra',{astra:NAMES[k],advised:NAMES[S.advice]||'none',followed_advice:k===S.advice,full_power:!!lvl,wave:clamp(S.wave,0,4)+1,strength:Math.round(S.hp),foes:foes.filter(f=>f.st!=='dead'&&f.z>-62).length,cast_number:S.casts+1});S.astra={k,t:0,dur:A.dur[lvl],lvl};S.casts++;S.used[k]=1;S.last=k;S.charge=0;S.clean=0;S.earned=0;S.advice='';$('adv').classList.remove('on');slowT=Math.max(slowT,calm?0:.8);buzz([20,30,60]);sound.astra(k);
 me.recoil=1;bow.kick=1;me.nock=0;me.rel=RELOAD;sound.twang(1);const p0=bow.g.localToWorld(V(0,0,-.2)),c={v:0xcfe0f0,t:0xffb43c,n:0x6fd060}[k];arrows.push({p:p0,q:p0.clone(),v:V(4,26,-46),foe:0,life:1.3,pull:1,perfect:1,rite:c,scored:1,hit:new Set()});for(let i=0;i<22;i++)spark.add(p0.clone(),V(rnd(-1.6,1.6),rnd(.4,3),-rnd(2,7)),rnd(.012,.03),0,rnd(.4,1),6,c);
 $('an').innerHTML=`<span lang="sa">${A.d}</span>${A.n}`;$('as').textContent=A.cast;$('call').classList.add('on');S.callT=2.4;$('bl').style.opacity=0;
 if(k==='v'){art.R=2;for(const a of arrows)if(a.foe&&!a.stuck){a.missed=1;S.cuts++}}
 else if(k==='n')for(const f of foes)if(f.st!=='dead'&&f.z>-(lvl?66:52)){f.bound=S.astra.dur+.6-Math.hypot(f.x,f.z)*.012;f.bt=0;f.seed=rnd(0,6)}
 if(k==='t'){const L=foes.filter(f=>f.st!=='dead'&&f.z>-60),n=art.gv.count,g=S.astra.g=[];for(let i=0;i<n;i++){const f=L[i%Math.max(1,L.length)],s=i<L.length*2&&f?[f.x+rnd(-3.2,3.2),f.z+rnd(-3,3)]:[(midX+rnd(-1,1)*halfX)*30,-rnd(12,34)];if(Math.abs(s[0])<3.2)s[0]=s[0]<0?-3.2-rnd(0,1):3.2+rnd(0,1);g.push({x:s[0],z:Math.min(-9,s[1]),ry:rnd(-2.6,2.6),d:rnd(0,.5),s:rnd(0,9)})}}
 hud()}
function clearAstra(){S.astra=null;gust.value=0;art.wind.visible=false;art.snake.count=0;if(art.ghosts)art.ghosts.count=0;grade.uniforms.astra.value.w=0;for(const i of['adv','call'])$(i).classList.remove('on')}
// Under Tvashtra every man takes the one beside him for Arjuna.
function madden(f,dt){if(!f.mad){f.mad=1;f.mt=rnd(0,.7);f.shot=0;f.close=0}f.z+=dz;let b=null,bd=26;for(const o of foes)if(o!==f&&o.st!=='dead'&&o.z>-66){const d=Math.hypot(o.x-f.x,o.z-f.z)+(o.k==='e'?4:0);if(d<bd){bd=d;b=o}}const g=S.astra?.g,t=b||(g&&g[Math.floor(f.ph*7)%g.length|0]);if(!t)return;
 const want=Math.atan2(t.x-f.x,t.z-f.z);let da=want-f.ry;da=Math.atan2(Math.sin(da),Math.cos(da));f.ry+=da*(1-Math.exp(-dt*9));
 if(f.k==='a'){f.mt+=dt*1.5;if(!f.shot&&f.mt>1.33){f.shot=1;if(b){const p=V(f.x,hgt(f.x,f.z)+1.5,f.z),v=shootVel(p,V(b.x+(b.vx||0)*.2,hgt(b.x,b.z)+(b.k==='e'?2.2:1.15),b.z+(b.vz||0)*.2),34);arrows.push({p,q:p.clone(),v,foe:0,life:2,pull:1,mad:b,scored:1,hit:new Set()})}}if(f.mt>1.9){f.mt=0;f.shot=0}}
 else{f.close=bd<1.5;if(f.close){f.mt+=dt;f.t=f.mt;if(f.mt>.95&&b){f.mt=0;sound.clash();if((b.hp-=1)<=0)fell(b,{astra:1})}}else{const v=5.5*dt/Math.max(.1,Math.hypot(t.x-f.x,t.z-f.z));f.x+=(t.x-f.x)*v;f.z+=(t.z-f.z)*v;f.ph+=dt*2.8}}}
function calmDown(f){if(!f.mad)return;f.mad=0;f.t=0;f.close=0;f.mt=0;if(f.k==='a'){f.st='idle';f.cd=rnd(.5,1.4)}else{f.st='run';const k=clamp((f.z+34)/(f.gz+34),0,1),e=k*k*(3-2*k);f.ax=e<.9?(f.x-f.gx*e)/(1-e):f.x}}
function tickAstra(dt,raw){S.callT=(S.callT||0)-raw;if(S.callT<=0)$('call').classList.remove('on');const a=S.astra;
 if(!a){gust.value=damp(gust.value,0,1.2,dt);if(S.rest<=0&&!(S.intro>0)&&!S.over&&S.wave>=0){const was=S.charge;S.charge=Math.min(1,S.charge+dt/RETURN);
   if(S.clean>=NEED)S.earned=1;S.advT=(S.advT||0)-dt;if(S.earned&&S.charge>=1&&foes.some(f=>f.st!=='dead'&&f.z>-55)){if(!S.advice||S.advT<=0){const k=advise(foes,inAir(),S.hp,S.last,S.used);if(!S.advice||k!==S.advice){const first=!S.advice;S.advice=k;S.advT=5;$('advt').textContent=ASTRAS[k].say;$('adv').classList.add('on');S.advShow=4.2;if(first){S.st.offered++;sound.ready();if(!calm)slowT=Math.max(slowT,.45);buzz(20)}}else S.advT=2}}
   if((S.advShow=(S.advShow||0)-raw)<0)$('adv').classList.remove('on');if(was!==S.charge||S.clean!==S.shown){S.shown=S.clean;astraHud()}}return}
 a.t+=dt;const k=a.t/a.dur;grade.uniforms.astra.value.set(...ASTRAS[a.k].tint,.75*clamp(a.t*4,0,1)*clamp((1-k)*4,0,1));
 if(a.k==='v'){art.R+=dt*(a.lvl?34:28);gust.value=damp(gust.value,k<.75?1:0,3,dt);const far=a.lvl?68:46;
  for(const f of foes)if(f.st!=='dead'&&!f.blown&&-f.z<Math.min(far,art.R)){f.blown=1;if(f.k==='e'){f.push=17;f.hp-=a.lvl?5:3;puff(V(f.x,1,f.z),10,1.6,.4);if(f.hp<=0)fell(f,{astra:1})}else{fell(f,{astra:1});f.air={x:(f.x>0?1:-1)*rnd(1,5),vy:rnd(5,9.5),z:-rnd(9,17),r:-rnd(4,9)}}}
  if(k<.8)for(let i=0;i<3;i++){const z=-Math.min(46,rnd(2,art.R));dust.add(V(rnd(-1,1)*(4-z*.6),rnd(.2,3),z),V(rnd(-2,2),rnd(.2,1.6),-rnd(16,30)),rnd(.5,1.4),2.4,rnd(.5,1.1),.22)}}
 else if(a.k==='t'){if(rnd()<dt*20){const g=a.g[Math.floor(rnd(0,a.g.length))];if(g)spark.add(V(g.x+rnd(-.5,.5),rnd(.3,2.2),g.z),V(0,rnd(.4,1.4),0),rnd(.03,.07),0,.8,3,0xffb43c)}for(const g of a.g)g.z+=dz}
 if(a.t>=a.dur){for(const f of foes){calmDown(f);f.blown=0}if(a.k==='t')for(const g of a.g)sparks(V(g.x,1.2,g.z),5,0xffb43c);S.astra=null;grade.uniforms.astra.value.w=0;astraHud()}else if(Math.floor(a.t*5)!==a.h){a.h=Math.floor(a.t*5);astraHud()}}
function drawAstra(dt){const a=S.astra,W=art.wind;W.visible=a?.k==='v'&&art.R<90;if(W.visible){const r=art.R;W.scale.set(r,3+r*.16,r);W.position.set(0,W.scale.y*.5-.4,2);W.material.uniforms.a.value=clamp((90-r)/45,0,1)*clamp(r/7,0,1)}
 let n=0;for(const f of foes)if((f.bound>0||f.bt>0)&&n<40&&f.bt!==undefined){f.bt=(f.bt||0)+(f.bound>0&&f.st!=='dead'?dt:-dt*3);if(f.bt<=0){f.bt=undefined;continue}f.bt=Math.min(f.bt,1.4);const k=clamp((f.bt-.35)/.6,0,1),e=k*k*(3-2*k),s=f.k==='e'?2.9:1.12,d=Math.atan2(-f.x,-f.z);art.snake.setMatrixAt(n,mat4(f.x+Math.sin(d)*(1-e)*2.2,hgt(f.x,f.z)-(1-clamp(f.bt*5,0,1))*.3,f.z+Math.cos(d)*(1-e)*2.2,d+Math.PI,s));art.iv.setXY(n++,e,f.seed||0)}
 art.snake.count=n;if(n){art.snake.instanceMatrix.needsUpdate=art.iv.needsUpdate=true}
 const G=art.ghosts;if(G){let c=0;if(a?.k==='t')for(const g of a.g){if(g.z>1)continue;const k=clamp((a.t-g.d)*2.2,0,1)*clamp((a.dur-a.t)*2,0,1);if(k<=0)continue;G.setMatrixAt(c,mat4(g.x,hgt(g.x,g.z),g.z,g.ry,1.08));art.gv.setXY(c++,k,g.s)}G.count=c;if(c)G.instanceMatrix.needsUpdate=art.gv.needsUpdate=true}}
function astraHud(){const a=S.astra,c=a?1-a.t/a.dur:S.charge,full=!a&&S.charge>=1,ok=full&&S.earned;$('astra').className=a?'live':ok?(S.clean>=FULL?'ok full':'ok'):full?'wait':'cool';$('astra').style.setProperty('--c',(c*360).toFixed(1)+'deg');
 for(const k in ASTRAS){const b=$('as-'+k).classList;b.toggle('pick',ok&&S.advice===k);b.toggle('now',a?.k===k)}[...$('pips').children].forEach((p,i)=>p.className=i<S.clean?'on':'');
 const left=NEED-S.clean;$('ast').textContent=a?ASTRAS[a.k].s:!full?`Returns in ${Math.max(1,Math.ceil((1-S.charge)*RETURN))}`:ok?(S.clean>=FULL?'Full power':'Ready'):`Fell ${left} more unhurt`}
addEventListener('keydown',e=>{const k=e.key.toLowerCase();if(k==='escape'||k==='p'){state==='play'?pause():state==='paused'&&resume();return}if(k==='f'){meter=!meter;$('fps').hidden=!meter}if(state!=='play'||e.repeat)return;if(S.intro>0){if(k===' '||k==='enter')skip();return}if(k==='a'||k==='arrowleft')dodge(-1);else if(k==='d'||k==='arrowright')dodge(1);else if(k==='s'||k==='arrowdown')duck();else if(k===' '){e.preventDefault();cast(S.advice||'v')}else if(k==='1')cast('v');else if(k==='2')cast('t');else if(k==='3')cast('n')});
// ---------- interface ----------
const screens=['menu','howto','paused','end'],show=n=>screens.forEach(s=>$(s).hidden=s!==n);
function hud(){$('score').textContent=S.score.toLocaleString();$('mult').textContent=mult()>1?`x${mult()}`:'';$('wave').textContent=`${clamp(S.wave+1,1,5)} / 5`;$('hp').style.transform=`scaleX(${S.hp/100})`;astraHud()}
let sayT=0,tries=0;const say=(t,d=1.3)=>{$('msg').textContent=t;sayT=d};
function start(at=0){clearAstra();S=G0();foes=[];arrows=[];Object.assign(me,{x:-.1,tx:-.1,lane:1,duck:0,dT:0,draw:0,want:0,rel:0,full:0,nock:1});ptr.id=null;state='play';awake(1);S.wave=S.from=at;S.wave--;S.rest=at?.6:1.2;S.intro=at?1.6:INTRO;ease=at?ease:Math.min(ease,2);Object.assign(me,{go:null,safe:0,step:0,sink:0,recoil:0});show('');sound.start();sound.hush(false);sound.drive=0;sound.cutWar();if(!at)sound.war();else sound.conch();S.at=performance.now();S.n=++tries;record.runs++;keep();tell('started',{attempt:tries,from_wave:at+1,ease,battles_played:record.runs,best_wave:record.best_wave,sound_on:sound.on});$('msg').className='low';hud()}
const INTRO=11.2,skip=()=>{if(S.intro>1.6){S.st.skipped=true;S.intro=1.6;sound.cutWar();sayT=.2}};
const swell=(t,a,b)=>{const e=x=>{x=clamp(x,0,1);return x*x*(3-2*x)};return e((t-a)/.7)*(1-e((t-b)/.8))};
function tickIntro(raw){const t=INTRO-S.intro,p=S.intro;S.intro-=raw;const c=(a)=>t<a&&t+raw>=a;if(c(.25))say('Krishna sounds Panchajanya',2.9);if(c(3.6))say('Arjuna answers with Devadatta',2.9);if(c(6.9))say('The whole field replies',2.6);if(p>1.6&&S.intro<=1.6)sound.boom();if(S.intro<=0){S.intro=0;$('msg').className='';$('hud').classList.add('on')}}
// First minutes on a phone: one short line at a time, gone as soon as the hand has done it.
let taught=0;try{taught=+localStorage.getItem('kuru-taught')||0}catch{}
function coach(hot){let t='';if(taught<4&&!S.over&&!S.astra&&!(S.advShow>0)&&!(S.intro>0)&&S.wave>=0){if(taught<1){t='Touch and hold to draw';if(me.draw>.6)taught=1}else if(taught<2){t='Slide to aim. Let go to shoot.';if(S.hits>=2)taught=2}else if(taught<3){if(hot)taught=3}else{t='An arrow is coming. Step aside.';if(me.step>0){taught=4;try{localStorage.setItem('kuru-taught',4)}catch{}}}}if(t!==S.coach){S.coach=t;$('coach').textContent=t;$('coach').classList.toggle('on',!!t)}}
// How the player is doing. count() is everything so far in this battle; since() is the part that belongs to one wave.
const pct=(a,b)=>b?Math.min(100,Math.round(a/b*100)):0,count=()=>({score:S.score,felled:S.felled,cut:S.cuts,evaded:S.evades,astras:S.casts,shots:S.shots,hits:S.hits,blocked_by_shield:S.st.blocked,perfect_shots:S.st.perfect,steps:S.st.steps,ducks:S.st.ducks,astras_offered:S.st.offered,felled_by_astra:S.st.astraFelled,strength_lost:Math.round(S.st.lost),wounds_archer:S.st.wounds.archer||0,wounds_side_arrow:S.st.wounds.side_arrow||0,wounds_spearman:S.st.wounds.spearman||0,wounds_elephant:S.st.wounds.elephant||0,_t:S.st.time,_f:S.st.frames});
const show2=c=>{const{_t,_f,...r}=c;return{...r,accuracy:pct(c.hits,c.shots),duration_sec:Math.round(_t),fps:_t?Math.round(_f/_t):0,picture_quality:Math.round(quality*100),ease,attempt:S.n}};
const since=a=>{const b=count(),d={};for(const k in b)d[k]=b[k]-(a?.[k]||0);d.score=b.score;return show2(d)};
const tally=()=>({...show2(count()),from_wave:S.from+1,longest_streak:S.best,rescued_by_krishna:!!S.saved,intro_skipped:S.st.skipped});
// The page asks this when the game is closed or the player looks away, so a visit that ends early still says where.
window.wisdomGame.status=()=>({stage:state==='play'?(S.intro>0?'intro':S.over?'end':'battle'):state==='menu'&&!$('howto').hidden?'help':state,battles:tries,hints_done:touch?Math.min(4,taught):undefined,...(state==='play'||state==='paused'?{wave:clamp(S.wave,0,4)+1,strength:Math.round(S.hp),score:S.score,battle_sec:Math.round(S.st.time)}:{}),...device()});
function nextWave(){if(S.wave>=S.from&&S.wave>=0)tell('wave',{wave:S.wave+1,strength:Math.round(S.hp),...since(S.mark)});S.mark=count();if(S.wave>=S.from&&S.wave>=0&&S.hp>70)ease=Math.max(0,ease-1);S.wave++;if(S.wave>=5){finish(true);return}const w=WAVES[S.wave];S.t=0;S.queue=w.l.map(q=>q.slice()).sort((a,b)=>a[1]-b[1]);$('wt').textContent=w.t;$('ws').textContent=w.s;$('bl').style.opacity=1;setTimeout(()=>{$('bl').style.opacity=S.wave===0?1:0},6500);setTimeout(()=>{if(S.wave===0)$('bl').style.opacity=0},14000);if(S.wave)sound.conch();else sound.boom();S.hp=Math.min(100,S.hp+(S.wave>S.from?press().rest:0));S.markHp=Math.round(S.hp);hud()}
function finish(win){S.over=true;const used=ease;ease=win?Math.max(0,ease-1):Math.min(3,ease+1);{const w=clamp(S.wave,0,4)+1,best=S.score>record.best_score;if(win)record.wins++;record.best_score=Math.max(record.best_score,S.score);record.best_wave=Math.max(record.best_wave,win?5:w);keep();tell('completed',{result:win?'won':'lost',wave:w,...(win?{}:{felled_by:S.st.by,strength_at_wave_start:S.markHp}),...tally(),ease:used,is_best:best,best_score:record.best_score,best_wave:record.best_wave,battles_played:record.runs,battles_won:record.wins})}sound.drive=0;setTimeout(()=>{if(state!=='play')return;state='end';awake(0);$('hud').classList.remove('on');$('et').textContent=win?'The sun is down':'You fell with your bow drawn';$('es').textContent=win?'The field goes quiet. You are still standing.':`You held until wave ${clamp(S.wave,0,4)+1}, ${WAVES[clamp(S.wave,0,4)].t.toLowerCase()}. Breathe, and stand again.`;$('again').textContent=win||!S.wave?'Stand again':'Stand again from here';$('stats').innerHTML=[['Score',S.score.toLocaleString()],['Felled',S.felled],['Astras called',S.casts],['Arrows cut from the air',S.cuts],['Arrows you slipped',S.evades],['Longest streak',S.best],['Your best score',record.best_score.toLocaleString()],['Arrows that found their mark',S.shots?Math.min(100,Math.round(S.hits/S.shots*100))+'%':'0%']].map(([a,b])=>`<span>${a}</span><b>${b}</b>`).join('');show('end')},win?1800:1300);if(win)sound.conch()}
function pause(){if(state!=='play')return;state='paused';awake(0);ptr.id=null;me.want=0;show('paused');sound.hush(true)}function resume(){state='play';awake(1);show('');sound.hush(false);last=performance.now()}
function toMenu(){state='menu';clearAstra();S=G0();foes=[];arrows=[];sound.drive=.3;$('hud').classList.remove('on');show('menu');sound.hush(false);sound.cutWar()}
$('play').onclick=()=>{wide();start(0)};$('again').onclick=()=>start(S.hp>0?0:clamp(S.wave,0,4));$('howb').onclick=()=>{show('howto');tell('help')};$('back').onclick=()=>show('menu');$('snd').onclick=()=>{sound.start();$('snd').textContent=sound.toggle()?'Sound on':'Sound off'};$('pause').onclick=()=>{pause();tell('paused',{via:'button',...window.wisdomGame.status()})};$('resume').onclick=resume;$('quit').onclick=$('home').onclick=toMenu;
// buttons answer the moment they are touched, not when the finger lifts
let tapped=0;const press1=(id,f)=>{const b=$(id);b.addEventListener('pointerdown',e=>{if(e.pointerType==='mouse')return;e.preventDefault();tapped=performance.now();f()});b.onclick=()=>{if(performance.now()-tapped>700)f()}};
for(const k in ASTRAS)press1('as-'+k,()=>cast(k));press1('stl',()=>dodgeIf(-1));press1('str',()=>dodgeIf(1));function dodgeIf(d){if(state==='play'&&!S.over&&!(S.intro>0))dodge(d)}
if(touch)document.body.classList.add('touch');
let wake;async function awake(on){try{if(on){if(!wake||wake.released)wake=await navigator.wakeLock?.request('screen')}else{await wake?.release();wake=null}}catch{}}
const wide=()=>{if(touch&&framed&&!document.fullscreenElement)document.documentElement.requestFullscreen?.({navigationUI:'hide'})?.catch?.(()=>{})};

document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
// ---------- rules ----------
// Once in a run, when the next wound would end it, Krishna presses the chariot into the earth and the arrow goes over.
// (Karna Parva: he does this against Karna's serpent arrow.)
function hurt(n,by){if(S.over)return;const h=S.st;h.wounds[by]=(h.wounds[by]||0)+1;h.by=by;h.lost+=Math.min(n,S.hp);if(S.hp-n<=0&&!S.saved){S.saved=1;S.hp=35;me.sink=1.5;slowT=1.5;S.streak=0;for(const a of arrows)if(a.foe&&!a.stuck){a.missed=1;a.v.y+=3.2}S.air=S.t+1.8;S.stab=S.t+1.5;S.clean=S.earned?NEED:0;sound.boom();say('Krishna presses the chariot down',2.6);for(let i=0;i<14;i++)puff(V(rnd(-1.8,1.8),.1,rnd(-3,1.2)),1,.7,.3);buzz(60);hud();return}
 S.hp=Math.max(0,S.hp-n);S.streak=0;S.clean=S.earned?NEED:0;shake=calm?0:1;$('hurt').style.opacity=.85;sound.hurt();buzz(45);hud();if(S.hp<=0)finish(false)}
function heal(n){S.hp=Math.min(100,S.hp+n)}
function slip(a,close){S.evades++;S.score+=60*mult();gain(.07);heal(2);if(!calm)slowT=Math.max(slowT,.28);say(close?'Through you like wind':'Slipped',.7);sound.slip();hud()}
function fell(f,a){f.slip=f.st==='along'?speed*.8:f.st==='run'?-3:0;f.st='dead';f.t=0;f.spin=rnd(-.5,.5);S.felled++;if(a?.astra){S.st.astraFelled++;S.score+=f.k==='e'?300:60;puff(V(f.x,hgt(f.x,f.z)+.2,f.z),5,.7,.4);hud();return}S.streak++;if(!S.astra)S.clean=Math.min(FULL,S.clean+1);S.best=Math.max(S.best,S.streak);const far=Math.round(Math.hypot(f.x,f.z));S.score+=((f.k==='e'?500:100)+far*2)*mult();S.stop=f.k==='e'?.10:a?.perfect?.06:.035;mark(1);buzz(14);puff(V(f.x,hgt(f.x,f.z)+.2,f.z),f.k==='e'?16:6,f.k==='e'?2:.7,.5);if(f.k==='e')say('The elephant falls',1.4);else if(S.streak>0&&S.streak%5===0)say(['Steady','The bow sings','Nothing else exists'][Math.min(2,S.streak/5-1)],1);hud()}
function tickFoes(dt){const q0=1+Math.max(0,S.wave)*.09;for(const f of foes){f.t+=dt;if(f.fade<1)f.fade=Math.min(1,f.fade+dt/.2);const px=f.x,pz=f.z;
 if(f.st==='dead'&&f.air){const w=f.air;w.vy-=11*dt;f.y=(f.y||0)+w.vy*dt;f.x+=w.x*dt;f.z+=dz+w.z*dt;f.rx=(f.rx||0)+w.r*dt;f.f=.35;if(f.y<=0&&w.vy<0){f.y=0;f.rx=0;f.f=1;f.air=null;puff(V(f.x,hgt(f.x,f.z)+.1,f.z),5,.7,.35);if(rnd()<.4)sound.hit(clamp(-f.z/50,0,1))}continue}
 if(f.st==='dead'){f.f=Math.min(1,f.f+dt/(f.k==='e'?1.4:.95));f.slip=(f.slip||0)*Math.exp(-dt*4);f.z+=dz-f.slip*dt;continue}
 if(f.push){f.z-=f.push*dt;f.push*=Math.exp(-dt*1.6);if(f.push<.3)f.push=0}
 if(f.bound>0){f.bound-=dt;f.z+=dz;f.x=px;f.vx=0;f.vz=dz/Math.max(dt,1e-4);if(f.st==='draw'){f.st='idle';f.t=0;f.cd=rnd(.4,1)}else f.t-=dt;continue}
 if(S.astra?.k==='t'&&f.k!=='e'&&f.z>-64){madden(f,dt);f.vx=(f.x-px)/Math.max(dt,1e-4);f.vz=(f.z-pz)/Math.max(dt,1e-4);continue}
 if(f.k==='e'){f.z+=dz+dt*(S.astra?.k==='t'?-.4:.8);if(rnd()<dt*4)puff(V(f.x+rnd(-1,1),.2,f.z+1),1,.8,.14);f.cd-=dt;if(f.cd<0&&mayShoot()&&f.z<-9){f.cd=rnd(2,3);incoming(V(f.x,hgt(f.x,f.z)+3.9,f.z+.3),0,'elephant')}}
 else if(f.k==='a'){const run=f.st==='run';f.z+=dz+(run?4.4*dt:0);const face=Math.atan2(-f.x,-f.z);f.ry=run?face*.5:lerp(f.ry,face,1-Math.exp(-dt*8));
  if(run){f.ph+=dt*2.5;if(f.t>f.hold){f.st='idle';f.t=0}}else if(f.st==='idle'){f.cd-=dt;if(f.cd<0&&f.z<-13&&mayShoot()){f.st='draw';f.t=0;f.shot=0;S.air=S.t}}
  else if(f.st==='draw'){if(!f.shot&&f.t*q0>1.33){f.shot=1;if(f.z<-7&&!S.over)incoming(V(f.x,hgt(f.x,f.z)+1.5,f.z+.5))}if(f.t*q0>1.9){f.st='idle';f.cd=rnd(.4,1.2)}else if(!f.shot&&rnd()<dt*9)spark.add(V(f.x,hgt(f.x,f.z)+1.55,f.z+.75),V(0,.1,0),.10+f.t*.05,0,.16,1.6,0xff8a30)}}
 else if(f.st==='run'){f.stun=Math.max(0,(f.stun||0)-dt);const go=f.stun>0?-speed*.35:press().run;f.z+=dz+go*dt;f.ph+=dt*2.6;const k=clamp((f.z+34)/(f.gz+34),0,1);f.x=lerp(f.ax,f.gx,k*k*(3-2*k));f.ry=Math.atan2((f.x-px)/Math.max(dt,1e-4),speed+go)*1.2;if(rnd()<dt*2)puff(V(f.x,hgt(f.x,f.z)+.1,f.z),1,.32,.14);if(f.z>=f.gz){f.st='along';f.t=0}}
 else if(f.st==='along'){f.z=damp(f.z,f.gz+Math.sin(f.t*1.3+f.ax)*.35,3,dt);f.x=damp(f.x,f.gx,3,dt);f.ph+=dt*2.7;const to=(f.x>0?-1:1)*(Math.PI-.75);f.ry=lerp(f.ry,to,1-Math.exp(-dt*5));if(f.t>1.35&&!S.over){f.t=0;const q=press();if(f.near&&S.t-(S.stab??-9)>q.stab){S.stab=S.t;hurt(q.cut,'spearman')}f.near=1}}
 f.vx=(f.x-px)/Math.max(dt,1e-4);f.vz=(f.z-pz)/Math.max(dt,1e-4)}
 foes=foes.filter(f=>f.z<9)}
function tickArrows(dt){const sun=chest();for(const a of arrows){a.life-=dt;if(a.stuck){if(!a.on&&a.p.y<FLOOR-.02)a.p.z+=dz;if(a.p.z>8)a.life=0;continue}a.q.copy(a.p);a.v.y-=G*dt;a.p.addScaledVector(a.v,dt);
 if(a.foe){const[b0,b1]=body(),r=segDist(a.q,a.p,b0,b1);const prev=a.near??99;a.near=Math.min(prev,r.d);if(a.missed){}else if(r.d<.27){if(me.safe>0){a.missed=1;slip(a,1)}else{a.dead=1;hurt(press().wound,a.by);sparks(a.p,5,0xff6030)}}
   else if(a.near<1.6&&r.d>a.near+.1&&!a.missed){a.missed=1;sound.pass(clamp((a.p.x-cam.position.x)*.8,-1,1));if(me.step>0&&a.near<1.1)slip(a)}
   if(a.missed&&a.p.y<FLOOR+.02&&Math.abs(a.p.x)<1&&Math.abs(a.p.z-.1)<1.15){a.p.y=FLOOR;a.stuck=1;a.life=7;sound.wood()}}
 else if(a.mad){const f=a.mad;if(f.st!=='dead'){const y=hgt(f.x,f.z),r=segDist(a.q,a.p,V(f.x,y+.3,f.z),V(f.x,y+(f.k==='e'?3:1.6),f.z));if(r.d<(f.k==='e'?1.3:.8)){a.dead=1;puff(a.p,2,.3,.35);sound.hit(.8);if((f.hp-=1)<=0)fell(f,{astra:1})}}}
 else if(a.rite){if(rnd()<.8)spark.add(a.p.clone(),V(rnd(-.4,.4),rnd(-.6,.1),rnd(-.4,.4)),rnd(.03,.08),0,rnd(.4,1),4,a.rite)}
 else{for(const b of arrows)if(b.foe&&!b.stuck&&!b.dead&&!b.missed){const w=V(0,0,0).copy(b.q);const r=segDist(a.q,a.p,w,b.p);if(r.d<.95){b.dead=1;a.dead=a.pierce-->0?0:1;S.cuts++;S.streak++;S.best=Math.max(S.best,S.streak);heal(2);S.stop=.05;mark(2);buzz(16);S.hits+=a.scored?0:1;a.scored=1;S.score+=150*mult();gain(.08);sparks(b.p,22);sound.clash();slowT=Math.max(slowT,calm?0:.22);say('Cut',.5);hud();break}}
  if(!a.dead)for(const f of foes)if(f.st!=='dead'&&!a.hit.has(f)){const y=hgt(f.x,f.z),e=f.k==='e',r=segDist(a.q,a.p,V(f.x,y+(e?1.1:.25),f.z),V(f.x,y+(e?3.0:1.6),f.z));if(r.d<f.r){a.hit.add(f);
    // a shield turns an arrow that was not drawn fully; the man staggers but keeps coming
    if(f.k==='s'&&a.pull<.85&&!a.perfect&&!(f.bound>0)){a.block=1;S.st.blocked++;a.v.set(a.v.x*.12+rnd(-3,3),rnd(3,6),-a.v.z*.12);a.hit.add(f);f.stun=.55;sound.wood();sparks(a.p,7);mark(0);if(!S.told){S.told=1;say('Draw fully',1.2)}break}
    S.hits+=a.scored?0:1;a.scored=1;const d=clamp(-f.z/50,0,1);sound.hit(d);f.hp-=e?(a.perfect?3:a.pull>.9?2:1)*(f.bound>0?2:1):1;puff(a.p,2,.3,.35);if(f.hp<=0)fell(f,a);else{S.score+=40;mark(0);hud()}
    if(a.pierce>0&&!e){a.pierce--;}else{a.stuck=1;a.on=f;a.off=a.q.clone().lerp(a.p,r.s).sub(V(f.x,0,f.z));a.life=e?20:6}break}}}
 if(!a.stuck&&!a.dead&&a.p.y<hgt(a.p.x,a.p.z)){const g=hgt(a.p.x,a.p.z);a.p.lerpVectors(a.q,a.p,clamp((a.q.y-g)/(a.q.y-a.p.y),0,1));a.stuck=1;a.life=a.rite?0:9;if(!a.foe&&!a.mad&&!a.rite){if(!a.scored){if(a.f?.st==='dead'||a.block)S.shots--;else if(S.streak){S.streak=0;hud()}}puff(a.p,2,.25,.35)}}}
 if(S.astra?.k==='v')for(const a of arrows)if(a.foe&&!a.stuck&&a.p.z>-art.R-2){a.missed=1;a.v.z-=dt*95;a.v.y+=dt*14;a.v.x+=dt*(a.p.x>0?26:-26)}
 arrows=arrows.filter(a=>!a.dead&&a.life>0);if(arrows.length>AMAX-4)arrows.splice(0,arrows.length-AMAX+4)}
// ---------- drawing the state ----------
const m2=new THREE.Matrix4(),sc=V(),eu=new THREE.Euler(),col=new THREE.Color(),els=[];for(let i=0;i<4;i++){const e=new THREE.Mesh(horses.elephant,elM);e.visible=false;scene.add(e);els.push(e)}
function drawFoes(){VK.a.I.count=VK.s.I.count=0;let s=0,ei=0;els.forEach(e=>e.visible=false);const shade=(x,y,z,w,l)=>{if(s<CAP*2+8)shE.setMatrixAt(s++,mat4(x,y+.035,z,SHYAW,[w,1,l]))};
 for(const f of foes){const y=hgt(f.x,f.z);
 if(f.k==='e'){const e=els[ei++%4],fall=f.f*f.f*(3-2*f.f);e.visible=true;e.position.set(f.x,y+Math.abs(Math.sin(time.value*3.1))*.05,f.z);e.rotation.set(Math.sin(time.value*3.1)*.014,-Math.atan2(f.x,-f.z)*.4,Math.sin(time.value*1.55)*.03+fall*1.42*(f.x>0?-1:1));shade(f.x,y,f.z,2.6,11);continue}
 const d=f.st==='dead',c=d?'fall':f.mad&&S.astra?.k==='t'?(f.k==='a'?'shoot':f.close?'thrust':'run'):f.k==='a'?(f.st==='run'?'run':'shoot'):f.st==='along'?'thrust':'run',p=d?f.f:f.mad&&S.astra?.k==='t'?(c==='shoot'?f.mt/1.9:f.ph):c==='shoot'?(f.st==='draw'?f.t*(1+Math.max(0,S.wave)*.09)/1.9:0):f.ph;putSoldier(f.k,f.x,y+(f.y||0),f.z,f.ry,c,c==='thrust'?f.t/1.35*3+.5:p,f,f.tint,0,f.rx||0);shade(f.x,y,f.z,1,lerp(6.5,1.2,f.f*f.f))}
 for(const m of mates){const k=time.value,x=m.x+Math.sin(k*.31+m.w)*.8,z=m.z+Math.sin(k*.23+m.w*2)*2.2,y=hgt(x,z);putSoldier(m.k,x,y,z,Math.PI+Math.cos(k*.31+m.w)*.08,'run',m.ph+gait*1.15,null,m.tint,1);shade(x,y,z,1,6)}
 for(const k in VK){const v=VK[k];v.I.instanceMatrix.needsUpdate=v.I.instanceColor.needsUpdate=v.fr.needsUpdate=true}shE.count=s;shE.instanceMatrix.needsUpdate=true}
function drawArrows(){const P=trailG.attributes.position,C=trailG.attributes.color;let n=0;for(const a of arrows){const d=a.v;qa.setFromUnitVectors(F0,sc.copy(d).normalize());let pp=a.p;if(a.on){pp=a.off.clone().add(V(a.on.x,0,a.on.z));if(a.on.f){const k=a.on.f*a.on.f;pp.y=lerp(pp.y,.3,k);pp.z-=k*.7}}m2.compose(pp,qa,one);aMesh.setMatrixAt(n,m2);
  const dir=sc.copy(d).normalize(),view=cam.position.clone().sub(a.p),side=dir.clone().cross(view).normalize(),dist=view.length(),w=a.stuck?0:(a.foe?.012+dist*.0011:.010+dist*.0007),L=a.foe?3.4:a.perfect?9:5,h=a.p,t=a.p.clone().addScaledVector(dir,-L);const c=a.foe?[3.2,.55,.10]:a.perfect?[1.9,1.25,.5]:[1.0,.72,.38],al=a.stuck?0:a.foe?.95:.6;
  P.setXYZ(n*4,h.x+side.x*w,h.y+side.y*w,h.z+side.z*w);P.setXYZ(n*4+1,h.x-side.x*w,h.y-side.y*w,h.z-side.z*w);P.setXYZ(n*4+2,t.x,t.y,t.z);P.setXYZ(n*4+3,t.x,t.y,t.z);C.setXYZW(n*4,...c,al);C.setXYZW(n*4+1,...c,al);C.setXYZW(n*4+2,...c,0);C.setXYZW(n*4+3,...c,0);n++}
 aMesh.count=n;aMesh.instanceMatrix.needsUpdate=true;trailG.setDrawRange(0,n*6);P.needsUpdate=C.needsUpdate=true}
const art=new AstraArt(scene,hi);
const nocked=new THREE.Mesh(AG,aMesh.material);nocked.castShadow=true;nocked.frustumCulled=false;scene.add(nocked);bow.kick=0;
const st={aim:V(0,.05,-1).normalize()};
function drawHero(dt,raw){
 const itro=S.intro>0?INTRO-S.intro:-1,blow=itro<0?0:swell(itro,3.0,7.4);krishnaBlows(itro<0?0:swell(itro,.0,3.6));const act=me.draw>.02||me.rel>0||ptr.id!==null;const dirW=aimPt.p.clone().sub(chest()).normalize();if(state==='play'){const v=shootVel(chest(),aimPt.p,FAST).normalize();dirW.copy(v)}
 const goal=state==='play'&&!(S.intro>0)?dirW:V(.12,.02,-1).normalize();st.aim.lerp(goal,1-Math.exp(-raw*(act?34:state==='play'?14:5))).normalize();
 me.x=damp(me.x,me.tx,21,dt);me.lean=damp(me.lean,0,5,dt);me.safe=(me.safe||0)-dt;me.step=(me.step||0)-dt;me.dT-=dt;me.duck=damp(me.duck,me.dT>0?1:0,14,dt);me.raise=damp(me.raise??0,state==='play'&&!(S.intro>0)&&!S.over?(act?1:.62):0,act?26:7,raw);
 const br=Math.sin(time.value*1.5)*.006,p=me.draw,r=me.raise,yaw=Math.atan2(-st.aim.x,-st.aim.z),pit=Math.asin(clamp(st.aim.y,-.9,.9));
 const fallen=S.over&&S.hp<=0?Math.min(1,(me.fall=(me.fall??0)+raw*1.1)):(me.fall=0);
 hero.position.set(me.x,FLOOR+.005+bounce-sunk,.12);hero.rotation.set(0,Math.PI+yaw*.55,0);hero.updateMatrixWorld(true);rig.reset();
 const b=rig.b;const drop=me.duck*.42+fallen*.62+.05*clamp(speed/6,0,1)+bounce*.45;const off=rig.toW(V(0,-drop,-me.duck*.06));b.root.position.add(b.root.parent.worldToLocal(b.root.getWorldPosition(V()).add(off)).sub(b.root.position));b.root.updateMatrixWorld(true);
 rig.turn('root',V(0,1,0),-1.0);rig.turn('spine05',V(1,0,0),me.duck*.28+fallen*.5);rig.turn('spine04',V(0,0,1),me.lean*.24+roll*2.2);rig.turn('spine05',V(1,0,0),.05*clamp(speed/6,0,1)-bounce*1.6);rig.turn('spine03',V(0,1,0),-.16*r);rig.turn('spine03',V(1,0,0),-pit*.7*r);rig.turn('spine02',V(1,0,0),br*2);
 rig.reach('l','L',.05,.085,.36,.35,.1,1);rig.reach('l','R',-.12,.085,-.32,-.8,.1,.9);rig.aim('footL',.02,-.42,1);rig.aim('footR',-.55,-.42,.8);
 rig.turn('neck01',V(0,1,0),.52);rig.turn('head',V(0,1,0),.60);rig.turn('head',V(1,0,0),-pit*.5+.05+fallen*.5);
 const sh=rig.pos('upperarm01L'),aimW=st.aim.clone(),upW=V(0,1,0),side=aimW.clone().cross(upW).normalize();// right
 const c=sh.clone().add(rig.pos('upperarm01R')).multiplyScalar(.5);const axis=c.clone().addScaledVector(upW,.075);
 const Lh=axis.clone().addScaledVector(aimW,.66).addScaledVector(side,.015);const rest=hero.localToWorld(V(.20,1.10-drop,.44));const Lt=rest.lerp(Lh,r*(1-fallen));
 rig.reachW('a','L',Lt,V(0,-1,0).addScaledVector(side,-.5));
 bow.kick=Math.max(0,bow.kick-raw*5);const vib=bow.kick*Math.sin(bow.kick*38)*.14;const pv=p*1.0;bow.set(clamp(pv+vib,-.1,1.05));
 const cant=lerp(-.95,-.20,r);const bz=aimW.clone().negate(),f=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(side.clone(),side.clone().cross(aimW),bz)).multiply(new THREE.Quaternion().setFromAxisAngle(V(0,0,1),cant));
 const palm=rig.pos('finger3-1L');rig.aimW('wristL',aimW.clone().lerp(V(0,-1,0),(1-r)*.4));bow.g.position.copy(rig.pos('finger3-1L')).lerp(rig.pos('finger2-2L'),.35).addScaledVector(aimW,.012);bow.g.quaternion.copy(f);bow.g.updateMatrixWorld(true);
 const nockW=bow.g.localToWorld(bow.nock.clone());let Rt;if(me.rel>0){const k=me.rel/RELOAD;Rt=axis.clone().addScaledVector(aimW,-.10-.16*Math.sin(k*3.1)).addScaledVector(side,.16).addScaledVector(upW,-.02)}else Rt=nockW.clone().addScaledVector(aimW,-.075);
 const restR=hero.localToWorld(V(-.20,1.08-drop,.26));if(me.rel<=0)Rt.lerp(restR,1-Math.min(1,r*1.15));if(me.nock<.9&&me.rel<=0&&r>.3){const q=hero.localToWorld(V(-.14,1.72-drop,-.12));Rt.lerp(q,Math.sin(Math.min(1,me.nock/.9)*Math.PI)*.8)}
 deva.visible=blow>.04;let mouth,mf;if(blow>0){mf=aimW.clone().setY(.12).normalize();mouth=rig.pos('head').addScaledVector(mf,.135).add(V(0,.02,0));Rt.lerp(mouth.clone().addScaledVector(mf,.035).add(V(0,-.06,0)),blow)}
 rig.reachW('a','R',Rt,side.clone().multiplyScalar(.5).add(V(0,-.02,0)).addScaledVector(aimW,-1));rig.aimW('wristR',aimW.clone().multiplyScalar(.95).addScaledVector(side,-.25));if(blow>0)rig.aimW('wristR',mf.clone().add(V(0,.5,0)));rig.curl('L',1.05);rig.curl('R',.95);if(blow>0)place(deva,rig,'R',mouth,mf,blow);
 const showN=me.rel<=0&&me.nock>.4&&r>.35&&!fallen;nocked.visible=showN;if(showN){qa.setFromUnitVectors(F0,aimW);nocked.position.copy(nockW).addScaledVector(aimW,.86);nocked.quaternion.copy(qa)}

}
// arc preview and draw ring
const PN=26,pvG=new THREE.BufferGeometry();pvG.setAttribute('position',new THREE.BufferAttribute(new Float32Array(PN*3),3));const pv=new THREE.InstancedMesh(new THREE.SphereGeometry(1,6,5),new THREE.MeshBasicMaterial({color:0xffe2ae,transparent:true,opacity:.85,fog:false,depthWrite:false}),PN);pv.frustumCulled=false;scene.add(pv);
const NS='http://www.w3.org/2000/svg',svg=$('warn'),mk=(t,a)=>{const e=document.createElementNS(NS,t);for(const k in a)e.setAttribute(k,a[k]);svg.append(e);return e};
const ring=mk('circle',{fill:'none',stroke:'#f6ecd9','stroke-width':2}),tick=mk('circle',{r:2.6,fill:'#f6ecd9'}),marks=[];for(let i=0;i<8;i++)marks.push(mk('path',{fill:'none',stroke:'#ff8a3a','stroke-width':5,'stroke-linecap':'round','stroke-linejoin':'round',opacity:0}));
const threat=[],hitL=[],hitAt={k:0,x:0,y:0,w:0};for(let i=0;i<6;i++)threat.push(mk('circle',{fill:'none',stroke:'#ff7a2a'}));for(let i=0;i<4;i++)hitL.push(mk('path',{fill:'none','stroke-width':3,'stroke-linecap':'round'}));
function mark(w){hitAt.k=1;hitAt.w=w;hitAt.x=+ring.getAttribute('cx')||innerWidth/2;hitAt.y=+ring.getAttribute('cy')||innerHeight/2}
function drawAim(){const drawing=state==='play'&&ptr.id!==null,p=me.draw;pv.count=0;if(drawing&&p>.1){const p0=bow.g.localToWorld(V(0,0,-.2)),v=shootVel(p0,aimPt.p,pace(p)),q=p0.clone(),T=.30;for(let i=0;i<PN;i++){const t=.035+T*i/PN;q.set(p0.x+v.x*t,p0.y+v.y*t-.5*G*t*t,p0.z+v.z*t);const d=q.distanceTo(cam.position);pv.setMatrixAt(i,mat4(q.x,q.y,q.z,0,.0016*d*(1-i/PN*.7)));}pv.count=PN;pv.instanceMatrix.needsUpdate=true}
 let x=drawing?ptr.ax:ptr.mx,y=drawing?ptr.ay:ptr.my;if(aimPt.f&&aimPt.f.st!=='dead'){const f=aimPt.f,q=scr(V(f.x,hgt(f.x,f.z)+aimPt.h,f.z));x=q[0];y=q[1]}else if(aimPt.a&&!aimPt.a.dead){const q=scr(aimPt.a.p);x=q[0];y=q[1]}const vis=state==='play'&&(drawing||!touch)&&!S.over&&!(S.intro>0);for(const e of[ring,tick]){e.setAttribute('cx',x);e.setAttribute('cy',y);e.style.display=vis?'':'none'}ring.setAttribute('r',drawing?lerp(touch?46:34,touch?17:11,p):15);const good=me.full>0&&me.full<PERFECT;ring.setAttribute('stroke',aimPt.k==='cut'?'#ff8a3a':good||aimPt.k==='foe'?'#f5c96a':'#f5e8cc');ring.setAttribute('stroke-width',good?4:2);ring.setAttribute('opacity',drawing||aimPt.k!=='sky'?1:.55);{const h=hitAt;h.k=Math.max(0,h.k-1/14);const c=h.k>0;for(let i=0;i<4;i++){const g=Math.PI/4+i*Math.PI/2,a=9+(1-h.k)*7,b=a+(h.w?11:7);hitL[i].style.display=c?'':'none';if(c){hitL[i].setAttribute('d',`M${h.x+Math.cos(g)*a},${h.y+Math.sin(g)*a}L${h.x+Math.cos(g)*b},${h.y+Math.sin(g)*b}`);hitL[i].setAttribute('stroke',h.w===2?'#ff8a3a':h.w?'#f5c96a':'#f5e8cc');hitL[i].setAttribute('opacity',h.k)}}}
 {let n=0,hot=0;if(state==='play')for(const a of arrows)if(a.foe&&!a.stuck&&!a.missed&&n<6){const t=a.p.distanceTo(chest())/a.v.length();if(t>1.25)continue;if(t<.6)hot=1;const[sx,sy,sz]=scr(a.p);if(sz>1)continue;const e=threat[n++];e.style.display='';e.setAttribute('cx',sx);e.setAttribute('cy',sy);e.setAttribute('r',12+t*34);e.setAttribute('opacity',.35+.6*(1-t/1.25));e.setAttribute('stroke-width',t<.45?4:2)}for(;n<6;n++)threat[n].style.display='none';if(touch){if(hot!==S.hot){S.hot=hot;$('steps').classList.toggle('hot',!!hot)}coach(hot)}}
 cv.style.cursor=vis?'none':'default';
 let k=0;const W=innerWidth,H=innerHeight;if(state==='play')for(const a of arrows)if(a.foe&&!a.stuck&&!a.missed&&k<8){const c=a.p.clone().applyMatrix4(cam.matrixWorldInverse),[sx,sy]=scr(a.p),off=c.z>0||sx<0||sx>W||sy<0||sy>H;if(!off)continue;const ang=c.z>0?Math.atan2(-Math.max(-.25,c.y*.05-.3),c.x):Math.atan2(sy-H/2,sx-W/2);const dx=c.z>0?Math.sign(c.x):Math.cos(ang),beh=c.z>0?clamp(c.z/Math.max(1,Math.abs(c.x)),0,2):0;const ex=dx>0?W-34:34,ey=H*(.46+.16*beh),t=a.p.distanceTo(chest())/a.v.length(),near=clamp(1.3-t,0,1),s=13+near*15,m=marks[k++],d=dx>0?-1:1;m.setAttribute('d',`M${ex-d*s*.0},${ey-s}L${ex+d*s*.8},${ey}L${ex},${ey+s}`);m.setAttribute('opacity',.45+.55*near)}
 for(;k<8;k++)marks[k].setAttribute('opacity',0)}
// ---------- loop ----------
let last=performance.now(),fps=60,slowN=0,tried=0,same=0,capped=0,slowFps=0,meter=false,meterN=0;const cp=V(),ct=V();
function frame(now,fixed){const raw=fixed??clamp((now-last)/1000,0,.05);last=Math.max(last,now);clock+=raw;if(!fixed&&raw>0){fps=lerp(fps,1/raw,.04);if(state!=='paused'&&fps<50&&++slowN>45&&(quality>(touch?.6:.5)||light?.enabled)){if(light?.enabled&&quality<.75)light.enabled=false;else if(!capped){if(tried&&Math.abs(slowFps-fps)<3&&++same>1&&fps<33){capped=1;quality=1}else{tried=1;slowFps=fps;quality=Math.max(touch?.6:.5,quality*.84)}}slowN=0;fps=56;resize()}}
 const live=state==='play';slowT=Math.max(0,slowT-raw);slow=damp(slow,slowT>0?.32:1,14,raw);S.stop=Math.max(0,(S.stop||0)-raw);const dt=state==='paused'?0:raw*(S.stop>0&&!calm?.06:slow);time.value+=dt;
 {const el=foes.some(f=>f.k==='e'&&f.st!=='dead'&&f.z<4);let goal=state==='menu'||state==='load'||S.intro>1.6?3.4:state==='end'?2.4:S.over?1.2:el?3.0:me.draw>.05?4.6:6.6;if(S.astra?.k==='n')goal=1.1;speed=damp(speed,goal,goal<speed?1.6:1.1,dt);dz=speed*dt;trip.value+=dz;const k=clamp(speed/5.6,.35,1.12);gait+=dz/lerp(1.9,2.9,k);const D=trip.value;bounce=damp(bounce,(Math.sin(D*1.9)*.010+Math.sin(D*4.3+1)*.006+Math.sin(gait*6.283)*.008)*k*(calm?.3:1),20,raw);me.sink=Math.max(0,(me.sink||0)-raw);sunk=damp(sunk,me.sink>.35?.42:0,me.sink>.35?16:4,raw);sound.drive=state==='play'&&!(S.intro>1.6)&&!S.over?.4+Math.max(0,S.wave)*.12+flow()*.3:state==='menu'?.3:0;roll=damp(roll,(Math.sin(D*.83)*.006+Math.sin(D*2.7)*.004)*k*(calm?.3:1),12,raw);chariot.group.position.y=bounce-sunk;chariot.group.rotation.z=roll;chariot.wheels.forEach(w=>w.rotation.x-=dz/.865);kr.position.y=.36+bounce-sunk;kr.rotation.z=-roll;horses.hs.forEach(h=>h.tick(gait,k,time.value));
  world.tick();for(const l of litter){const L=84,z=6-((6-(l[2]+D))%L+L)%L;l[0].position.set(l[1],hgt(l[1],z)+l[3],z);l[0].visible=z>-70}far.forEach(e=>e.position.y=hgt(e.position.x,e.position.z));
  const n=Math.floor(gait*4);if(n!==hoofN){hoofN=n;if(live)sound.hoof(k*(.6+rnd()*.5),rnd(-.3,.3));const hx=[-1.5,-.56,.56,1.5][n&3];if(dt>0)dust.add(V(hx+rnd(-.1,.1),.08,-rnd(2.9,4.5)),V(rnd(-.5,.5),rnd(.25,.6),-speed*.35),rnd(.16,.3),rnd(.7,1.2),rnd(.7,1.2),.13*k);if(n%2&&dt>0)dust.add(V((n&2?1:-1)*1.2,.1,.7),V((n&2?.5:-.5),.4,-speed*.3),.25,1,.9,.14*k)}sound.roll(live?speed:0)}
 if(live&&!(S.intro>0)&&!S.over){S.st.time+=raw;S.st.frames++}
 if(live){if(ptr.id!==null){ptr.held+=raw;me.want=clamp(ptr.held/.3,0,1);stick();slideAim();
   if(ptr.lock&&!lead(ptr.lock,FAST))ptr.lock=null;if(ptr.lock){const q=lead(ptr.lock,pace(Math.max(.3,me.draw)));if(q)ptr.lock.p=q;aimPt=ptr.lock}else{const t=targetAt(ptr.ax,ptr.ay);if(t.k!=='sky')ptr.lock=t;aimPt=t}}
  else{me.want=me.go?1:0;if(me.go){if(me.go.t.f||me.go.t.a)aimPt=me.go.t}else if(!touch)aimPt=targetAt(ptr.mx||innerWidth*.6,ptr.my||innerHeight*.45);else if(me.rel<=0)aimPt={p:V(me.x+1.5,2.4,-40),k:'sky'}}
  const quick=1+flow()*.35+(S.astra?.k==='n'?.4:0);me.rel=Math.max(0,me.rel-raw);if(me.rel<=0)me.nock=Math.min(1,me.nock+raw*5.2*quick);const w=me.nock>.5?me.want:0;me.draw=me.draw<w?Math.min(w,me.draw+raw*4.2*quick):Math.max(w,me.draw-raw*5);fire();me.full=me.draw>.985?me.full+raw:0;
  if(S.intro>0)tickIntro(raw);else if(S.rest>0){S.rest-=dt;if(S.rest<=0)nextWave()}else if(!S.over){S.t+=dt*(S.astra?.k==='n'?.35:1);while(S.queue.length&&S.queue[0][1]<S.t){if(S.queue[0][0]==='x'&&!mayShoot()){S.queue[0][1]=S.t+.3;S.queue.sort((a,b)=>a[1]-b[1]);break}spawn(S.queue.shift()[0])}for(const l of S.later)if((l.t-=raw)<=0){l.f();l.done=1}S.later=S.later.filter(l=>!l.done);if(!S.queue.length&&!foes.some(f=>f.st!=='dead')&&!arrows.some(a=>a.foe&&!a.stuck)){S.rest=S.wave===4?.4:2.6;if(S.wave<4)say(WAVES[S.wave].e,2)}}
  tickFoes(dt);tickArrows(dt);tickAstra(dt,raw)}else{me.want=0;me.draw=damp(me.draw,0,6,raw);if(state!=='paused')tickFoes(dt)}
 dustClock-=dt;if(dustClock<0){dustClock=hi?.16:.4;const z=-rnd(8,46);dust.add(V(rnd(-1,1)*(6-z*.7),rnd(.2,1.2),z),V(rnd(.5,1.6),rnd(.02,.2),rnd(-.1,.3)),rnd(1.6,4),rnd(.3,.8),rnd(4,8),.09);if(rnd()<.5)spark.add(V(rnd(-5,6),rnd(.8,4),-rnd(2,14)),V(rnd(.2,.8),rnd(-.05,.2),rnd(-.2,.2)),rnd(.008,.016),0,rnd(3,6),1.6,0xffb870)}
 dust.tick(dt,0,dz);spark.tick(dt,2.5,dz);
 kr.rotation.y=Math.PI+Math.sin(time.value*.4)*.06;far.forEach((e,i)=>{e.rotation.z=Math.sin(time.value*.7+i*2)*.02});
 // camera holds still over the shoulder; the menu sees him from the side
 menuT=damp(menuT,state==='menu'||state==='load'?1:0,2.6,raw);introT=damp(introT,S.intro>3?1:0,S.intro>3?3:2.1,raw);const e=menuT*menuT*(3-2*menuT);const mp=portrait?V(2.5,2.5,4.6):V(2.55,2.35,3.05),mt=portrait?V(-.75,.55,-4):V(-3.3,2.45,-4);cp.copy(CAM.p).lerp(mp,e);ct.copy(CAM.t).lerp(mt.sub(mp).normalize().multiplyScalar(20).add(mp),e);
 if(introT>.001){const q=introT*introT*(3-2*introT),it=INTRO-S.intro,s=clamp(it/8,0,1),ip=portrait?V(2.5,2.75,1.9-.3*s):V(1.85-.12*s,2.62,.74-.1*s),io=portrait?V(-.6,2.45,-2.2):V(-.74,2.42,-1.5);cp.lerp(ip,q);ct.lerp(io.sub(ip).normalize().multiplyScalar(20).add(ip),q)}
 shake=Math.max(0,shake-raw*2.6);const k=shake*shake*.05,bx=calm?0:Math.sin(time.value*.7)*.006;cam.position.set(cp.x+bx+rnd(-k,k),cp.y+bounce*.55-sunk*.55+rnd(-k,k),cp.z);me.recoil=damp(me.recoil||0,0,13,raw);cam.lookAt(ct);if(!calm)cam.rotateX(me.recoil*.007);cam.updateMatrixWorld();
 drawHero(dt,raw);drawFoes();drawAstra(dt);drawArrows();drawAim();
 $('hurt').style.opacity=Math.max(0,($('hurt').style.opacity||0)-raw*1.6);sayT-=raw;$('msg').style.opacity=clamp(sayT*3,0,1);
 const sp=SUN.clone().multiplyScalar(500).add(cam.position).project(cam);grade.uniforms.sun.value.set(sp.x*.5+.5,sp.y*.5+.5);grade.uniforms.slow.value=clamp((1-slow)*1.2,0,1);
 comp.render(raw);if(meter&&!(++meterN%20))$('fps').textContent=`${Math.round(fps)} fps, ${R.domElement.width}x${R.domElement.height}`}
{const s=state;state='play';S.intro=0;me.draw=1;me.raise=1;aimPt={p:V(.4,1.9,-40),k:'sky'};for(let i=0;i<12;i++)drawHero(.05,.05);scene.add(art.bake(hero,bow.g,V(me.x,FLOOR,.12)));me.draw=0;me.raise=0;state=s}
// Everything is prepared while the bar is still on screen: shaders side by side where the browser can, then one hidden frame with
// the astras in it, so neither the first look nor the first cast makes the phone catch its breath.
{$('lb').style.width='94%';const rt=comp.renderTarget1;R.setRenderTarget(rt);const ready=R.compileAsync(scene,cam);R.setRenderTarget(null);await Promise.race([ready.catch(()=>{}),new Promise(r=>setTimeout(r,25000))]);
 art.ghosts.count=art.snake.count=1;art.wind.visible=true;for(const m of[art.ghosts,art.snake])m.setMatrixAt(0,mat4(0,-50,-20));R.setRenderTarget(rt);R.render(scene,cam);R.setRenderTarget(null);art.ghosts.count=art.snake.count=0;art.wind.visible=false}
frame(performance.now(),.016);$('load').hidden=true;$('load').style.display='none';state='menu';show('menu');sound.drive=.3;$('leave').hidden=!framed;$('leave').onclick=()=>tell('close');window.wisdomGame.ready=1;tell('loaded',{load_ms:Math.round(performance.now()-t00),battles_played:record.runs});
let auto=true;function loop(n){if(auto)frame(n);requestAnimationFrame(loop)}requestAnimationFrame(loop);
window.__k={cast,art,light,comp,get S(){return S},get foes(){return foes},get arrows(){return arrows},me,ptr,cam,R,scr,hgt,spawn,targetAt,manual(){auto=false},step(n=1,dt=1/60){for(let i=0;i<n;i++)frame(performance.now(),dt)},sim(n){const r=comp.render;comp.render=()=>{};for(let i=0;i<n;i++)frame(performance.now(),1/60);comp.render=r},get state(){return state},start,dodge,duck,chest,THREE,rig,get fps(){return fps},get speed(){return speed},trip,horses};
