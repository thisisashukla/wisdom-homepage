// Sky, light, haze, ground, grass, far armies. Forward is -Z. The sun sits low, straight ahead.
import * as THREE from 'three';
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js';
export const SUN=new THREE.Vector3(.30,.135,-1).normalize(),MOON=new THREE.Vector3(-.34,.20,1).normalize();
const s3=v=>`vec3(${v.x.toFixed(5)},${v.y.toFixed(5)},${v.z.toFixed(5)})`;
// Haze that glows toward the sun and thickens near the ground. Every fogged material gets it.
const HAZE=`vec3 hazeCol(vec3 d){float s=max(dot(d,${s3(SUN)}),0.);return mix(vec3(.150,.125,.165),vec3(.66,.31,.13),pow(s,3.))+vec3(1.1,.60,.24)*pow(s,34.)*.5;}`;
export const HAZE_GLSL=HAZE;
THREE.ShaderChunk.fog_pars_vertex='#ifdef USE_FOG\nvarying vec3 vHaze;\n#endif';
THREE.ShaderChunk.fog_vertex='#ifdef USE_FOG\nvHaze=(vec4(mvPosition.xyz,0.)*viewMatrix).xyz;\n#endif';
THREE.ShaderChunk.fog_pars_fragment=`#ifdef USE_FOG\nuniform vec3 fogColor;uniform float fogDensity;varying vec3 vHaze;\n${HAZE}\n#endif`;
THREE.ShaderChunk.fog_fragment=`#ifdef USE_FOG\nfloat hd=length(vHaze);vec3 hv=vHaze/max(hd,.001);float hy=cameraPosition.y+vHaze.y;float hf=1.-exp(-hd*fogDensity*(.45+.75*exp(-max(hy,0.)*.16)));gl_FragColor.rgb=mix(gl_FragColor.rgb,hazeCol(hv),hf);\n#endif`;
export const rnd=(()=>{let s=7;return(a=0,b=1)=>{s=(s*16807)%2147483647;return a+(b-a)*s/2147483647}})();
const M=new THREE.Matrix4(),Q=new THREE.Quaternion(),P=new THREE.Vector3(),S=new THREE.Vector3(),E=new THREE.Euler();
export const mat4=(x,y,z,ry=0,s=1,rx=0,rz=0)=>M.compose(P.set(x,y,z),Q.setFromEuler(E.set(rx,ry,rz,'YXZ')),typeof s==='number'?S.set(s,s,s):S.set(...s));
export const time={value:0};
// The chariot stays at the origin and the field runs past it. trip.value is metres driven; -Z is ahead.
export const trip={value:0},gust={value:0};
// Where the day's water still lies. The ground and the reflections read the same map.
const N2='float h2(vec2 p){return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5);}float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}';
export const WET=N2+'float wet(vec2 p){return smoothstep(.655,.70,n2(p*vec2(.17,.11)+4.)*.62+n2(p*.62)*.26+n2(p*2.3)*.12);}';
// A warm edge on everything that stands between the eye and the low sun.
THREE.ShaderChunk.lights_fragment_end+='\n#if defined(USE_FOG)&&!defined(NORIM)&&NUM_DIR_LIGHTS>0\n{float rv=1.-saturate(dot(geometryNormal,geometryViewDir));float rs=saturate(dot(-geometryViewDir,directionalLights[0].direction));reflectedLight.directSpecular+=vec3(1.,.50,.20)*pow(rv,3.5)*rs*rs*1.1*(.35+diffuseColor.rgb);}\n#endif\n';
export const HG='uniform float D;float H(float x,float z){z-=D;float k=clamp((abs(x)-2.6)/11.,0.,1.);return k*(.22*sin(x*.13+1.)*cos(z*.11)+.10*sin(x*.37+z*.29)+.5*sin(x*.021+2.)*sin(z*.027));}\n';
export const hgt=(x,z)=>{z-=trip.value;const k=Math.min(1,Math.max(0,(Math.abs(x)-2.6)/11));return k*(.22*Math.sin(x*.13+1)*Math.cos(z*.11)+.10*Math.sin(x*.37+z*.29)+.5*Math.sin(x*.021+2)*Math.sin(z*.027))};
// Instanced things that lie on the ground: they ride past and come round again ahead, growing out of the haze.
export function onField(m,L,front,extra=''){const o=m.onBeforeCompile;m.onBeforeCompile=(s,g)=>{o&&o.call(m,s,g);s.uniforms.D=trip;s.uniforms.T=s.uniforms.T||time;s.vertexShader=(s.vertexShader.includes('uniform float T;')?'':'uniform float T;\n')+HG+s.vertexShader.replace('#include <project_vertex>',`vec4 wp=instanceMatrix*vec4(transformed,1.);vec4 w0=instanceMatrix*vec4(0.,0.,0.,1.);float zz=${L?`${front.toFixed(1)}-mod(${front.toFixed(1)}-(w0.z+D),${L.toFixed(1)})`:'w0.z'};${L?`wp.xyz=mix(w0.xyz,wp.xyz,smoothstep(${(front-L).toFixed(1)},${(front-L+12).toFixed(1)},zz)${front>20?`*smoothstep(${front.toFixed(1)},${(front-10).toFixed(1)},zz)`:''});`:''}wp.z+=zz-w0.z;wp.y+=H(w0.x,zz);${extra}vec4 mvPosition=viewMatrix*modelMatrix*wp;gl_Position=projectionMatrix*mvPosition;`)};m.customProgramCacheKey=()=>'f'+L+front+extra+m.uuid;return m}
export async function buildWorld(scene,renderer,hi,load){
  const tl=new THREE.TextureLoader(),tex=(u,c,r)=>load(tl.loadAsync(u).then(t=>{t.wrapS=t.wrapT=THREE.RepeatWrapping;if(r)t.repeat.set(r,r);if(c)t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=hi?8:4;return t}));
  const [sky,gd,gn,env]=await Promise.all([tex('./assets/sky.webp',1),tex(`./assets/ground${hi?'':'_1k'}.webp`,1),tex(`./assets/ground_n${hi?'':'_1k'}.webp`,0),load(new HDRLoader().loadAsync('./assets/env.hdr'))]);
  sky.wrapS=sky.wrapT=THREE.ClampToEdgeWrapping;
  env.mapping=THREE.EquirectangularReflectionMapping;const pm=new THREE.PMREMGenerator(renderer);scene.environment=pm.fromEquirectangular(env).texture;env.dispose();pm.dispose();
  // the scan's sun is at u=.646; turn it to face -Z
  scene.environmentRotation.set(0,Math.PI*2*(.646-.25)+Math.atan2(SUN.x,-SUN.z),0);scene.environmentIntensity=.62;
  scene.fog=new THREE.FogExp2(0x806050,.0062);
  const az=Math.atan2(SUN.x,-SUN.z);
  const dome=new THREE.Mesh(new THREE.SphereGeometry(900,48,32),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{t:{value:sky}},vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.99999;}',
   fragmentShader:`uniform sampler2D t;varying vec3 d;${HAZE}float h1(vec2 p){return fract(sin(dot(p,vec2(12.99,78.23)))*43758.5);}float n1(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
   void main(){vec3 v=normalize(d);float a=atan(v.x,-v.z)-${az.toFixed(4)};a=atan(sin(a),cos(a));float e=asin(clamp(v.y,-1.,1.));vec3 c=texture2D(t,vec2(clamp(a/3.14159+.5,.002,.998),clamp(e/1.178,.004,.998))).rgb;c*=.98;
   {float bk=smoothstep(.95,1.52,abs(a)),ee=max(e,0.);vec2 q=vec2(v.x,v.z)/(.25+ee*2.2);float n=n1(q*1.3)*.55+n1(q*3.1+7.)*.3+n1(q*7.3)*.15;vec3 g=mix(vec3(.30,.20,.25),vec3(.05,.06,.135),smoothstep(0.,.75,ee));g=mix(g,g*1.5+vec3(.09,.045,.05)*(1.-ee),smoothstep(.48,.78,n)*(1.-smoothstep(.5,1.1,ee)));
    vec3 M=${s3(MOON)};float md=dot(v,M);g+=vec3(.92,.86,.78)*(smoothstep(.99972,.99984,md)*(.62-.22*n1(v.xy*420.))+pow(max(md,0.),2600.)*.10+pow(max(md,0.),60.)*.03);
    vec2 sp=vec2(a*240.,e*240.),si=floor(sp);float st=h1(si);g+=vec3(.8,.85,1.)*step(.992,st)*smoothstep(.22,.0,length(fract(sp)-.5))*smoothstep(.14,.6,ee)*(1.-smoothstep(.45,.8,n))*.22;c=mix(c,g,bk);}float s=max(dot(v,${s3(SUN)}),0.);c+=vec3(1.,.55,.22)*pow(s,46.)*.42+vec3(1.,.72,.42)*pow(s,600.)*1.3+vec3(1.,.86,.62)*smoothstep(.99972,.99984,s)*14.;c=mix(c,hazeCol(v),exp(-max(e,0.)*13.)*.66);gl_FragColor=vec4(c,1.);}`}));
  dome.frustumCulled=false;scene.add(dome);
  const sun=new THREE.DirectionalLight(0xffa35c,5.2);sun.castShadow=true;sun.shadow.mapSize.set(hi?2048:1024,hi?2048:1024);const sc=sun.shadow.camera;sc.left=-7;sc.right=7;sc.top=7;sc.bottom=-7;sc.near=1;sc.far=60;sun.position.copy(SUN).multiplyScalar(28);sun.position.y+=1.5;sun.target.position.set(0,1.5,-1);sun.shadow.bias=-.0006;sun.shadow.normalBias=.05;sun.shadow.radius=4;scene.add(sun,sun.target);
  const fill=new THREE.DirectionalLight(0xd8c4bc,.75);fill.position.set(3,5,7);scene.add(fill);
  // ground
  const cells=hi?168:120,cell=420/cells,gg=new THREE.PlaneGeometry(420,420,cells,cells).rotateX(-Math.PI/2);
  const gm=new THREE.MeshStandardMaterial({map:gd,normalMap:gn,roughness:.86,normalScale:new THREE.Vector2(1.5,1.5),color:0xb79a80,envMapIntensity:.8});
  gd.repeat.set(95,95);gn.repeat.set(95,95);
  gm.onBeforeCompile=s=>{s.uniforms.D=trip;s.vertexShader=HG+s.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vW;').replace('#include <uv_vertex>','#include <uv_vertex>\nfloat gz=position.z+modelMatrix[3].z;vW=vec2(position.x,gz-D);vMapUv=vec2(vW.x,-vW.y)*.2262;vNormalMapUv=vMapUv;').replace('#include <beginnormal_vertex>','vec3 objectNormal=normalize(vec3(H(position.x-.6,gz)-H(position.x+.6,gz),1.2,H(position.x,gz-.6)-H(position.x,gz+.6)));\n#ifdef USE_TANGENT\nvec3 objectTangent=vec3(tangent.xyz);\n#endif').replace('#include <begin_vertex>','vec3 transformed=vec3(position.x,H(position.x,gz),position.z);');
   s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>\nvarying vec2 vW;${WET}`)
    .replace('#include <map_fragment>',`vec4 ga=texture2D(map,vMapUv),gb=texture2D(map,vMapUv.yx*.31+.37);float nn=n2(vW*.12)*.6+n2(vW*.45)*.4;diffuseColor*=mix(ga,gb,smoothstep(.35,.65,nn));diffuseColor.rgb*=.62+.7*n2(vW*.07+9.);
     float rut=0.;for(int i=0;i<3;i++){float fx=vW.x-(float(i)-1.)*.9-sin(vW.y*.045+float(i)*2.)*.55;rut+=smoothstep(.16,.05,abs(abs(fx)-.98));}diffuseColor.rgb*=1.-.34*min(rut,1.);float wt=wet(vW),damp0=smoothstep(.0,.6,wt);diffuseColor.rgb*=mix(vec3(1.),vec3(.24,.21,.21),damp0);`)
    .replace('#include <roughnessmap_fragment>','float roughnessFactor=mix(roughness-.22*smoothstep(.45,.75,n2(vW*.3+3.)),.22,wt);').replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=normalize(mix(normal,nonPerturbedNormal,wt*.97));').replace('#include <lights_fragment_end>','#include <lights_fragment_end>\nreflectedLight.indirectSpecular*=1.-.55*wt;reflectedLight.directSpecular*=1.-.5*wt;')};gm.defines={...gm.defines,NORIM:1};
  const ground=new THREE.Mesh(gg,gm);ground.receiveShadow=true;ground.frustumCulled=false;scene.add(ground);
  // distant hills as haze layers
  for(let k=0;k<3;k++){const n=300,R=230+k*110,v=[],ix=[];for(let i=0;i<=n;i++){const a=-Math.PI+2*Math.PI*i/n,x=Math.sin(a)*R,z=-Math.cos(a)*R;const h=(5+k*9)*(.5+.5*Math.sin(a*5+k*2))+(3+k*3)*Math.sin(a*17+k)+1.6*Math.sin(a*51+k*3)+4;v.push(x,-3,z,x,Math.max(1,h),z);if(i<n){const j=i*2;ix.push(j,j+2,j+1,j+1,j+2,j+3)}}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setIndex(ix);
   scene.add(new THREE.Mesh(g,new THREE.ShaderMaterial({side:2,fog:false,uniforms:{k:{value:.80+k*.07}},vertexShader:'varying vec3 w;void main(){w=position-cameraPosition;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',fragmentShader:`uniform float k;varying vec3 w;${HAZE}void main(){vec3 d=normalize(w);gl_FragColor=vec4(mix(vec3(.10,.07,.09),hazeCol(d),k),1.);}`})))}
  // dry grass, lit from behind
  const blades=[],bn=[],buv=[];for(let i=0;i<11;i++){const a=rnd(0,6.28),r=rnd(0,.13),h=rnd(.16,.52),w=rnd(.004,.009),lx=Math.cos(a)*h*rnd(.15,.6),lz=Math.sin(a)*h*rnd(.15,.6),x=Math.cos(a)*r,z=Math.sin(a)*r,sx=-Math.sin(a+.8)*w,sz=Math.cos(a+.8)*w;
   const m=[x+lx*.35,h*.6,z+lz*.35],t=[x+lx,h,z+lz];blades.push(x-sx,0,z-sz,x+sx,0,z+sz,m[0]+sx*.8,m[1],m[2]+sz*.8, x-sx,0,z-sz,m[0]+sx*.8,m[1],m[2]+sz*.8,m[0]-sx*.8,m[1],m[2]-sz*.8, m[0]-sx*.8,m[1],m[2]-sz*.8,m[0]+sx*.8,m[1],m[2]+sz*.8,...t);for(let q=0;q<9;q++)bn.push(0,1,0)}
  const bg=new THREE.BufferGeometry();bg.setAttribute('position',new THREE.Float32BufferAttribute(blades,3));bg.setAttribute('normal',new THREE.Float32BufferAttribute(bn,3));
  const bm=new THREE.MeshStandardMaterial({color:0x9a7442,roughness:.9,side:2});
  bm.onBeforeCompile=s=>{s.uniforms.T=time;s.uniforms.gust=gust;s.vertexShader='uniform float T;uniform float gust;varying float vH;\n'+s.vertexShader.replace('#include <begin_vertex>','vec3 transformed=position;vH=position.y;vec4 ip=instanceMatrix*vec4(0.,0.,0.,1.);float w=sin(T*1.7+ip.x*.5+ip.z*.35)+.5*sin(T*4.1+ip.x*1.7);transformed.x+=w*position.y*position.y*.28*(1.+gust*3.);transformed.z-=gust*position.y*position.y*1.5;transformed.y*=1.-.35*gust;');
   s.fragmentShader='varying float vH;\n'+s.fragmentShader.replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=vec3(.95,.46,.13)*vH*vH*1.9;diffuseColor.rgb*=.35+1.4*vH;')};
  onField(bm,112,50);const N=hi?9600:3300,gr=new THREE.InstancedMesh(bg,bm,N);let n=0;for(let i=0;n<N&&i<N*9;i++){const z=50-rnd()*112,x=rnd(-1,1)*(3+Math.pow(rnd(),.8)*40),cl=Math.sin(x*.55+1.3)*Math.sin(z*.3927)+.4*Math.sin(x*1.9+z*1.3);if(Math.abs(x)<2.7||cl<rnd(-.35,.75))continue;gr.setMatrixAt(n++,mat4(x,-.01,z,rnd(0,6.3),rnd(.6,1.5)))}gr.count=n;gr.frustumCulled=false;scene.add(gr);
  // The wider battle: volleys rising and falling between the far hosts, all the time, on every side. Each streak is one arrow.
  {const n=hi?170:70,g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([0,-1,0,0,1,0,1,-1,0,1,1,0],3));g.setIndex([0,2,1,1,2,3]);const A=new Float32Array(n*4),B=new Float32Array(n*4);
   for(let i=0;i<n;i++){const b=rnd(-3.14,3.14),r=rnd(78,150),b2=b+rnd(-.5,.5),r2=r-rnd(22,60)*(rnd()<.5?1:-.6);A.set([Math.sin(b)*r,-Math.cos(b)*r,Math.sin(b2)*r2,-Math.cos(b2)*r2],i*4);B.set([rnd(),rnd(2.6,4.4),rnd(12,27),rnd(.8,1.2)],i*4)}
   g.setAttribute('ia',new THREE.InstancedBufferAttribute(A,4));g.setAttribute('ib',new THREE.InstancedBufferAttribute(B,4));g.instanceCount=n;
   const m=new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:2,uniforms:{T:time},vertexShader:`attribute vec4 ia,ib;uniform float T;varying float a;varying vec3 d;
    vec3 P(float t){return vec3(mix(ia.x,ia.z,t),1.5+ib.z*4.*t*(1.-t),mix(ia.y,ia.w,t));}
    void main(){float t=fract(T/ib.y+ib.x);vec3 p=P(t),q=P(t+.012),dir=normalize(q-p),v=normalize(p-cameraPosition),s=normalize(cross(dir,v));float L=2.1*ib.w,W=.035+length(p-cameraPosition)*.0011;vec3 w=p-dir*L*position.x+s*W*position.y*(1.-.7*position.x);a=smoothstep(0.,.06,t)*smoothstep(1.,.93,t)*(1.-.5*position.x);d=w-cameraPosition;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`,
    fragmentShader:`varying float a;varying vec3 d;${HAZE}void main(){gl_FragColor=vec4(mix(vec3(.07,.04,.035),hazeCol(normalize(d)),.30),a*.8);}`}));m.frustumCulled=false;m.renderOrder=2;scene.add(m)}
  // Carrion birds wheel over the dusk side of the field, as they do in the omens before the war.
  {const n=hi?16:8,g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([-1,0,0, 0,0,.34, 0,0,-.22, 1,0,0],3));g.setIndex([0,1,2,1,3,2]);const A=new Float32Array(n*4);for(let i=0;i<n;i++)A.set([rnd(40,110),rnd(32,70),rnd(0,6.28),rnd(.7,1.3)],i*4);g.setAttribute('ia',new THREE.InstancedBufferAttribute(A,4));g.instanceCount=n;
   const m=new THREE.Mesh(g,new THREE.ShaderMaterial({side:2,uniforms:{T:time},vertexShader:`attribute vec4 ia;uniform float T;void main(){float a=ia.z+T*.11/ia.w,c=cos(a),s=sin(a);vec3 o=vec3(${(MOON.x*150).toFixed(1)}+c*ia.x,ia.y+sin(T*.3+ia.z)*3.,${(MOON.z*150).toFixed(1)}+s*ia.x);float f=sin(T*(2.2+ia.w)+ia.z*9.)*.5*abs(position.x);vec3 p=vec3(position.x*1.7,f,position.z*1.7)*ia.w*1.25;gl_Position=projectionMatrix*viewMatrix*vec4(o+vec3(p.x*-s-p.z*c,p.y,p.x*c-p.z*s),1.);}`,fragmentShader:'void main(){gl_FragColor=vec4(.035,.03,.045,1.);}'}));m.frustumCulled=false;scene.add(m)}
  return{sun,gd,tick(){ground.position.z=trip.value%cell}};
}
// Soft streaked shadows that fall toward the viewer from anyone standing against the sun.
export function shadowMat(){const c=document.createElement('canvas');c.width=64;c.height=128;const g=c.getContext('2d'),d=g.createImageData(64,128);for(let y=0;y<128;y++)for(let x=0;x<64;x++){const v=1-y/127,w=.16+.16*v,a=Math.max(0,1-Math.pow(Math.abs(x/63-.5)/w,2))*Math.pow(1-v,1.1)*Math.min(1,v*14+.35);d.data[(y*64+x)*4+3]=a*190}g.putImageData(d,0,0);const t=new THREE.CanvasTexture(c);const m=new THREE.MeshBasicMaterial({map:t,color:0x170c08,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});return m}
export function shadowGeo(){const g=new THREE.PlaneGeometry(1.5,1,1,1).rotateX(-Math.PI/2).translate(0,0,.5);return g}
export const SHYAW=Math.atan2(-SUN.x,-SUN.z);
