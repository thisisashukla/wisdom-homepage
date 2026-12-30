// All sound is synthesised: bowstring, arrows, drums, conch, wind.
let A,rum,out,noise,on=true,wind,timer,beat=0;export const sound={get on(){return on},toggle(){on=!on;if(out)out.gain.setTargetAtTime(on?.8:0,A.currentTime,.05);return on},hush(h){if(out&&on)out.gain.setTargetAtTime(h?.18:.8,A.currentTime,.2)},
start(){if(A){A.resume();return}try{A=new(window.AudioContext||webkitAudioContext)()}catch{return}out=A.createGain();out.gain.value=on?.8:0;const c=A.createDynamicsCompressor();out.connect(c).connect(A.destination);noise=A.createBuffer(1,A.sampleRate*2,A.sampleRate);const d=noise.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
 const w=A.createBufferSource();w.buffer=noise;w.loop=true;const f=A.createBiquadFilter();f.type='lowpass';f.frequency.value=320;const g=A.createGain();g.gain.value=.10;const l=A.createOscillator(),lg=A.createGain();l.frequency.value=.13;lg.gain.value=.05;l.connect(lg).connect(g.gain);l.start();w.connect(f).connect(g).connect(out);w.start();timer=setInterval(drums,120);const r=A.createBufferSource();r.buffer=noise;r.loop=true;r.playbackRate.value=.5;const rf=A.createBiquadFilter();rf.type='lowpass';rf.frequency.value=150;rum=A.createGain();rum.gain.value=0;r.connect(rf).connect(rum).connect(out);r.start()},
drive:0,roll(v){if(rum)rum.gain.setTargetAtTime(Math.min(.55,v*.07),A.currentTime,.2)},hoof(k,p){if(A&&A.state==='running'){osc('sine',118+Math.random()*30,58,.07,.13*k,p);nz(520+Math.random()*300,1.2,.05,.13*k,'bandpass',260,p)}},
twang(p){if(!A)return;osc('triangle',150+70*p,88,.17,.34*p+.16);osc('sine',330,170,.09,.18);osc('square',74,52,.07,.10*p);nz(2400,.7,.10,.25*p+.05,'highpass')},
draw(){A&&nz(700,6,.35,.05,'bandpass',1200)},
hit(d=.5){A&&(osc('sine',150,48,.16,.42*(1-d*.6)),nz(900,1,.09,.32*(1-d*.6),'lowpass'))},
clash(){A&&(osc('triangle',2300,1500,.28,.14),osc('sine',3700,3100,.4,.08),nz(5000,2,.08,.18,'bandpass'))},
pass(pan){A&&nz(900,3,.28,.4,'bandpass',2600,pan)},wood(pan=0){A&&(osc('square',210,120,.05,.1),nz(1500,2,.07,.4,'bandpass',600,pan))},
hurt(){A&&(osc('sine',95,38,.35,.7),nz(400,1,.2,.4,'lowpass'))},
step(){A&&nz(420,1.4,.13,.22,'bandpass',900)},slip(){A&&(nz(1800,2,.4,.22,'bandpass',500),osc('sine',660,990,.35,.06))},
warn(pan){if(!A)return;osc('sine',640,520,.14,.09,pan)},
horn(pan){if(!A)return;osc('sawtooth',196,185,.9,.05,pan);osc('sine',98,92,1.1,.16,pan);nz(240,1,1.2,.22,'lowpass',90,pan)},
ready(){if(!A)return;for(const[f,t]of[[523,0],[784,.09],[1046,.2]])setTimeout(()=>osc('sine',f,f*.998,1.1,.10),t*1e3)},
astra(k){if(!A)return;osc('sine',70,34,1.4,.7);if(k==='v'){nz(300,.8,2.6,.85,'bandpass',1500);nz(180,.6,3.2,.5,'lowpass',700)}else if(k==='t'){for(const[f,d]of[[262,0],[330,60],[392,130],[523,220],[659,330],[784,460]])setTimeout(()=>osc('triangle',f,f*1.01,2.2,.09),d)}else{nz(5200,3,1.6,.28,'bandpass',3200);nz(3800,4,2.4,.18,'bandpass',6200);osc('sawtooth',98,82,1.8,.07)}},
conch(){play('call',.75)},war(){play('war',1)},cutWar(){if(cur&&A){cur.g.gain.setTargetAtTime(0,A.currentTime,.25);cur.s.stop(A.currentTime+1.5);cur=null}},boom(){A&&(osc('sine',82,34,.9,.75),osc('sine',120,48,.5,.4),nz(260,1,.35,.4,'lowpass'))}};
// Real shell-horn recordings, fetched early and decoded once sound is allowed.
const raw={},buf={};let cur;for(const n of['war','call'])raw[n]=fetch(`./assets/${n}.mp3`).then(q=>q.arrayBuffer()).catch(()=>null);
async function get(n){if(!buf[n]){const b=await raw[n];if(!b||!A)return;buf[n]=await A.decodeAudioData(b.slice(0)).catch(()=>null)}return buf[n]}
async function play(n,v){if(!A)return;const t0=A.currentTime,b=await get(n);if(!b)return;const s=A.createBufferSource(),g=A.createGain();s.buffer=b;g.gain.value=v;s.connect(g).connect(out);s.start(0,Math.min(1,A.currentTime-t0));if(n==='war'){cur={s,g};s.onended=()=>{if(cur?.s===s)cur=null}}}
function pan(n,p){if(!p||!A.createStereoPanner){n.connect(out);return}const s=A.createStereoPanner();s.pan.value=p;n.connect(s).connect(out)}
function osc(t,a,b,d,g,p){const n=A.currentTime,o=A.createOscillator(),q=A.createGain();o.type=t;o.frequency.setValueAtTime(a,n);o.frequency.exponentialRampToValueAtTime(b,n+d);q.gain.setValueAtTime(g,n);q.gain.exponentialRampToValueAtTime(.0008,n+d);o.connect(q);pan(q,p);o.start(n);o.stop(n+d)}
function nz(f,q,d,g,t,f2,p){const n=A.currentTime,s=A.createBufferSource(),b=A.createBiquadFilter(),k=A.createGain();s.buffer=noise;b.type=t;b.frequency.setValueAtTime(f,n);if(f2)b.frequency.exponentialRampToValueAtTime(f2,n+d);b.Q.value=q;k.gain.setValueAtTime(g,n);k.gain.exponentialRampToValueAtTime(.0008,n+d);s.connect(b).connect(k);pan(k,p);s.start(n,Math.random());s.stop(n+d)}
function drums(){if(!on||!sound.drive||A.state!=='running'||document.hidden)return;const b=beat++%16,d=sound.drive;const p=[1,0,0,.4,0,0,.7,0,1,0,.4,0,.7,0,.35,.35][b];if(p&&(d>.5||p>=.7)){osc('sine',p>.6?88:140,p>.6?42:78,.32,.34*p*Math.min(1,d));nz(300,1,.06,.12*p*d,'lowpass')}}
