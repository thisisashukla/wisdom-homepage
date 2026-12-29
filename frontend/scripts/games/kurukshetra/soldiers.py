from dress import *
import os,logging;logging.disable(50)
C=dict(skin=(.30,.16,.09),cloth=(.42,.10,.07),armor=(.16,.10,.06),metal=(.42,.30,.14),wood=(.12,.07,.04),dark=(.03,.02,.02),steel=(.35,.34,.33),fl=(.6,.55,.45))
def paint(o,c):o['c']=C[c];return o
def soldier(kind,pose):
    reset();P,F,UV,FU,B,W=build(.6);rig=armature(B)
    v,f,w,_=part(P,F,W,['body']);body=meshobj('b',v,f,w,rig);O=[paint(body,'skin')]
    v,f,w,_=part(P,F,W,['helper-skirt']);sk=meshobj('s',v,f,w,rig)
    bm=bmesh.new();bm.from_mesh(sk.data);bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=(0,0,.52),plane_no=(0,0,-1),clear_outer=True);bmesh.ops.subdivide_edges(bm,edges=bm.edges[:],cuts=1,use_grid_fill=True);bm.normal_update()
    for x,n in [(x,x.normal.copy()) for x in bm.verts]:x.co+=n*(.012+.012*math.sin(math.atan2(x.co.y,x.co.x)*16))
    bm.to_mesh(sk.data);bm.free();O.append(paint(sk,'cloth'))
    pl=[((0,0,1.47),(0,.25,1)),((0,0,.93),(0,0,-1)),((.17,0,1.36),(1,0,.28)),((-.17,0,1.36),(-1,0,.28))]
    O.append(paint(carve(body,pl,inflate=.018,solid=.01,name='cu'),'armor'))
    O.append(paint(slab(sk,(0,0,.94),(0,0,1),.05,inflate=.02,solid=.01,name='be'),'metal'))
    m=mat('x',(1,1,1))
    pr=[(.1,-.02),(.112,0),(.112,.03),(.1,.07),(.07,.12),(.02,.15),(.012,.2),(.001,.24)] if kind!='archer' else [(.09,-.02),(.122,.01),(.125,.05),(.1,.1),(.05,.125),(.001,.13)]
    hv,hf=lathe(pr,14);O.append(paint(rigid('he',(rot(hv,'X',-.1)+np.array([0,-.03,1.655]),hf),'head',rig,m),'metal' if kind!='archer' else 'cloth'))
    for sd in(1,-1):
        b='L' if sd>0 else 'R';h,t,_=B['upperarm01.'+b];h=Vector(h);t=Vector(t);ax=t-h
        O.append(paint(carve(body,[(h+ax*.35,ax),((sd*.13,0,0),(-sd,0,0)),((0,0,1.33),(0,0,-1))],inflate=.03,solid=.01,name='p'+b),'metal'))
        h,t,_=B['lowerarm01.'+b];h=Vector(h);t=Vector(t);O.append(paint(slab(body,h+(t-h)*.7,t-h,.12,side=sd,inflate=.01,solid=.006,name='g'+b),'armor'))
        h,t,_=B['lowerleg01.'+b];h=Vector(h);t=Vector(t)
        O.append(paint(carve(body,[(h+(t-h)*.95,t-h),(h+(t-h)*.15,h-t),((0,0,0),(-sd,0,0)),((0,0,.6),(0,0,1))],inflate=.012,solid=.008,name='l'+b),'armor'))
    hv,hf,hw,_=part(P,F,W,['helper-hair'])
    ho=meshobj('ha',hv,hf,hw,rig);ho=O.append(paint(carve(ho,[((0,0,1.38),(0,0,-1)),((0,-.03,0),(0,-1,0))],name='ha2'),'dark'));bpy.data.objects.remove(bpy.data.objects['ha'])
    pb=rig.pose.bones;up=lambda:bpy.context.view_layer.update()
    def turn(b,R):
        M=pb[b].matrix.copy();T=M.translation.copy();pb[b].matrix=Matrix.Translation(T)@(R.to_matrix().to_4x4())@M.to_3x3().to_4x4();up()
    def aim(b,d):
        cur=(pb[b].matrix.to_3x3()@Vector((0,1,0))).normalized();turn(b,cur.rotation_difference(Vector(d).normalized()))
    def ik(a,b,tgt,pole,L=None):
        A=pb[a].matrix.translation.copy();l1=(Vector(B[a][1])-Vector(B[a][0])).length;l2=(Vector(B[b][1])-Vector(B[b][0])).length
        l1=(Vector(B[b][0])-Vector(B[a][0])).length
        T=Vector(tgt);d=T-A;D=min(d.length,(l1+l2)*.998);u=d.normalized();c=(l1*l1+D*D-l2*l2)/(2*l1*D);c=max(-1,min(1,c))
        p=Vector(pole);p=(p-u*p.dot(u)).normalized();e=A+u*l1*c+p*l1*math.sqrt(1-c*c);aim(a,e-A);aim(b,A+u*D-e)
    def curl(s,amt=1.15):
        for f in range(1,6):
            for j in range(1,4):
                b=f'finger{f}-{j}.{s}'
                k=(pb[f'finger2-1.{s}'].matrix.translation-pb[f'finger5-1.{s}'].matrix.translation).normalized()
                turn(b,Quaternion(k,(amt if f>1 else .4)*(1 if s=='R' else -1)))
    Y=lambda b,a:turn(b,Quaternion((0,0,1),a))
    X=lambda b,a:turn(b,Quaternion((1,0,0),a))
    hand=lambda s:pb['wrist.'+s].matrix.translation.copy()
    ex=[]
    if kind=='archer':
        # faces -y; left side leads
        run=pose.startswith('run')
        if run:
            X('spine04',.2)
            for s,o in(('L',0),('R',.5)):
                a=2*math.pi*(int(pose[3:])/8+o);t=(.09 if s=='L' else -.09,-.42*math.cos(a)+.05,.09+max(0,-math.sin(a))*.42);ik('upperleg01.'+s,'lowerleg01.'+s,t,(0,-1,.1));aim('foot.'+s,(0,-1,-.5))
        else:Y('root',-1.05);Y('spine03',-.2);Y('neck01',.55);Y('head',.65);up()
        if not run:
          for s,t in(('L',(.02,-.33,.09)),('R',(-.12,.30,.09))):ik('upperleg01.'+s,'lowerleg01.'+s,t,(.35 if s=='L' else -.6,-1,0));aim('foot.'+s,(-.3 if s=='R' else 0,-1,-.45))
        if pose=='idle':L=(.16,-.42,1.08);R=(-.18,-.2,1.05)
        elif run:L=(.3,-.4,1.12);R=(-.28,-.3,1.12)
        elif pose=='raise':L=(.10,-.62,1.32);R=(-.02,-.42,1.32)
        elif pose=='draw':L=(.06,-.72,1.5);R=(-.06,.02,1.5)
        else:L=(.06,-.72,1.5);R=(-.16,.3,1.46)
        ik('upperarm01.L','lowerarm01.L',L,(.5,0,-1));ik('upperarm01.R','lowerarm01.R',R,(-.4,.6,.1) if pose in('draw','loose') else (-1,.5,-.5))
        aim('wrist.L',(0,-1,0));curl('L');curl('R')
        c=hand('L')+Vector((0,-.07,0));tilt=.25 if pose in('draw','loose') else(.6 if pose=='raise' else 1.0);dep=.36 if pose=='draw' else .2;N=14
        cp=[]
        for i in range(N+1):
            q=-1+2*i/N;z=q*(.72 if pose=='draw' else .78);y=dep*abs(q)**1.7-.05*max(0,abs(q)-.85)/.15;cp.append(c+Matrix.Rotation(tilt,3,'Y')@Vector((0,y,z)))
        ex.append(paint(meshobj('bow',*tube(cp,[.009+.012*(1-abs(-1+2*i/N)) for i in range(N+1)],5)),'wood'))
        sp=hand('R')+Vector((0,-.06,0)) if pose=='draw' else (cp[1]+cp[-2])/2
        ex.append(paint(meshobj('str',*tube([cp[1],sp,cp[-2]],.003,3)),'fl'))
        if pose=='draw':ex.append(paint(meshobj('arr',*tube([sp,c+Vector((0,-.12,0))],.006,4)),'wood'))
        q=lathe([(.001,0),(.05,0),(.06,.5),(.001,.5)],8);ex2=rigid('q',(rot(q[0],'Y',-.4)+np.array([.12,.17,1.0]),q[1]),'spine01',rig,m);O.append(paint(ex2,'armor'))
    else:
        ph=int(pose[3:])/8 if pose.startswith('run') else None;X('spine04',.22 if ph is not None else .05);X('neck01',-.15)
        for s,o in(('L',0),('R',.5)):
            if ph is None:t=(.13 if s=='L' else -.14,-.22 if s=='L' else .22,.08)
            else:
                a=2*math.pi*(ph+o);t=(.09 if s=='L' else -.09,-.42*math.cos(a)+.05,.09+max(0,-math.sin(a))*.42)
            ik('upperleg01.'+s,'lowerleg01.'+s,t,(0,-1,.1));aim('foot.'+s,(0,-1,-.5))
        ik('upperarm01.L','lowerarm01.L',(.12,-.42,1.2),(1,.2,-.6));ik('upperarm01.R','lowerarm01.R',(-.34,-.12,1.28),(-.6,.8,-.5));curl('L');curl('R')
        s=lathe([(.001,.07),(.05,.065),(.07,.04),(.2,.025),(.3,-.01),(.315,-.012),(.31,-.03),(.2,.0),(.001,.02)],20);sv=rot(s[0],'X',math.pi/2)
        c=hand('L');ex.append(paint(meshobj('sh',sv+np.array([c.x-.02,c.y-.09,c.z+.02]),s[1]),'metal'))
        c=hand('R')+Vector((0,-.05,-.03));d=Vector((.05,-1,.18 if ph is not None else .9)).normalized();ex.append(paint(meshobj('sp',*tube([c-d*.8,c+d*1.25],.013,5)),'wood'))
        ex.append(paint(meshobj('st',*tube([c+d*1.24,c+d*1.31,c+d*1.52],[.012,.032,.001],4)),'steel'))
    dg=bpy.context.evaluated_depsgraph_get();out=[]
    vs=[];fs=[];cols=[]
    for o in O+ex:
        e=o.evaluated_get(dg).to_mesh();n=len(vs);vs+=[tuple(o.matrix_world@v.co) for v in e.vertices];fs+=[tuple(i+n for i in p.vertices) for p in e.polygons];cols+=[tuple(o['c'])]*len(e.polygons)
    return vs,fs,cols
