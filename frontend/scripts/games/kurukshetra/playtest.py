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

JS=r"""async ([prof,seed,thumb])=>{const k=__k;let s=seed;const R=()=>{s=(s*16807)%2147483647;return s/2147483647},N=(m,d)=>m+d*Math.sqrt(-2*Math.log(R()+1e-9))*Math.cos(6.283*R());
const P={beginner:{re:.50,err:24,hold:[.14,.65],gap:[.18,.5],dodge:.35,cut:0,wise:.5},regular:{re:.34,err:14,hold:[.2,.5],gap:[.08,.28],dodge:.6,cut:.15,wise:.8},skilled:{re:.22,err:6,hold:[.3,.45],gap:[.02,.12],dodge:.85,cut:.5,wise:.97}}[prof];
const c=document.getElementById('c'),ev=(t,x,y)=>(t==='pointerdown'?c:window).dispatchEvent(new PointerEvent(t,{pointerId:1,pointerType:thumb?'touch':'mouse',button:0,clientX:x,clientY:y,bubbles:true})),key=q=>window.dispatchEvent(new KeyboardEvent('keydown',{key:q}));
c.setPointerCapture=()=>{};const seen=new Set(),out={hit:0,early:0,far:0,miss:0};let relT=0,rel=[],aim=null,ox=0,oy=0,tx=0,ty=0;const thumbV={beginner:260,regular:420,skilled:650};let t=0,mode='idle',wait=.3,hold=0,x=0,y=0,press=0,dodges=[],lat=[],from=0,sh=0,waves={},lost=0,runs=0,dt=1/60;const hp=[];
k.start();k.sim(20);key(' ');let last=-1,guard=0;
while(guard++<60*420){k.sim(1);t+=dt;if(k.state!=='play'||k.S.over)break;if(k.S.intro>0||k.S.wave<0)continue;if(k.S.wave!==last){last=k.S.wave;hp.push(Math.round(k.S.hp))}
 for(const a of k.arrows)if(!a.foe&&!seen.has(a)&&a.stuck){seen.add(a);if(a.scored)out.hit++;else{const f=a.tf;if(f&&f.st==='dead')out.early++;else if(f&&a.z0<-40)out.far++;else out.miss++}}
 for(const a of k.arrows)if(!a.foe&&!a.z0){a.tf=k.foes.filter(f=>1).sort((p,q)=>{const d=f=>Math.abs(Math.atan2(f.x-a.p.x,-(f.z-a.p.z))-Math.atan2(a.v.x,-a.v.z));return d(p)-d(q)})[0];a.z0=a.tf?a.tf.z:-1}
 if(k.S.shots>sh){if(relT){rel.push(t-relT);relT=0}if(from)lat.push(t-from);from=0;sh=k.S.shots}
 const ch=k.chest();for(const a of k.arrows)if(a.foe&&!a.stuck&&!a.missed&&!a.seen){const e=a.p.distanceTo(ch)/a.v.length();if(e<.62){a.seen=1;if(R()<P.dodge)dodges.push(t+Math.max(.08,N(P.re*.6,.07)))}}
 if(dodges.length&&dodges[0]<t){dodges.shift();const l=k.me.lane;key(l===0?'d':l===2?'a':R()<.5?'a':'d')}
 if(k.S.advice&&R()<.025)key(' ');
 if(mode==='idle'){wait-=dt;if(wait<0){const T=[];if(R()<P.cut)for(const a of k.arrows)if(a.foe&&!a.stuck&&!a.missed&&a.p.z<-16){const q=k.scr(a.p);if(q[0]>0&&q[0]<innerWidth&&q[1]>0)T.push([q[0],q[1],-99])}
   for(const f of k.foes)if(f.st!=='dead'&&!(f.k!=='e'&&k.arrows.some(a=>!a.foe&&!a.stuck&&a.f===f&&(f.k!=='s'||a.pull>.85))&&R()<P.wise)){const q=k.scr(new k.THREE.Vector3(f.x,k.hgt(f.x,f.z)+(f.k==='e'?2:1.1),f.z));if(q[0]>8&&q[0]<innerWidth-8&&q[2]<1)T.push([q[0],q[1],-f.z-(f.k==='s'?18:0),f.k,f])}
   T.sort((a,b)=>a[2]-b[2]);if(T[0]){const pe=P.err*(thumb?.6:1);x=N(T[0][0],pe);y=N(T[0][1],pe*.7);aim=T[0][4];ox=x-T[0][0];oy=y-T[0][1];if(thumb){tx=innerWidth*.62;ty=innerHeight*.72;ev('pointerdown',tx,ty)}else{ev('pointermove',x,y);ev('pointerdown',x,y)}press++;if(!from)from=t;hold=P.hold[0]+R()*(P.hold[1]-P.hold[0]);if(T[0][3]==='s'&&R()<P.wise)hold=Math.max(hold,.34+R()*.15);mode='draw';wait=0}else wait=.1}}
 else{wait+=dt;if(aim&&aim.st!=='dead'){const q=k.scr(new k.THREE.Vector3(aim.x,k.hgt(aim.x,aim.z)+(aim.k==='e'?2:1.1),aim.z)),g=1-Math.exp(-dt/(P.re*.45));x+=(q[0]+ox-x)*g;y+=(q[1]+oy-y)*g}if(thumb){const L=k.ptr.lock,on=L&&(!aim||L.f===aim);if(!on){const v=(thumbV[prof])*dt,dx=x-k.ptr.x,dy=y-k.ptr.y,d=Math.hypot(dx,dy)||1,m=Math.min(v,d/1.2);tx+=dx/d*m;ty+=dy/d*m;ev('pointermove',tx,ty)}if(aim&&!on&&wait<1.1)hold=Math.max(hold,wait+.03)}else ev('pointermove',x,y);if(wait>hold){ev('pointerup',thumb?tx:x,thumb?ty:y);if(!relT)relT=t;mode='idle';wait=P.gap[0]+R()*(P.gap[1]-P.gap[0])+P.re*.5}}}
lat.sort((a,b)=>a-b);const S=k.S;return{won:S.over&&S.hp>0,wave:Math.min(5,S.wave+1),hp:Math.round(S.hp),press,shots:S.shots,hits:S.hits,acc:Math.round(S.hits/Math.max(1,S.shots)*100),lat:rel.sort((a,b)=>a-b)[Math.floor(rel.length*.9)]?.toFixed(2),out,sec:Math.round(S.t),mercy:!!S.saved,casts:S.casts,startHp:hp,ev:S.evades}}"""
async def main():
    async with async_playwright() as p:
        for prof in('beginner','regular','skilled'):
            async def one(i):
                b,pg=await open_(p,*({'mouse':(1280,720),'phone':(390,760,True),'wide':(844,390,True)}[kind]))
                await pg.evaluate("__k.manual();__k.R.setPixelRatio(.3);__k.sim(30)");r=await pg.evaluate(JS,[prof,1000+i*77,kind!='mouse']);await b.close();return r
            rs=[]
            for i in range(0,n,2):rs+=await asyncio.gather(*[one(j) for j in range(i,min(n,i+2))])
            pr=sum(r['press'] for r in rs);sh=sum(r['shots'] for r in rs)
            print(f"{prof:9} won {sum(r['won'] for r in rs)}/{n}  wave reached {[r['wave'] for r in rs]}  hp {[r['hp'] for r in rs]}  presses that fired {100*sh//max(1,pr)}%  hit rate {sum(r['hits'] for r in rs)*100//max(1,sh)}%  release-to-arrow p90 {[r['lat'] for r in rs]} mercy used {sum(r['mercy'] for r in rs)} astras {[r['casts'] for r in rs]} seconds {[r['sec'] for r in rs]} strength at wave starts {[r['startHp'] for r in rs][:3]}",flush=True)
asyncio.run(main())
