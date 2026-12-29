# One horse with a real skeleton. Leg bones swing in the game, so the gait is continuous.
from beasts import *
def build_horse():
    c=[];A=lambda *a:c.append(a);H=[]  # H: (bone,a,b) segments used for weights
    src=horse.__code__
    A((0,.62,1.27),(0,.35,1.25),.25,.27,(1,1,1.0));A((0,.35,1.22),(0,-.35,1.2),.285,.27,(.95,1,1.05));A((0,-.35,1.2),(0,-.62,1.2),.27,.22,(.95,1,1.1))
    A((.12,.66,1.22),(.12,.52,1.1),.19,.17);A((-.12,.66,1.22),(-.12,.52,1.1),.19,.17);A((0,-.45,1.42),(0,-.2,1.42),.09,.07)
    A((0,-.6,1.28),(0,-.92,1.72),.2,.125,(.72,1,1));A((0,-.92,1.72),(0,-1.0,1.86),.125,.10,(.75,1,1))
    A((0,-1.0,1.87),(0,-1.18,1.72),.10,.085,(.85,1,1),.04);A((0,-1.18,1.72),(0,-1.40,1.48),.075,.052,(.85,1,1),.04);A((0,-1.05,1.76),(0,-1.18,1.66),.085,.06,(.7,1,1),.04);A((0,-1.40,1.48),(0,-1.44,1.44),.055,.05,(1,1,1),.03)
    for s in(1,-1):A((s*.055,-.96,1.94),(s*.065,-.97,2.07),.033,.008,(1,.6,1),.02)
    B={'body':((0,.4,1.2),(0,-.3,1.2),None),'neck':((0,-.6,1.32),(0,-.95,1.8),'body'),'head':((0,-.98,1.84),(0,-1.4,1.48),'neck'),'tail1':((0,.84,1.36),(0,1.0,1.05),'body'),'tail2':((0,1.0,1.05),(0,1.06,.6),'tail1')}
    for s in(1,-1):
        n='L' if s>0 else 'R'
        J=[(s*.15,-.45,1.12),(s*.14,-.50,.63),(s*.14,-.50,.20),(s*.14,-.55,.06)]
        A((s*.15,-.42,1.25),J[0],.15,.13);A(J[0],J[1],.115,.062);A(J[1],J[2],.056,.04,(1,1,1),.03);A(J[2],J[3],.045,.05,(1,1,1),.02);A(J[3],(J[3][0],J[3][1],0.02),.055,.065,(1,1,1),.01)
        B['fu'+n]=(J[0],J[1],'body');B['fl'+n]=(J[1],J[2],'fu'+n);B['fh'+n]=(J[2],(J[3][0],J[3][1],0),'fl'+n)
        K=[(s*.13,.56,1.08),(s*.13,.50,.86),(s*.13,.78,.60),(s*.13,.70,.20),(s*.13,.65,.06)]
        A((s*.13,.6,1.15),K[1],.2,.13);A(K[1],K[2],.12,.06);A(K[2],K[3],.055,.042,(1,1,1),.03);A(K[3],K[4],.045,.05,(1,1,1),.02);A(K[4],(K[4][0],K[4][1],.02),.055,.065,(1,1,1),.01)
        B['hu'+n]=(K[0],K[2],'body');B['hl'+n]=(K[2],K[3],'hu'+n);B['hh'+n]=(K[3],(K[4][0],K[4][1],0),'hl'+n)
    v,f=sdf(c,.0225,.07,(-.45,-1.6,-.06),(.45,1.05,2.2));return v,f,B
def ss(a,b,x):t=max(0,min(1,(x-a)/(b-a)));return t*t*(3-2*t)
def weight(p):
    x,y,z=p;w={}
    # neck and head
    if y<-.52 and z>1.15:
        k=ss(-.55,-.88,y)*ss(1.2,1.42,z) if y<-.52 else 0
        h=ss(-.94,-1.08,y)*1.0
        if z>1.9 and y<-.9:h=max(h,.8)
        w={'body':1-k,'neck':k*(1-h),'head':k*h}
    else:w={'body':1.}
    if z<1.22:
        n='L' if x>0 else 'R';side=ss(.0,.07,abs(x)) if z>.8 else 1
        if y<-.1:t=('fu','fl','fh');kz,fz=.63,.20;up=ss(1.18,.92,z)
        else:t=('hu','hl','hh');kz,fz=.60,.20;up=ss(1.16,.84,z)*ss(.12,.42,y)
        up*=side;l=ss(kz+.07,kz-.07,z);h=ss(fz+.05,fz-.05,z)
        w={'body':1-up,t[0]+n:up*(1-l),t[1]+n:up*l*(1-h),t[2]+n:up*l*h}
    return w
def main():
    reset();v,f,B=build_horse();rig=armature(B)
    parts=horse(0);O=[]
    coat=meshobj('coat',v,f);coat.data.materials.append(mat('coat',(.7,.68,.64)));decim(coat,8000/len(coat.data.polygons))
    setw(coat,[weight(tuple(q.co)) for q in coat.data.vertices]);O.append(coat)
    for n,vf in parts[1:]:
        o=meshobj(n,*vf);o.data.materials.append(mat(n,(.5,.4,.3)));W=[]
        for q in o.data.vertices:
            p=tuple(q.co)
            if n=='mane' and p[1]>.75:t=ss(1.2,.8,p[2]);k=ss(1.38,1.2,p[2]);W.append({'body':1-k,'tail1':k*(1-t),'tail2':k*t})
            elif n=='mane':h=ss(-.88,-1.0,p[1]);k=ss(-.45,-.8,p[1]);W.append({'body':1-k,'neck':k*(1-h),'head':k*h})
            elif n=='plume' or (n=='gold' and p[2]>1.9):W.append({'head':1})
            elif p[1]<-.4:W.append({'body':.7,'neck':.3})
            else:W.append({'body':1})
        setw(o,W);O.append(o)
    ao(O,24,.4)
    for o in O:o.parent=rig;m=o.modifiers.new('A','ARMATURE');m.object=rig
    export('../game/horse.glb');print('horse',os.path.getsize('../game/horse.glb'))
main()
