from dress import *
from skimage.measure import marching_cubes
import os,logging;logging.disable(50)
def sdf(caps,res,k,b0,b1):
    xs=[np.arange(b0[i],b1[i]+res,res) for i in range(3)];G=np.stack(np.meshgrid(*xs,indexing='ij'),-1).astype(np.float32);D=np.full(G.shape[:3],9.,np.float32)
    for c in caps:
        a,b,ra,rb=np.array(c[0],np.float32),np.array(c[1],np.float32),c[2],c[3];sq=c[4] if len(c)>4 else (1,1,1);kk=c[5] if len(c)>5 else k
        q=np.array(sq,np.float32);p=G-a;ba=b-a;h=np.clip((p@ba)/max(ba@ba,1e-9),0,1)[...,None];d=np.linalg.norm((p-ba*h)/q,axis=-1)-(ra+(rb-ra)*h[...,0]);d*=min(sq)
        t=np.clip(.5+.5*(D-d)/kk,0,1);D=D*(1-t)+d*t-kk*t*(1-t)
    v,f,_,_=marching_cubes(D,0,spacing=(res,)*3);return v+np.array(b0),[tuple(x[::-1]) for x in f]
def horse(ph):
    c=[];A=lambda *a:c.append(a)
    # barrel, y forward = -
    A((0,.62,1.27),(0,.35,1.25),.25,.27,(1,1,1.0));A((0,.35,1.22),(0,-.35,1.2),.285,.27,(.95,1,1.05));A((0,-.35,1.2),(0,-.62,1.2),.27,.22,(.95,1,1.1))
    A((.12,.66,1.22),(.12,.52,1.1),.19,.17);A((-.12,.66,1.22),(-.12,.52,1.1),.19,.17)
    A((0,-.45,1.42),(0,-.2,1.42),.09,.07) # withers
    A((0,-.6,1.28),(0,-.92,1.72),.2,.125,(.72,1,1));A((0,-.92,1.72),(0,-1.0,1.86),.125,.10,(.75,1,1))
    A((0,-1.0,1.87),(0,-1.18,1.72),.10,.085,(.85,1,1),.04);A((0,-1.18,1.72),(0,-1.40,1.48),.075,.052,(.85,1,1),.04);A((0,-1.05,1.76),(0,-1.18,1.66),.085,.06,(.7,1,1),.04);A((0,-1.40,1.48),(0,-1.44,1.44),.055,.05,(1,1,1),.03)
    for s in(1,-1):A((s*.055,-.96,1.94),(s*.065,-.97,2.07),.033,.008,(1,.6,1),.02)
    for s in(1,-1):
        for fr in(0,1):
            a=2*math.pi*(ph+(.5 if (s>0)!=(fr>0) else 0));sw=math.sin(a)*.24;lf=max(0,math.cos(a))*.2
            if fr:
                sh=(s*.15,-.5,1.1);kn=(s*.14,-.50-sw*.6-lf*.35,.62+lf*.25);fe=(s*.14,-.50-sw+lf*.25,.20+lf*.6);ho=(s*.14,fe[1]-.05+lf*.15,fe[2]-.13)
                A((s*.15,-.42,1.25),sh,.15,.13);A(sh,kn,.115,.062);A(kn,fe,.056,.04,(1,1,1),.03);A(fe,ho,.045,.05,(1,1,1),.02);A(ho,(ho[0],ho[1],ho[2]-.05),.055,.065,(1,1,1),.01)
            else:
                st=(s*.14,.52-sw*.4,.86);hk=(s*.13,.80-sw*.7+lf*.1,.62+lf*.2);fe=(s*.13,.70-sw+lf*.3,.21+lf*.5);ho=(s*.13,fe[1]-.05+lf*.1,fe[2]-.13)
                A((s*.13,.6,1.15),st,.2,.13);A(st,hk,.12,.06);A(hk,fe,.055,.042,(1,1,1),.03);A(fe,ho,.045,.05,(1,1,1),.02);A(ho,(ho[0],ho[1],ho[2]-.05),.055,.065,(1,1,1),.01)
    v,f=sdf(c,.0225,.07,(-.45,-1.6,-.06),(.45,1.05,2.2))
    lk=[];g=np.random.default_rng(2)
    def lock(p0,d,L,w,n=6,sag=.5):
        V=[];F=[];p=Vector(p0);d=Vector(d).normalized();sd=d.cross(Vector((g.uniform(-.3,.3),1,.2))).normalized()
        if sd.length<.1:sd=Vector((0,1,0))
        for i in range(n):
            ww=w*(1-(i/(n-1))**2*.9);V+=[tuple(p-sd*ww),tuple(p+sd*ww)];p=p+d*L/(n-1);d=(d+Vector((0,0,-sag))).normalized()
            if i:F.append((2*i-2,2*i-1,2*i+1,2*i))
        lk.append((np.array(V),F))
    for i in range(110):
        t=g.uniform();lock((g.uniform(-.02,.02),-.42-.55*t,1.52+.42*t+.0*g.uniform()),(g.choice([-1,1],p=[.25,.75])*g.uniform(.3,.9),.5,.4),g.uniform(.22,.36),g.uniform(.018,.035))
    for i in range(90):lock((g.uniform(-.03,.03),.84,1.36+g.uniform(-.05,.03)),(g.uniform(-.25,.25),1,.25),g.uniform(.7,1.0),g.uniform(.012,.03),9,.32)
    for i in range(14):lock((g.uniform(-.03,.03),-1.0,1.95),(g.uniform(-.3,.3),-1,.2),.22,.02)
    ring=lambda y,z,r,w,tl=0,sx=.95:(rot(lathe([(r,-w),(r+.014,-w),(r+.014,w),(r,w)],32)[0]*np.array([sx,1,1]),'X',math.pi/2+tl)+np.array([0,y,z]),lathe([(r,-w),(r+.014,-w),(r+.014,w),(r,w)],32)[1])
    cap=[];gold=[]
    cap.append(ring(-.12,1.2,.306,.05));gold.append(ring(-.06,1.2,.307,.01));gold.append(ring(-.18,1.2,.307,.01))
    cap.append(ring(-.62,1.32,.262,.055,-.85,.78));
    for i in range(18):
        q=-math.pi*.95+math.pi*.9*i/17;gold.append(sph((.2*math.cos(q),-.80+.12*math.sin(q)*-1-.02,1.36+.27*math.sin(q)),.022,8))
    gold.append(sph((0,-1.02,2.0),.03));plume=[]
    for i in range(16):
        L=g.uniform(.2,.3);n0=len(lk);lock((0,-1.02,2.02),(g.uniform(-.2,.2),.25,1),L,.014,6,.12);plume.append(lk.pop())
    return [('coat',(v,f)),('mane',cat(lk)),('leather',cat(cap)),('gold',cat(gold)),('plume',cat(plume))]
