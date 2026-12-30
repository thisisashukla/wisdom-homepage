# python3 playtest.py 6 [phone|wide]   phone: a thumb on an upright screen, wide: a phone on its side
#  (needs: pip install playwright, playwright install chromium)
# Simulated people: they react late, aim imprecisely, release at uneven moments and miss some dodges.
n=int(__import__('sys').argv[1]) if len(__import__('sys').argv)>1 else 4
import sys,asyncio,json
from playwright.async_api import async_playwright
import os
kind=sys.argv[2] if len(sys.argv)>2 else 'mouse'
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),'../../../public/game-files/kurukshetra'))
import http.server,threading,functools
h=functools.partial(http.server.SimpleHTTPRequestHandler,directory=ROOT);h.log_message=lambda *a:None
class Q(http.server.SimpleHTTPRequestHandler):
    def __init__(s,*a,**k):super().__init__(*a,directory=ROOT,**k)
    def log_message(s,*a):pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),Q);threading.Thread(target=srv.serve_forever,daemon=True).start();PORT=srv.server_port
async def open_(p,w=1280,h=720,mobile=False):
    b=await p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
    c=await b.new_context(viewport={'width':w,'height':h},has_touch=mobile,is_mobile=mobile,device_scale_factor=1);pg=await c.new_page()
    pg.on('console',lambda m:m.type in('error','warning') and 'GPU stall' not in m.text and print('CONSOLE',m.text[:600]));pg.on('pageerror',lambda e:print('ERR',str(e)[:800],(e.stack or '')[:300]))
    await pg.goto(f'http://127.0.0.1:{PORT}/index.html',wait_until='commit')
    await pg.wait_for_function("window.__k&&__k.state==='menu'",timeout=150000);return b,pg