allo=[]
def emit(name,vs,fs,cols,tris):
    m=bpy.data.meshes.new(name);m.from_pydata(vs,[],fs);o=bpy.data.objects.new(name,m);bpy.context.collection.objects.link(o)
    m.polygons.foreach_set('use_smooth',[True]*len(fs))
    pal=sorted(set(cols));
    for c in pal:m.materials.append(mat('c%.3f_%.3f_%.3f'%c,c))
    m.polygons.foreach_set('material_index',[pal.index(c) for c in cols])
    n=sum(len(f)-2 for f in fs);decim(o,min(1,tris/n))
    a=o.data;ca=a.color_attributes.new('Col','FLOAT_COLOR','CORNER')
    for p in a.polygons:
        c=pal[p.material_index]
        for l in p.loop_indices:
            z=a.vertices[a.loops[l].vertex_index].co.z;s=.55+.45*min(1,max(0,z/1.2));ca.data[l].color=(c[0]*s,c[1]*s,c[2]*s,1)
    a.materials.clear();return o
if __name__=='__main__':
    data=[]
    for k,ps in(('archer',('idle','raise','draw','loose',*['run%d'%i for i in range(8)])),('spear',('stand',*['run%d'%i for i in range(8)]))):
        for p in ps:data.append((k+'_'+p,*soldier(k,p)))
    reset();os_=[]
    for d in data:os_.append(emit(*d,2300))
    os_+=[emit(d[0]+'_far',*d[1:],420) for d in data if d[0] in('archer_idle','spear_stand')]
    export('../game/army.glb');print(os.path.getsize('../game/army.glb'),[(o.name,len(o.data.polygons)) for o in os_])
    for i,o in enumerate(os_):
        o.location.x=i*1.25;m=bpy.data.materials.new('vc');m.use_nodes=True;n=m.node_tree.nodes.new('ShaderNodeVertexColor');n.layer_name='Col';m.node_tree.links.new(n.outputs[0],m.node_tree.nodes['Principled BSDF'].inputs[0]);o.data.materials.append(m)
    preview('/tmp/army.png',(3.5,-11,2.2),(5.6,0,.95),1600,420,38)