def elephant():
    c=[];A=lambda *a:c.append(a)
    A((0,.9,1.95),(0,-.5,2.05),.78,.80,(.88,1,1));A((0,1.2,1.75),(0,.9,1.7),.55,.6);A((0,-1.15,2.55),(0,-1.4,2.45),.50,.44,(.85,1,1.1));A((0,-.7,2.3),(0,-1.1,2.4),.55,.5)
    tr=[(0,-1.7,2.25),(0,-1.95,1.75),(0,-2.0,1.2),(0,-1.98,.75),(0,-2.12,.45),(0,-2.32,.42)];r=[.3,.21,.16,.12,.10,.08]
    for i in range(5):A(tr[i],tr[i+1],r[i],r[i+1],(1,1,1),.08)
    for s in(1,-1):
        A((s*.5,-1.0,2.5),(s*.98,-.85,2.25),.30,.36,(1,.16,1),.03);A((s*.9,-.85,2.1),(s*.8,-.9,1.75),.28,.12,(1,.16,1),.03)
        for y,b in((-.6,.12),(.95,-.12)):A((s*.42,y,1.6),(s*.42,y+b,.8),.34,.25);A((s*.42,y+b,.8),(s*.42,y+b,.12),.25,.27)
    v,f=sdf(c,.055,.18,(-1.5,-2.7,-.1),(1.5,1.9,3.5))
    tusk=[tube([(s*.27,-1.72,2.0),(s*.32,-2.05,1.75),(s*.36,-2.4,1.68),(s*.36,-2.7,1.78)],[.075,.07,.05,.01],8) for s in(1,-1)]
    cl=[];n=16;V=[];F=[]
    for j in range(2):
        for i in range(n+1):
            q=math.pi*(-.12+1.24*i/n);V.append((.80*math.cos(q),-.35+1.25*j,2.0+.90*math.sin(q)))
    F=[(i,i+1,n+2+i,n+1+i) for i in range(n)];cl=[(np.array(V),F)]
    def box(a,b):
        x0,y0,z0=a;x1,y1,z1=b;return np.array([(x,y,z) for x in(x0,x1) for y in(y0,y1) for z in(z0,z1)]),[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]
    how=[box((-.6,-.25,2.86),(.6,.85,2.95)),box((-.6,-.25,2.95),(-.55,.85,3.3)),box((.55,-.25,2.95),(.6,.85,3.3)),box((-.6,.8,2.95),(.6,.85,3.4)),box((-.6,-.25,2.95),(.6,-.2,3.25))]
    for x in(-.57,.57):
        for y in(-.22,.82):how.append(box((x-.03,y-.03,2.9),(x+.03,y+.03,4.2)))
    how.append(lathe([(.95,0),(.7,.12),(.3,.4),(.04,.6),(.001,.8)],4));v4,f4=how.pop();how.append((rot(v4,'Z',math.pi/4)+np.array([0,.3,4.2]),f4))
    return (v,f),cat(tusk),cat(cl),cat(how)
if __name__=='__main__':
    reset();O=[]
    for i in range(4):
        P=horse(i/4)
        for n,vf in P:
            o=meshobj(f'horse{i}_{n}',*vf);o.data.materials.append(mat(n,dict(coat=(.7,.68,.64),mane=(.4,.36,.3),leather=(.25,.03,.03),gold=(.9,.6,.2),plume=(.8,.2,.05))[n]))
            if n=='coat':decim(o,9000/len(o.data.polygons))
            O.append(o)
        ao(O[-5:],24,.4)
        for o in O[-5:]:o.location.x=i*1.3
    # elephants vertex coloured
    b,t,c,h=elephant();vs=[];fs=[];cs=[]
    from soldiers import emit
    for (v,f),k in((b,(.10,.085,.075)),(t,(.6,.55,.42)),(c,(.42,.10,.07)),(h,(.28,.17,.07))):
        n=len(vs);vs+=[tuple(x) for x in v];fs+=[tuple(i+n for i in q) for q in f];cs+=[k]*len(f)
    e=emit('elephant',vs,fs,cs,4500);e.location=(-3,0,0)
    preview('/tmp/beasts.png',(3.5,8,3.6),(.6,0,1.3),1500,700,42)
    for o in O:o.location.x=0
    e.location=(0,0,0);export('../game/beasts.glb');print(os.path.getsize('../game/beasts.glb'))
