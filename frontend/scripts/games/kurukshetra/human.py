import bpy,bmesh,json,numpy as np,math
from mathutils import Vector,Matrix,Quaternion
import os
D=os.environ.get('MAKEHUMAN_DATA','makehuman/makehuman/data')+'/'
def load():
    V=[];F=[];g=None;UV=[];FU=[]
    for l in open(D+'3dobjs/base.obj'):
        s=l.split()
        if not s:continue
        if s[0]=='v':V.append([float(x) for x in s[1:4]])
        elif s[0]=='vt':UV.append([float(x) for x in s[1:3]])
        elif s[0]=='g':g=s[1]
        elif s[0]=='f':
            F.append((g,[int(p.split('/')[0])-1 for p in s[1:]]));FU.append([int(p.split('/')[1])-1 for p in s[1:]])
    V=np.array(V)
    def tgt(n,w):
        for l in open(D+'targets/macrodetails/'+n+'.target'):
            if l[0]=='#':continue
            s=l.split()
            if len(s)==4:V[int(s[0])]+=w*np.array([float(x) for x in s[1:]])
    return V,F,np.array(UV),FU,tgt
MERGE={}
def keep(b):
    s=b[-2:] if b[-2:] in('.L','.R') else ''
    n=b[:-2] if s else b
    if n in('upperarm02',):return 'upperarm01'+s
    if n in('lowerarm02',):return 'lowerarm01'+s
    if n=='upperleg02':return 'upperleg01'+s
    if n=='lowerleg02':return 'lowerleg01'+s
    if n.startswith('toe'):return 'foot'+s
    if n.startswith('metacarpal'):return 'wrist'+s
    if n.startswith('pelvis'):return 'root'
    if n=='breast':return 'spine02'
    if n in('neck02','neck03'):return 'neck01'
    if n in('root','spine01','spine02','spine03','spine04','spine05','neck01','head') or n.startswith(('finger','clavicle','shoulder01','upper','lower','wrist','foot')):return b
    return 'head'
def build(muscle=1.0,race=(.35,.35,.3)):
    V,F,UV,FU,tgt=load()
    for n,w in zip(('african','asian','caucasian'),race):tgt(n+'-male-young',w)
    tgt('universal-male-young-maxmuscle-averageweight',muscle)
    if muscle<1:tgt('universal-male-young-averagemuscle-averageweight',1-muscle)
    rig=json.load(open(D+'rigs/default.mhskel'));wt=json.load(open(D+'rigs/default_weights.mhw'))['weights']
    J={k:V[v].mean(0) for k,v in rig['joints'].items()}
    lo=V[[i for g,f in F if g=='body' for i in f]][:,1].min()
    cv=lambda p:np.array([p[0],-p[2],p[1]-lo])*.1
    P=np.stack([V[:,0],-V[:,2],V[:,1]-lo],1)*.1
    bones={}
    for b,d in rig['bones'].items():
        if keep(b)!=b:continue
        p=d['parent']
        while p and keep(p)!=p:p=keep(p) if keep(p)!=b else rig['bones'][p]['parent']
        t=d['tail']
        alt={'upperarm01':'upperarm02','lowerarm01':'lowerarm02','upperleg01':'upperleg02','lowerleg01':'lowerleg02','neck01':'neck03'}
        k=b.split('.')[0]
        if k in alt:t=rig['bones'][b.replace(k,alt[k])]['tail']
        bones[b]=(cv(J[d['head']]),cv(J[t]),p)
    W={}
    for b,l in wt.items():
        k=keep(b)
        for i,w in l:W.setdefault(i,{});W[i][k]=W[i].get(k,0)+w
    return P,F,UV,FU,bones,W
def armature(bones):
    a=bpy.data.armatures.new('rig');o=bpy.data.objects.new('rig',a);bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active=o;bpy.ops.object.mode_set(mode='EDIT')
    for b,(h,t,p) in bones.items():
        e=a.edit_bones.new(b);e.head=h;e.tail=t
    for b,(h,t,p) in bones.items():
        if p:a.edit_bones[b].parent=a.edit_bones[p]
    bpy.ops.object.mode_set(mode='OBJECT');return o
def meshobj(name,verts,faces,weights=None,rig=None,uvs=None):
    m=bpy.data.meshes.new(name);m.from_pydata([tuple(v) for v in verts],[],faces);m.update()
    o=bpy.data.objects.new(name,m);bpy.context.collection.objects.link(o)
    if uvs is not None:
        l=m.uv_layers.new(name='UVMap');l.data.foreach_set('uv',np.asarray(uvs,dtype=np.float32).ravel())
    if weights:setw(o,weights)
    if rig:o.parent=rig;md=o.modifiers.new('A','ARMATURE');md.object=rig
    m.polygons.foreach_set('use_smooth',[True]*len(m.polygons));return o
def setw(o,weights):
    g={}
    for i,d in enumerate(weights):
        for b,w in d.items():
            if w<.004:continue
            if b not in g:g[b]=o.vertex_groups.new(name=b)
            g[b].add([i],w,'REPLACE')
def part(P,F,W,groups,FU=None,UV=None):
    fs=[f for g,f in F if g in groups];ids=sorted({i for f in fs for i in f});m={i:k for k,i in enumerate(ids)}
    uv=None
    if UV is not None:uv=[UV[j] for (g,f),fu in zip(F,FU) if g in groups for j in fu]
    return P[ids],[[m[i] for i in f] for f in fs],[W.get(i,{'root':1}) for i in ids],uv
def mat(name,col,rough=.6,metal=0):
    m=bpy.data.materials.get(name)
    if m:return m
    m=bpy.data.materials.new(name);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=(*col,1);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal;m.diffuse_color=(*col,1);return m
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def preview(path,loc,look,w=700,h=800,lens=50):
    s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=12;s.cycles.use_denoising=False;s.render.resolution_x=w;s.render.resolution_y=h
    c=bpy.data.cameras.new('c');c.lens=lens;o=bpy.data.objects.new('c',c);s.collection.objects.link(o);o.location=loc
    o.rotation_euler=(Vector(look)-Vector(loc)).to_track_quat('-Z','Y').to_euler();s.camera=o
    if not s.world:
        s.world=bpy.data.worlds.new('w');s.world.use_nodes=True;s.world.node_tree.nodes['Background'].inputs[0].default_value=(.35,.4,.5,1)
        l=bpy.data.lights.new('s','SUN');l.energy=3;l.angle=.05;lo=bpy.data.objects.new('s',l);lo.rotation_euler=(.9,.3,.7);s.collection.objects.link(lo)
    s.render.filepath=path;bpy.ops.render.render(write_still=True)