JS=r"""async ([prof,seed,thumb])=>{const k=__k,T3=k.THREE;let s=seed;const R=()=>{s=(s*16807)%2147483647;return s/2147483647},N=(m,d)=>m+d*Math.sqrt(-2*Math.log(R()+1e-9))*Math.cos(6.283*R());
// How a person plays: how fast they turn, how far off their aim settles, how long they hold, how often they dodge, cut arrows, pick sensibly and look behind.
const P={beginner:{re:.50,err:26,turn:2.4,hold:[.14,.65],gap:[.18,.5],dodge:.35,cut:0,wise:.5,rear:.25},regular:{re:.34,err:15,turn:3.8,hold:[.2,.5],gap:[.08,.28],dodge:.6,cut:.15,wise:.8,rear:.6},skilled:{re:.22,err:7,turn:6.5,hold:[.3,.45],gap:[.02,.12],dodge:.85,cut:.5,wise:.97,rear:.95}}[prof];
const c=document.getElementById('c'),ev=t=>{const[x,y]=k.XH();(t==='pointerdown'?c:window).dispatchEvent(new PointerEvent(t,{pointerId:1,pointerType:thumb?'touch':'mouse',button:0,clientX:x,clientY:y,bubbles:true}))},key=q=>window.dispatchEvent(new KeyboardEvent('keydown',{key:q}));
c.setPointerCapture=()=>{};const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a)),pos=o=>o.a?o.a.p:new T3.Vector3(o.f.x,k.hgt(o.f.x,o.f.z)+(o.f.k==='e'?2:o.f.k==='c'?1.9:1.1),o.f.z);
let t=0,mode='idle',wait=.3,hold=0,press=0,dodges=[],rel=[],relT=0,sh=0,aim=null,ox=0,oy=0,on=0,dt=1/60,last=-1,guard=0,faceT=0;const hp=[];
k.start();k.sim(20);key(' ');
while(guard++<60*420){k.sim(1);t+=dt;if(k.state!=='play'||k.S.over)break;if(k.S.intro>0||k.S.wave<0)continue;if(k.S.wave!==last){last=k.S.wave;hp.push(Math.round(k.S.hp))}
 if(k.S.shots>sh){if(relT){rel.push(t-relT);relT=0}sh=k.S.shots}
 const ch=k.chest();for(const a of k.arrows)if(a.foe&&!a.stuck&&!a.missed&&!a.seen){const e=a.p.distanceTo(ch)/a.v.length();if(e<.62){a.seen=1;const back=Math.abs(wrap(k.bearing(a.p)-k.view.yaw))>1.2;if(R()<P.dodge*(back?.6+.4*P.rear:1))dodges.push(t+Math.max(.08,N(P.re*.6,.07)))}}
 for(const f of k.foes)if(f.k==='s'&&f.st==='along'&&!f.seen2&&f.z>-6){f.seen2=1;if(R()<P.dodge*.8&&k.me.lane!==(f.gx>0?0:2))dodges.push(t+.02)}
 if(dodges.length&&dodges[0]<t){dodges.shift();key(R()<.5?'a':'d')}
 if(k.S.advice&&R()<.025)key(' ');
 if(k.S.thr!=null&&mode==='idle'&&t>faceT&&R()<P.rear*.05){faceT=t+1.2;key('q')}
 if(mode==='idle'){wait-=dt;if(wait<0){const L=[];if(R()<P.cut)for(const a of k.arrows)if(a.foe&&!a.stuck&&!a.missed&&a.p.distanceTo(ch)>14)L.push([{a},-99]);
   for(const f of k.foes)if(f.st!=='dead'&&Math.hypot(f.x,f.z)>3&&Math.hypot(f.x,f.z)<78&&!(f.k==='s'&&f.st!=='run')&&!(f.k==='a'&&f.z>30)&&!(f.k!=='e'&&f.k!=='c'&&k.arrows.some(a=>!a.foe&&!a.stuck&&a.f===f&&(f.k!=='s'||a.pull>.85))&&R()<P.wise)){const off=Math.abs(wrap(k.bearing(f)-k.view.yaw));if(off>1.6&&R()>P.rear)continue;L.push([{f},Math.hypot(f.x,f.z)*.5+off*14-(f.k==='s'?10:f.k==='c'?8:0)])}
   L.sort((a,b)=>a[1]-b[1]);if(L[0]){aim=L[0][0];const pe=P.err*(thumb?1.15:1);ox=N(0,pe);oy=N(0,pe*.7);on=0;hold=P.hold[0]+R()*(P.hold[1]-P.hold[0]);if(aim.f&&aim.f.k!=='a'&&R()<P.wise)hold=Math.max(hold,.36+R()*.15);mode='turn';wait=0}else wait=.1}}
 else{const dead=aim.a?(aim.a.dead||aim.a.stuck||aim.a.missed):aim.f.st==='dead';if(dead&&mode==='turn'){mode='idle';wait=.05;continue}
  if(!dead){const p=pos(aim),q=k.scr(p),[cx,cy]=k.XH(),f=k.fpx(),W=P.turn*(thumb?.8:1)*dt;let ey=0,ex;if(q[2]<1&&q[0]>-200&&q[0]<innerWidth+200){ex=Math.atan((q[0]+ox-cx)/f);ey=Math.atan((q[1]+oy-cy)/f)}else ex=wrap(k.bearing(p)-k.view.yaw);
   const g=1-Math.exp(-dt/(P.re*.35));k.view.yaw+=Math.max(-W,Math.min(W,ex*g*3));k.view.pit=Math.max(-.36,Math.min(.52,k.view.pit-Math.max(-W,Math.min(W,ey*g*3))));on=Math.hypot(ex,ey)}
  if(mode==='turn'){wait+=dt;if(on<.03+P.err*.0012||wait>2.2){ev('pointerdown');press++;mode='draw';wait=0}}
  else{wait+=dt;if(wait>hold){ev('pointerup');if(!relT)relT=t;mode='idle';wait=P.gap[0]+R()*(P.gap[1]-P.gap[0])+P.re*.5}}}}
const S=k.S;return{won:S.over&&S.hp>0,wave:Math.min(5,S.wave+1),hp:Math.round(S.hp),press,shots:S.shots,hits:S.hits,felled:S.felled,total:S.total,rear:S.st.rear,focus:Math.round(S.st.focus),wounds:S.st.wounds,lat:rel.sort((a,b)=>a-b)[Math.floor(rel.length*.9)]?.toFixed(2),sec:Math.round(S.st.time),mercy:!!S.saved,casts:S.casts,startHp:hp,ev:S.evades,score:S.score}}"""
async def main():
    async with async_playwright() as p:
        for prof in('beginner','regular','skilled'):
            async def one(i):
                b,pg=await open_(p,*({'mouse':(1280,720),'phone':(390,760,True),'wide':(844,390,True)}[kind]))
                await pg.evaluate("window.__bot=1;__k.manual();__k.R.setPixelRatio(.3);__k.sim(30)");r=await pg.evaluate(JS,[prof,1000+i*77,kind!='mouse']);await b.close();return r
            rs=[]
            for i in range(0,n,2):rs+=await asyncio.gather(*[one(j) for j in range(i,min(n,i+2))])
            pr=sum(r['press'] for r in rs);sh=sum(r['shots'] for r in rs)
            print(f"{prof:9} won {sum(r['won'] for r in rs)}/{n}  wave {[r['wave'] for r in rs]}  strength left {[r['hp'] for r in rs]}  felled {[str(r['felled'])+'/'+str(r['total']) for r in rs]} (behind {[r['rear'] for r in rs]})  hit rate {sum(r['hits'] for r in rs)*100//max(1,sh)}%  focus used {[r['focus'] for r in rs]}s  astras {[r['casts'] for r in rs]}  seconds {[r['sec'] for r in rs]}  rescued {sum(r['mercy'] for r in rs)}  wounds {rs[0]['wounds']}  strength at wave starts {[r['startHp'] for r in rs][:2]}",flush=True)
asyncio.run(main())
