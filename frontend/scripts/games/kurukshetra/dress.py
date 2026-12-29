from human import *
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree
rng=np.random.default_rng(4)
def dup(o,name):
    n=o.copy();n.data=o.data.copy();n.name=name;bpy.context.collection.objects.link(n);n.data.materials.clear();return n
def carve(o,planes,inflate=0,solid=0,name='c',m=None):
    n=dup(o,name);bm=bmesh.new();bm.from_mesh(n.data)
    for co,no in planes:
        bmesh.ops.bisect_plane(bm,geom=bm.verts[:]+bm.edges[:]+bm.faces[:],plane_co=co,plane_no=no,clear_outer=True)
    bm.normal_update()
    ns=[(v,v.normal.copy()) for v in bm.verts]
    for v,k in ns:v.co+=k*inflate
    if solid:
        bm.normal_update()
        be=[e for e in bm.edges if e.is_boundary];nn={v:v.normal.copy() for e in be for v in e.verts}
        r=bmesh.ops.extrude_edge_only(bm,edges=be);nv=[g for g in r['geom'] if isinstance(g,bmesh.types.BMVert)]
        kd=KDTree(len(nn));L=list(nn.items())
        for i,(v,k) in enumerate(L):kd.insert(v.co,i)
        kd.balance()
        for v in nv:v.co-=L[kd.find(v.co)[1]][1]*(solid+.004)
    bm.to_mesh(n.data);bm.free()
    if m:n.data.materials.append(m)
    n.data.polygons.foreach_set('use_smooth',[True]*len(n.data.polygons));return n
def slab(o,c,ax,w,side=None,**k):
    c=Vector(c);ax=Vector(ax).normalized();p=[(c+ax*w/2,ax),(c-ax*w/2,-ax)]
    if side is not None:p.append((Vector((side*.17,0,0)),Vector((-side,0,0))))
    return carve(o,p,**k)
def lathe(prof,n=40,flute=0,fl=0.0):
    v=[];f=[]
    for j,(r,z) in enumerate(prof):
        for i in range(n):
            a=2*math.pi*i/n;rr=r*(1+fl*abs(math.cos(a*flute/2)) if flute else 1)
            v.append((rr*math.cos(a),rr*math.sin(a),z))
    for j in range(len(prof)-1):
        for i in range(n):f.append((j*n+i,j*n+(i+1)%n,(j+1)*n+(i+1)%n,(j+1)*n+i))
    return np.array(v),f
def tube(pts,r,n=6):
    pts=[Vector(p) for p in pts];v=[];f=[]
    for i,p in enumerate(pts):
        t=(pts[min(i+1,len(pts)-1)]-pts[max(i-1,0)]).normalized();a=t.orthogonal().normalized();b=t.cross(a)
        rr=r[i] if hasattr(r,'__len__') else r
        for k in range(n):
            q=2*math.pi*k/n;v.append(p+a*math.cos(q)*rr+b*math.sin(q)*rr)
    for i in range(len(pts)-1):
        for k in range(n):f.append((i*n+k,i*n+(k+1)%n,(i+1)*n+(k+1)%n,(i+1)*n+k))
    return np.array([tuple(x) for x in v]),f
