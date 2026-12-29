# Soldiers with one fixed mesh per kind and every animation frame baked to a PNG, blended on the GPU.
from dress import *
import soldiers as S,json,logging;logging.disable(50)
from PIL import Image
def lerp(a,b,t):return a+(b-a)*t
def ease(t):t=max(0,min(1,t));return t*t*(3-2*t)
def make(kind):
    reset();cap={}
    # rest-pose parts come from the soldier builder: run it, then take its rig and unposed objects
    src=open('soldiers.py').read();a=src.index('def soldier(');b=src.index("    dg=bpy.context.evaluated_depsgraph_get()")
    body=src[a:b].replace("    ex=[]\n    if kind=='archer':","    ex=[]\n    return dict(rig=rig,O=O,B=B,pb=pb,turn=turn,aim=aim,ik=ik,curl=curl,X=X,Y=Y,hand=hand,up=up)\n    if kind=='archer':").replace("def soldier(","def parts(")
    ns=dict(S.__dict__);exec(body,ns);d=ns['parts'](kind,'rest');rig,O,B,pb=d['rig'],d['O'],d['B'],d['pb'];turn,aim,ik,curl,X,Y,hand,up=[d[k] for k in('turn','aim','ik','curl','X','Y','hand','up')]
    paint=S.paint;m=mat('x',(1,1,1))
    def rst():
        for p in pb:p.matrix_basis=Matrix()
        up()
    def Z(b,a,ax=(0,0,1)):turn(b,Quaternion(ax,a))
    def legs(ph,st=.42,li=.42):
        for s,o in(('L',0),('R',.5)):
            q=2*math.pi*(ph+o);t=(.09 if s=='L' else -.09,-st*math.cos(q)+.05,.09+max(0,-math.sin(q))*li);ik('upperleg01.'+s,'lowerleg01.'+s,t,(0,-1,.1));aim('foot.'+s,(0,-1,-.5+.5*max(0,-math.sin(q))))
    def drop(z,y=0,tilt=0,yaw=0,roll=0):
        M=pb['root'].matrix.copy();R=Matrix.Rotation(yaw,4,'Z')@Matrix.Rotation(tilt,4,'X')@Matrix.Rotation(roll,4,'Y');T=M.translation+Vector((0,y,z));pb['root'].matrix=Matrix.Translation(T)@R@M.to_3x3().to_4x4();up()
    def bob(ph):return .035*math.cos(4*math.pi*ph)-.05
    def arms(L,R,pl=(.5,0,-1),pr=(-1,.5,-.5),wl=(0,-1,0)):
        ik('upperarm01.L','lowerarm01.L',L,pl);ik('upperarm01.R','lowerarm01.R',R,pr);aim('wrist.L',wl);curl('L');curl('R')
    def stance(k=1):
        Y('root',-1.05*k);Y('spine03',-.2*k);Y('neck01',.55*k);Y('head',.65*k)
        for s,t in(('L',(.02,-.33,.09)),('R',(-.12,.30,.09))):ik('upperleg01.'+s,'lowerleg01.'+s,t,(.35 if s=='L' else -.6,-1,0));aim('foot.'+s,(-.3 if s=='R' else 0,-1,-.45))
    def run(ph):
        rst();drop(bob(ph));sw=math.sin(2*math.pi*ph);Y('root',.12*sw);Y('spine02',-.28*sw);X('spine04',.2);X('neck01',-.12);legs(ph)
        if kind=='archer':arms((.30,-.36-.06*sw,1.10+.02*sw),(-.27,-.18-.20*math.cos(2*math.pi*ph),1.10+.06*sw))
        else:arms((.12,-.42,1.2+.02*sw),(-.34,-.10+.05*sw,1.26),(1,.2,-.6),(-.6,.8,-.5))
    def shoot(t):
        # t 0..1: ready, raise, draw, hold, loose, lower
        rst();stance();r=ease(t/.22)*(1-ease((t-.86)/.14));dr=ease((t-.24)/.26)*(1 if t<.70 else 0);rel=ease((t-.70)/.05)*(1-ease((t-.80)/.18))
        L=Vector((.16,-.42,1.08)).lerp(Vector((.06,-.72,1.5)),r);R=Vector((-.18,-.2,1.05)).lerp(Vector((-.0,-.56,1.48)),r)
        if t<.70:R=R.lerp(Vector((-.06,.02,1.5)),dr)
        else:R=R.lerp(Vector((-.18,.30,1.46)),rel) if rel>0 else R
        if t>=.70:R=Vector((-.06,.02,1.5)).lerp(Vector((-.18,.30,1.46)),ease((t-.70)/.06)).lerp(Vector((-.18,-.2,1.05)),ease((t-.80)/.2))
        arms(L,R,pr=tuple(Vector((-1,.5,-.5)).lerp(Vector((-.4,.6,.1)),r)))
    def thrust(ph,k):
        rst();drop(bob(ph));sw=math.sin(2*math.pi*ph);X('spine04',.15);Y('spine02',.35-.9*k);legs(ph,.36,.36)
        arms((.14,-.36,1.2),tuple(Vector((-.32,.18,1.38)).lerp(Vector((-.12,-.52,1.40)),k)),(1,.2,-.6),(-.6,.8,-.3))
    def fall(t):
        rst();e=ease(t*1.15);g=ease((t-.12)/.75);buck=math.sin(min(1,t*1.6)*math.pi)*.16
        drop(-buck-.80*g**1.6,.55*g,-1.52*g,.25*e,.18*math.sin(t*3));X('spine03',-.35*math.sin(min(1,t*1.4)*math.pi));X('neck01',-.35*math.sin(min(1,t*1.3)*math.pi)+.1)
        rt=pb['root'].matrix.translation
        for s,sx in(('L',1),('R',-1)):
            a=Vector((sx*.12,-.05-.12*sx,.09));b=rt+Vector((sx*(.16+.06*sx),-.80+.08*sx,.02 if s=='L' else .16));ik('upperleg01.'+s,'lowerleg01.'+s,tuple(a.lerp(b,g)),(sx*.3,-1,.5));aim('foot.'+s,(sx*.2,-.6-.4*(1-g),-.5*(1-g)+.6*g))
        sh=pb['spine01'].matrix.translation
        fl=math.sin(min(1,t*1.25)*math.pi)
        ik('upperarm01.L','lowerarm01.L',tuple(Vector((.3,-.3,1.15)).lerp(sh+Vector((.58,.10,-.02+.45*fl)),e)),(.5,.3,-.6));ik('upperarm01.R','lowerarm01.R',tuple(Vector((-.3,-.2,1.15)).lerp(sh+Vector((-.52,-.12,-.03+.55*fl)),e)),(-.5,.3,-.6));curl('L',1.15);curl('R',1.15)
    # props: build at a posed moment, then bind rigidly to the hand
    def bind(o,bone):
        M=pb[bone].matrix@rig.data.bones[bone].matrix_local.inverted();I=M.inverted()
        for v in o.data.vertices:v.co=I@v.co
        setw(o,[{bone:1}]*len(o.data.vertices));o.parent=rig;q=o.modifiers.new('A','ARMATURE');q.object=rig;O.append(o)
    if kind=='archer':
        shoot(.45);c=hand('L')+Vector((0,-.07,0));N=14;cp=[]
        for i in range(N+1):q=-1+2*i/N;cp.append(c+Matrix.Rotation(.22,3,'Y')@Vector((0,.26*abs(q)**1.7-.05*max(0,abs(q)-.85)/.15,q*.78)))
        bind(paint(meshobj('bow',*tube(cp,[.010+.013*(1-abs(-1+2*i/N)) for i in range(N+1)],5)),'wood'),'wrist.L');bind(paint(meshobj('str',*tube([cp[1],(cp[1]+cp[-2])/2,cp[-2]],.004,3)),'fl'),'wrist.L')
        q=lathe([(.001,0),(.05,0),(.06,.5),(.001,.5)],8);o=rigid('q',(rot(q[0],'Y',-.4)+np.array([.12,.17,1.0]),q[1]),'spine01',rig,m);O.append(paint(o,'armor'))
    else:
        run(0);s=lathe([(.001,.07),(.05,.065),(.07,.04),(.2,.025),(.3,-.01),(.315,-.012),(.31,-.03),(.2,.0),(.001,.02)],20);sv=rot(s[0],'X',math.pi/2);c=hand('L')
        bind(paint(meshobj('sh',sv+np.array([c.x-.02,c.y-.09,c.z+.02]),s[1]),'metal'),'wrist.L')
        c=hand('R')+Vector((0,-.05,-.03));dd=Vector((.05,-1,.14)).normalized();bind(paint(meshobj('sp',*tube([c-dd*.8,c+dd*1.25],.013,5)),'wood'),'wrist.R');bind(paint(meshobj('st',*tube([c+dd*1.24,c+dd*1.31,c+dd*1.52],[.012,.032,.001],4)),'steel'),'wrist.R')
    rst()
    # join in rest pose with colours and weights, then thin once
    for i,o in enumerate(O):
        ca=o.data.color_attributes.new('Col','FLOAT_COLOR','POINT')
        for v in o.data.vertices:s=.55+.45*min(1,max(0,v.co.z/1.2));k=o['c'];ca.data[v.index].color=(k[0]*s,k[1]*s,k[2]*s,1)
        for md in list(o.modifiers):o.modifiers.remove(md)
        o.data.materials.clear()
        n=len(o.data.polygons)
        if o.name in('b',):decim(o,.075)
        elif n>120:decim(o,.22 if o.name not in('s',) else .3)
    bpy.ops.object.select_all(action='DESELECT')
    for o in O:o.select_set(True)
    bpy.context.view_layer.objects.active=O[0];bpy.ops.object.join();o=O[0]
    q=o.modifiers.new('A','ARMATURE');q.object=rig;t=o.modifiers.new('T','TRIANGULATE')
    clips={'run':(16,lambda i:run(i/16)),'fall':(18,lambda i:fall(i/17))}
    if kind=='archer':clips['shoot']=(28,lambda i:shoot(i/27))
    else:clips['thrust']=(16,lambda i:thrust(i/16,.5-.5*math.cos(2*math.pi*i/16)))
    rows=[];nr=[];info={};idx=None
    for n,(c,fn) in clips.items():
        info[n]=[len(rows),c]
        for i in range(c):
            fn(i);dg=bpy.context.evaluated_depsgraph_get();e=o.evaluated_get(dg).to_mesh();k=len(e.vertices);a=np.empty(k*3,np.float32);e.vertices.foreach_get('co',a);a=a.reshape(-1,3);b=np.empty(k*3,np.float32);e.vertices.foreach_get('normal',b);b=b.reshape(-1,3)
            if idx is None:idx=[int(x) for p in e.polygons for x in p.vertices];col=np.array([tuple(c.color)[:3] for c in e.color_attributes['Col'].data]);
            rows.append(np.stack([a[:,0],a[:,2],-a[:,1]],1));nr.append(np.stack([b[:,0],b[:,2],-b[:,1]],1))
            if (n,i) in(('run',2),('run',8),('fall',5),('fall',9),('fall',17),('shoot',4),('shoot',16),('shoot',21),('thrust',8)):
                cp=bpy.data.meshes.new_from_object(o.evaluated_get(dg));z=bpy.data.objects.new('dbg',cp);z.location.x=len(cap)*1.4;cap[len(cap)]=z
    P=np.array(rows);print(kind,P.shape,len(idx)//3,'min y',P[:,:,1].min(1).round(2).tolist())
    # settle feet or body on the ground
    P[:,:,1]-=np.minimum(P[:,:,1].min(1),0)[:,None]
    n0,cn=info['fall'];P[n0:n0+cn,:,1]-=(P[n0:n0+cn,:,1].min(1)*np.minimum(1,np.linspace(0,2.6,cn)))[:,None]
    q=np.clip((P+2.5)/5*65535,0,65535).astype(np.uint16);hi=(q>>8).astype(np.uint8);lo=(q&255).astype(np.uint8);no=np.clip((np.array(nr)*.5+.5)*255,0,255).astype(np.uint8)
    Image.fromarray(np.concatenate([hi,lo,no],0)).save(f'../game/tex/{kind}.png',optimize=True)
    json.dump(dict(verts=P.shape[1],rows=P.shape[0],clips=info,index=idx,color=[round(float(x),3) for x in col.ravel()]),open(f'../game/{kind}.json','w'),separators=(',',':'))
    for z in cap.values():bpy.context.collection.objects.link(z)
    o.hide_render=True;mm=bpy.data.materials.new('vc');mm.use_nodes=True;n=mm.node_tree.nodes.new('ShaderNodeVertexColor');n.layer_name='Col';mm.node_tree.links.new(n.outputs[0],mm.node_tree.nodes['Principled BSDF'].inputs[0])
    for z in cap.values():z.data.materials.append(mm)
    preview(f'/tmp/vat_{kind}.png',(5.5,-10,2.6),(4.6,0,.8),1500,450,36)
import sys
make('archer');make('spear')