def sph(c,r,seg=8):
    pr=[(max(1e-4,r*math.sin(t)),-r*math.cos(t)) for t in np.linspace(0,math.pi,seg//2+1)]
    v,f=lathe(pr,seg);return v+np.array(c),f
def cat(parts):
    V=[];F=[];n=0
    for v,f in parts:V.append(v);F+=[tuple(i+n for i in q) for q in f];n+=len(v)
    return np.concatenate(V),F
def rot(v,ax,ang,c=(0,0,0)):
    R=np.array(Matrix.Rotation(ang,3,ax));return (v-np.array(c))@R.T+np.array(c)
def rigid(name,vf,bone,rig,m):
    v,f=vf;o=meshobj(name,v,f,[{bone:1}]*len(v),rig);o.data.materials.append(m);return o
def cyluv(o,su=6,sv=6):
    m=o.data;l=m.uv_layers.new(name='UVMap') if not m.uv_layers else m.uv_layers[0]
    for p in m.polygons:
        a=[math.atan2(m.vertices[i].co.y,m.vertices[i].co.x) for i in p.vertices]
        for li,x in zip(p.loop_indices,a):
            if x-a[0]>math.pi:x-=2*math.pi
            if x-a[0]<-math.pi:x+=2*math.pi
            l.data[li].uv=(x/(2*math.pi)*su,m.vertices[m.loops[li].vertex_index].co.z*sv)
def ao(objs,rays=40,dist=.35):
    vs=[];fs=[];n=0
    for o in objs:
        vs+=[v.co.copy() for v in o.data.vertices];fs+=[[i+n for i in p.vertices] for p in o.data.polygons];n=len(vs)
    t=BVHTree.FromPolygons(vs,fs);D=rng.normal(size=(rays,3));D/=np.linalg.norm(D,axis=1)[:,None];D=[Vector(d) for d in D]
    for o in objs:
        c=o.data.color_attributes.new('Col','FLOAT_COLOR','POINT');buf=[]
        for v in o.data.vertices:
            h=k=0;p=v.co+v.normal*.004
            for d in D:
                q=d.dot(v.normal)
                if q<=.05:continue
                k+=q;r=t.ray_cast(p,d,dist)
                if r[0] is not None:h+=q*(1-r[3]/dist*.6)
            a=max(.12,1-1.05*h/max(k,1e-6));buf+=[a,a,a,1]
        c.data.foreach_set('color',buf)
def hero(kind,muscle,hairlen=1.12,hairn=420):
    P,F,UV,FU,B,W=build(muscle);rig=armature(B)
    skin=mat('skin',(.45,.25,.15),.5);gold=mat('gold',(.9,.6,.2),.3,1);arm=mat('armor',(.35,.2,.12),.45,.6);cloth=mat('cloth',(.75,.7,.6),.9);hairm=mat('hair',(.02,.015,.01),.5);gem=mat('gem',(.5,.02,.03),.15);lea=mat('leather',(.2,.1,.05),.7)
    v,f,w,uv=part(P,F,W,['body']);body=meshobj('body',v,f,w,rig,uv);body.data.materials.append(skin);O=[body]
    v,f,w,_=part(P,F,W,['helper-l-eye','helper-r-eye']);e=meshobj('eyes',v,f,w,rig);e.data.materials.append(mat('eye',(.6,.6,.6),.2));O.append(e)
    # dhoti
    v,f,w,_=part(P,F,W,['helper-skirt']);sk=meshobj('dhoti',v,f,w,rig);bm=bmesh.new();bm.from_mesh(sk.data)
    bmesh.ops.subdivide_edges(bm,edges=bm.edges[:],cuts=2,use_grid_fill=True,smooth=.3);bm.normal_update()
    zt=max(x.co.z for x in bm.verts);bm.to_mesh(sk.data);plain=dup(sk,'plain')
    for x,n in [(x,x.normal.copy()) for x in bm.verts]:
        a=math.atan2(x.co.y,x.co.x);h=max(0,min(1,(zt-x.co.z)/.5))
        x.co+=n*(.012+(.4+.6*h)*(.010*math.sin(a*34+3*math.sin(a*5))+.008*math.sin(a*13+x.co.z*4)))
    bm.to_mesh(sk.data);bm.free();sk.data.materials.append(cloth);O.append(sk)
    O.append(slab(plain,(0,0,zt-.045),(0,0,1),.045,inflate=.034,solid=.02,name='belt',m=gold))
    O.append(slab(plain,(0,0,zt-.09),(0,0,1),.05,inflate=.03,solid=.02,name='belt2',m=lea))
    bpy.data.objects.remove(plain)
    O.append(slab(sk,(0,0,.40),(0,0,1),.05,inflate=.002,solid=.002,name='hem',m=gold))
    if kind=='arjuna':
        s=1
        pl=[((0,0,1.475),(0,.25,1)),((0,0,.955),(0,0,-1)),((.178,0,1.36),(1,0,.28)),((-.178,0,1.36),(-1,0,.28))]
        cu=carve(body,pl,inflate=.016,solid=.007,name='cuirass',m=arm);cyluv(cu,14,16);O.append(cu)
        for i,z in enumerate((.975,1.06,1.3)):
            O.append(carve(cu,[((0,0,z+.012),(0,0,1)),((0,0,z-.012),(0,0,-1))],inflate=.005,solid=.004,name='trim%d'%i,m=gold))
        O.append(carve(cu,[((0,0,1.455),(0,-.25,-1))],inflate=.006,solid=.005,name='collar',m=gold))
        for sd in(1,-1):
            b='L' if sd>0 else 'R';h,t,_=B['upperarm01.'+b];h=Vector(h);t=Vector(t);ax=(t-h).normalized()
            for i in range(4):
                c=h+ax*(.0+.045*i)
                pc=carve(body,[(c+ax*.032,ax),(c-ax*.03,-ax),((sd*.13,0,0),(-sd,0,0)),(c-Vector((0,0,.035)),(sd*-.4,0,-1))],inflate=.032-.004*i,solid=.005,name=f'paul{b}{i}',m=arm if i%2 else gold);cyluv(pc,8,16);O.append(pc)
    for sd in(1,-1):
        b='L' if sd>0 else 'R'
        h,t,_=B['upperarm01.'+b];h=Vector(h);t=Vector(t);ax=t-h
        O.append(slab(body,h+ax*.72,ax,.022,side=sd,inflate=.007,solid=.006,name='arml'+b,m=gold))
        h,t,_=B['lowerarm01.'+b];h=Vector(h);t=Vector(t);ax=t-h
        if kind=='arjuna':O.append(slab(body,h+ax*.68,ax,.125,side=sd,inflate=.007,solid=.004,name='brac'+b,m=lea))
        for q in((.42,.94) if kind=='arjuna' else(.88,.96)):O.append(slab(body,h+ax*q,ax,.016,side=sd,inflate=.011,solid=.005,name=f'br{b}{q}',m=gold))
    # necklaces
    tb=BVHTree.FromPolygons([x.co for x in body.data.vertices],[p.vertices for p in body.data.polygons])
    def drape(r,drop,z0,rad,off,m,nm,beads=60):
        ps=[]
        for i in range(beads):
            a=2*math.pi*i/beads;x=math.sin(a)*r;y=-math.cos(a)*r*.75-.01;fr=max(0,math.cos(a));z=z0-drop*fr**1.5
            q=tb.find_nearest(Vector((x,y*1.0-(0.05*fr),z)));p=q[0]+q[1]*(off+rad);ps.append(sph(p,rad,8))
        v,f=cat(ps);O.append(rigid(nm,(v,f),'spine01',rig,m))
    drape(.085,.08,1.475,.008,.003 if kind!='arjuna' else .02,gold,'neck1')
    if kind!='arjuna':drape(.13,.34,1.45,.013,.004,mat('garland',(.85,.35,.04),.8),'garland',90)
    # hair ribbons
    hv,hf,hw,_=part(P,F,W,['helper-hair']);ht=BVHTree.FromPolygons([Vector(x) for x in hv],hf);kd=KDTree(len(hv))
    for i,x in enumerate(hv):kd.insert(x,i)
    kd.balance();V=[];FF=[];WW=[]
    cx,cy=0,-.02
    for s in range(hairn):
        a=rng.uniform(-2.0,2.0);lay=rng.uniform(-.018,.014);zend=hairlen+rng.uniform(-.07,.09)+.05*abs(a);wd=rng.uniform(.006,.013);ph=rng.uniform(0,6);am=rng.uniform(.002,.009);n0=len(V);K=16
        dr=Vector((math.sin(a),math.cos(a),0))
        for k in range(K):
            t=k/(K-1);z=1.735+(zend-1.735)*t
            h=ht.ray_cast(Vector((cx,cy,z))+dr*.6,-dr,.6)
            r=(.6-h[3]) if h[0] is not None else (.1 if k==0 else r)
            if k and abs(r-pr)>.03:r=pr+.03*np.sign(r-pr)
            pr=r
            if z>1.67:r=min(r,.082)
            p=Vector((cx,cy,z))+dr*(r+lay)+Vector((dr.y,-dr.x,0))*am*math.sin(ph+t*9)
            wv=wd*(1-t**3*.9);sd=Vector((dr.y,-dr.x,0))*wv+dr*wv*rng.uniform(-.2,.2)
            V+= [p-sd,p+sd];w=hw[kd.find(p)[1]] if z<1.5 else {'head':1};WW+=[w,w]
            if k:FF.append((n0+2*k-2,n0+2*k-1,n0+2*k+1,n0+2*k))
    uvs=[]
    for s in range(hairn):
        u=rng.uniform()
        for k in range(1,16):
            uvs+=[(u,(k-1)/15),(u+.06,(k-1)/15),(u+.06,k/15),(u,k/15)]
    h=meshobj('hair',[tuple(x) for x in V],FF,WW,rig,uvs);h.data.materials.append(hairm);O.append(h)
    O.append(carve(body,[((0,.0,1.655),(0,-.55,-1)),((0,0,1.69),(0,0,1))],inflate=.010,name='cap',m=hairm))
    # crown
    H=.95 if kind=='arjuna' else .8
    pr=[(.108,0),(.116,.004),(.116,.022),(.108,.028),(.106,.055),(.114,.062),(.112,.074),(.102,.08),(.098,.12),(.104,.127),(.1,.139),(.088,.145),(.078,.18),(.084,.187),(.079,.198),(.062,.205),(.046,.238),(.05,.245),(.043,.254),(.022,.262),(.012,.28),(.018,.29),(.012,.302),(.001,.315)]
    pr=[(r,z*H) for r,z in pr];cv,cf=lathe(pr,72,12,.045);cv[:,1]*=1.14
    ps=[(cv,cf)]
    for ring,(z,r,n,sz) in enumerate(((.013,.119,28,.0055),(.068,.117,24,.005),(.133,.105,20,.0045))):
        for i in range(n):
            q=2*math.pi*i/n;ps.append(sph((r*math.cos(q),r*1.14*math.sin(q),z*H),sz,6))
    gems=[sph((.108*math.cos(q),.108*1.14*math.sin(q),.042*H),.010,10) for q in np.linspace(0,2*math.pi,12,endpoint=False)]+[sph((.098*math.cos(q),.098*1.14*math.sin(q),.1*H),.008,10) for q in np.linspace(.26,2*math.pi+.26,12,endpoint=False)]
    # crown leaves
    for q in np.linspace(0,2*math.pi,12,endpoint=False):
        w=.022;leaf=np.array([(-w,0,.02),(w,0,.02),(w*1.1,.008,.06),(-w*1.1,.008,.06),(0,.016,.105)]);lf=[(0,1,2,3),(3,2,4)]
        leaf[:,1]=-leaf[:,1]-.112;leaf=rot(leaf,'Z',q);leaf[:,1]*=1.12;ps.append((leaf,lf))
    def place(vf):
        v,f=vf;v=v*np.array([.97,.97,.8]);v=rot(v,'X',-.10);return v+np.array([0,-.028,1.655]),f
    O.append(rigid('crown',place(cat(ps)),'head',rig,gold));O.append(rigid('gems',place(cat(gems)),'head',rig,gem))
    for sd in(1,-1):O.append(rigid('ear%d'%sd,cat([sph((sd*.083,-.03,1.585),.011),sph((sd*.084,-.03,1.562),.015,10)]),'head',rig,gold))
    if kind=='arjuna':
        # quiver
        pr=[(.001,0),(.045,0),(.05,.02),(.047,.03),(.052,.2),(.058,.4),(.066,.405),(.066,.43),(.058,.435),(.054,.43),(.05,.36)]
        qv=lathe(pr,28);rg=[lathe([(.051+.004*k,.0),(.056+.004*k,.003),(.056+.004*k,.017),(.051+.004*k,.02)],28) for k in range(3)]
        def qp(vf):
            v,f=vf;v=rot(v,'Y',-.42);v=rot(v,'X',.10);return v+np.array([.13,.185,1.02]),f
        O.append(rigid('quiver',qp(qv),'spine01',rig,lea));O.append(rigid('qrings',qp(cat([(r[0]+np.array([0,0,z]),r[1]) for r,z in zip(rg,(.06,.2,.32))]+[(lathe([(.056,.4),(.071,.402),(.071,.433),(.056,.436)],28))])),'spine01',rig,gold))
        sh=[];fl=[]
        for i in range(14):
            q=i*2.4;r=.012*math.sqrt(i);x,y=r*math.cos(q),r*math.sin(q);z=.56+rng.uniform(0,.06);sh.append(tube([(x,y,.3),(x*1.5,y*1.5,z)],.0035,5))
            for k in range(3):
                g=k*2.094+q;dx,dy=math.cos(g),math.sin(g);x2,y2=x*1.5,y*1.5
                fl.append((np.array([(x2,y2,z-.10),(x2+dx*.018,y2+dy*.018,z-.085),(x2+dx*.018,y2+dy*.018,z-.02),(x2,y2,z-.01)]),[(0,1,2,3)]))
        O.append(rigid('qarrows',qp(cat(sh)),'spine01',rig,mat('wood',(.35,.2,.1),.6)));O.append(rigid('qfletch',qp(cat(fl)),'spine01',rig,mat('feather',(.8,.75,.65),.9)))
        st=[]
        for i in range(24):
            t=i/23;p=Vector((-.17+.36*t,.3,1.42-.36*t));h=tb.ray_cast(p,Vector((0,-1,0)))
            if h[0]:st.append((p.x,h[0].y+.03,p.z))
        O.append(rigid('strap',tube(st,.012,6),'spine01',rig,lea))
    else:
        ps=[]
        fv=[];ff=[]
        for i in range(14):
            t=i/13;ww=.004+.034*math.sin(math.pi*min(1,t*.62+.05))**2.2 if t>.35 else .003;p=(.07+.09*t,-.06-.03*t*t,.08+.2*t);fv+=[(p[0]-ww,p[1],p[2]),(p[0]+ww,p[1],p[2])]
            if i:ff.append((2*i-2,2*i-1,2*i+1,2*i))
        o=rigid('peacock',place((np.array(fv),ff)),'head',rig,mat('peacock',(.02,.25,.2),.4));l=o.data.uv_layers.new(name='UVMap')
        for pi,p in enumerate(o.data.polygons):
            for li,(u,k) in zip(p.loop_indices,((0,pi),(1,pi),(1,pi+1),(0,pi+1))):l.data[li].uv=(u,k/13)
        O.append(o)
    return rig,O,B
def decim(o,r):
    bpy.context.view_layer.objects.active=o;m=o.modifiers.new('d','DECIMATE');m.ratio=r
    while o.modifiers[0].name!='d':bpy.ops.object.modifier_move_up(modifier='d')
    bpy.ops.object.modifier_apply(modifier='d')
def export(path,**k):
    a=dict(filepath=path,export_format='GLB',export_yup=True,export_animations=False,export_vertex_color='ACTIVE',export_all_vertex_colors=False,export_active_vertex_color_when_no_material=True,export_materials='EXPORT',export_skins=True,export_def_bones=False,export_influence_nb=4,export_tangents=False);a.update(k);bpy.ops.export_scene.gltf(**a)
