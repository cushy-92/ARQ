"""ARQ authored furniture. Blender 4.3 --background --factory-startup --python pipeline/atelier.py
Local coordinates in metres (width, towards viewer, height). Export glTF +Y up, +Z front."""
import bpy as b, bmesh, os, math
from math import pi,sin,cos,exp,copysign
from mathutils import Vector
D=os.environ.get('ARQ_RAW','/tmp/raw8')
os.makedirs(D,exist_ok=True)
b.ops.wm.read_factory_settings(use_empty=True)
mats={}
def mat(name,hexcolor,r=.63,m=0,emit=0):
 a=b.data.materials.new(name)
 a.use_nodes=True
 p=a.node_tree.nodes.get('Principled BSDF')
 col=[(int(hexcolor[i:i+2],16)/255)**2.2 for i in [0,2,4]]+[1]
 p.inputs['Base Color'].default_value=col
 p.inputs['Roughness'].default_value=r
 p.inputs['Metallic'].default_value=m
 if emit:
  p.inputs['Emission Color'].default_value=col
  p.inputs['Emission Strength'].default_value=emit
 mats[name]=a
 return name
oak=mat('walnut','754327',.44)
brass=mat('brass','c59551',.29,.79)
iron=mat('ink','272320',.36,.45)
steel=mat('steel','a39888',.24,.84)
dark=mat('smoke','151614',.15)
milk=mat('porcelain','f7f4e9',.22)
stone=mat('travertine','efdfc5',.45)
light=mat('glow','ffe1ab',.66,0,.94)
linen=mat('linen','f7f2e7',.98)
umber=mat('linen-rust','965438',.96)
olive=mat('linen-sage','66634b',.96)
sand=mat('linen-flax','d2b799',.98)
seam=mat('cord','a48464',.94)
A=(-1,1)
def obj(o,m):
 o.name='GEO-'+m
 o.data.materials.append(mats[m])
 return o
def mesh(name,verts,faces,smooth=True):
 d=b.data.meshes.new('Mesh-'+name)
 d.from_pydata([(x,-y,z) for x,y,z in verts],[],faces)
 bm=bmesh.new()
 bm.from_mesh(d)
 bmesh.ops.remove_doubles(bm,verts=bm.verts[:],dist=.00001)
 bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
 bm.to_mesh(d);bm.free()
 o=b.data.objects.new('GEO',d)
 b.context.collection.objects.link(o)
 for poly in d.polygons:poly.use_smooth=smooth
 uv=d.uv_layers.new()
 for f in d.polygons:
  axis=max(range(3),key=lambda j:abs(f.normal[j]))
  for i in f.loop_indices:
   x,y,z=d.vertices[d.loops[i].vertex_index].co
   uv.data[i].uv=(y if axis==0 else x,y if axis==2 else z)
 return obj(o,name)
def panel(m,x,y,z,w,d,h,r=.005):
 b.ops.mesh.primitive_cube_add(size=1,location=(x,-y,z))
 o=obj(b.context.object,m)
 for v in o.data.vertices:
  v.co.x*=w;v.co.y*=d;v.co.z*=h
 mod=o.modifiers.new('Edge break','BEVEL');mod.width=min(r,w*.47,d*.47,h*.47);mod.segments=3;mod.harden_normals=True
 o.modifiers.new('Face normals','WEIGHTED_NORMAL')
 return o
def path(m,pts,r=.005,loop=False):
 c=b.data.curves.new('Welt','CURVE');c.dimensions='3D';c.bevel_depth=r;c.bevel_resolution=1;c.use_fill_caps=True
 s=c.splines.new('POLY');s.points.add(len(pts)-1);s.use_cyclic_u=loop
 for v,(x,y,z) in zip(s.points,pts):v.co=x,-y,z,1
 o=b.data.objects.new('GEO-Welt',c);b.context.collection.objects.link(o)
 return obj(o,m)
def sp(t,e):return copysign(abs(t)**e,t)
def rings(m,fn,n,k,closed=True):
 pts=[fn(i*2*pi/n,j/k) for j in range(k+1) for i in range(n)]
 faces=[(q,q-i+(i+1)%n,q-i+(i+1)%n+n,q+n) for j in range(k) for i in range(n) for q in [j*n+i]]
 if closed:faces.extend([tuple(range(n)),tuple(range(n*k,n*(k+1)))])
 return mesh(m,pts,faces)
def turn(m,x,y,profile,n=36,ratio=1,power=1):
 def f(a,t):
  r,z=profile[round(t*(len(profile)-1))]
  return x+r*sp(cos(a),power),y+r*ratio*sp(sin(a),power),z
 return rings(m,f,n,len(profile)-1)
def soft(m,x,y,z,w,d,h,tilt=0,yaw=0,roll=0,power=.35,piping=False,wr=.003):
 def f(a,t):
  phi=(t-.5)*pi
  R=sp(cos(phi),power)
  u=R*sp(cos(a),power);v=R*sp(sin(a),power);q=sp(sin(phi),power)
  fold=wr*(sin(18*a+q*4)+.48*sin(27*a-6*q))*R*(.15+abs(q)**3)
  X=u*(w*.5+fold);Y=v*(d*.5+fold);Z=q*(h*.5+fold*.48)
  if power>.45:
   Y-=d*.11*exp(-16*u*u)*abs(q)**4
   Z-=h*.082*(1-u*u)*max(0,q)**3
  Y,Z=Y*cos(tilt)-Z*sin(tilt),Z*cos(tilt)+Y*sin(tilt)
  X,Z=X*cos(roll)-Z*sin(roll),Z*cos(roll)+X*sin(roll)
  return x+X*cos(yaw)-Y*sin(yaw),y+X*sin(yaw)+Y*cos(yaw),z+Z
 rings(m,f,48,22)
 if piping:
  for t in (.21,.79):path(seam,[f(i*pi/40,t) for i in range(80)],.0035,True)
def export(name):
 b.ops.object.select_all(action='SELECT')
 b.context.view_layer.objects.active=b.context.selected_objects[0]
 b.ops.object.convert(target='MESH')
 objs=list(b.context.scene.objects)
 pts=[o.matrix_world@Vector(v) for o in objs for v in o.bound_box]
 lo,hi=[Vector([op(p[i] for p in pts) for i in range(3)]) for op in [min,max]]
 print('ARQ',name,len(objs),tuple(hi-lo),flush=True)
 b.ops.export_scene.gltf(filepath=os.path.join(D,name+'.glb'),export_format='GLB',export_apply=True,export_yup=True,export_animations=False,export_cameras=False,export_lights=False)
 b.ops.object.select_all(action='SELECT');b.ops.object.delete()
def tint(kind,c):
 return mat('tint-'+kind,c,.91 if kind=='linen' else .43)
def drape(m,x,y,z,w,length,drop,skew,folds):
 # Bend the textile over the upholstered waterfall edge. Add a stitched hem.
 n=64;k=52
 def f(i,j):
  u=i/n-.5;v=j/k
  s=v*length+skew*u+.026*sin(9*u)
  a=max(0,min(s-drop,.141)/.09)
  fall=max(0,s-drop-.141)
  ripple=.013*sin(u*29+v*5)+.008*cos(u*52+v*7)+.004*sin(u*83-7*v)
  return x+u*w+.014*sin(v*9)+fall*u*.16,y+min(s,drop)+(.09+ripple)*sin(a),z-.09*(1-cos(a))-fall+ripple*cos(a)+.008*cos(u*14)+folds*exp(-((s-.084)/.056)**2)
 vs=[f(i,j) for j in range(k+1) for i in range(n+1)]
 fs=[(a,a+n+1,a+n+2,a+1) for j in range(k) for i in range(n) for a in [j*(n+1)+i]]
 o=mesh(m,vs,fs)
 sol=o.modifiers.new('Hem','SOLIDIFY');sol.thickness=.008
 for j in (0,k):path(m,[f(i,j) for i in range(n+1)],.006)
 for i in (0,n):path(m,[f(i,j) for j in range(k+1)],.005)
c=tint('linen','d4bea3')
panel(oak,0,0,.085,2.7,.91,.11,.025)
for a in A:
 for y in (-.36,.36):turn(iron,a*1.22,y,[(.039,0),(.045,.07)])
 soft(c,.644*a,0,.21,1.3,1.06,.24,power=.22)
 soft(c,.645*a,.125,.402,1.282,.88,.211,power=.27,piping=True,wr=.004)
 soft(c,.65*a,-.43,.505,1.31,.284,.72,power=.24)
 soft(c,.633*a,-.202,.703,1.253,.3,.548,.225,a*.02,a*.018,.4,True,.009)
 soft(c,1.401*a,0,.394,.252,1.09,.62,power=.26)
 soft(umber if a<0 else sand,1.04*a,.08,.718,.547,.229,.526,.29,.48*a,.24*a,.61,False,.015)
soft(olive,-.621,.19,.61,.58,.21,.267,.37,-.14,.043,.55,False,.012)
drape(linen,.687,-.023,.545,.59,.892,.503,.075,.03)
export('modular')
c=tint('linen','a59a89')
panel(oak,0,0,.09,1.62,1.86,.18)
soft(c,0,0,.249,1.86,2,.29,power=.13)
for i in range(10):soft(c,(i-4.5)*.198,-.994,.64,.197,.16,1.16,power=.25)
soft(linen,0,.04,.47,1.821,1.937,.229,power=.19,piping=True)
for a in A:
 soft(sand,a*.435,-.678,.81,.861,.242,.55,.42,0,.03*a,.49,False,.013)
 soft(linen,a*.416,-.47,.73,.817,.22,.451,.59,.08*a,-a*.03,.5,False,.013)
soft(umber,-.06,-.282,.773,.704,.175,.273,.37,0,.074,.47)
soft(linen,0,.414,.591,1.922,1.302,.248,power=.28)
drape(linen,0,-.214,.735,1.94,1.558,1.223,.022,.088)
drape(olive,0,.431,.783,1.99,1.026,.6,.129,.026)
export('bed')
def tap(x,y,z):
 pts=[(x,y,z),(x,y,z+.23)]
 for j in range(19):
  a=j*pi/18
  pts.append((x,y+.089-.089*cos(a),z+.23+.089*sin(a)))
 path(steel,pts+[(x,y+.178,z+.174)],.011)
 turn(steel,x,y,[(.023,z),(.023,z+.099)])
 path(steel,[(x,y,z+.07),(x+.063,y,z+.07),(x+.063,y,z+.149)],.008)
def vase(x,y,z,h,m):
 turn(m,x,y,[(h*r,z+h*t) for r,t in [(.21,0),(.27,.071),(.313,.37),(.29,.55),(.143,.78),(.114,.94),(.131,1),(.101,1),(.096,.8)]])
def flutes(x,y,z,w,h,n,m):
 for i in range(n):panel(m,x+(i-(n-1)/2)*w/n,y,z,w/n*.89,.021,h,.009)
c=tint('walnut','855438')
panel(iron,0,-.02,.08,3.04,.5,.16)
panel(oak,0,-.015,.484,3.27,.553,.776)
panel(stone,0,-.297,1.467,3.29,.028,1.134)
for i in range(6):
 x=(i-2.5)*.546
 if i==4:
  panel(iron,x,.281,.476,.538,.036,.741)
  panel(dark,x,.306,.422,.48,.025,.413,.023)
  panel(steel,x,.359,.668,.441,.027,.02)
  for a in A:
   panel(steel,x+.2*a,.334,.668,.02,.064,.021)
   path(steel,[(x+.19*a,.29,.776),(x+.19*a,.338,.776)],.03)
  panel(dark,x,.311,.773,.175,.023,.064)
 else:
  for j in range(3):
   panel(c,x,.286,.232+j*.254,.541,.04,.239)
   panel(brass,x,.309,.342+j*.254,.389,.017,.007)
 panel(stone,x,-.113,2.1,.541,.364,.718,.007)
panel(light,0,-.105,1.739,3.228,.029,.009)
# Stone countertop surrounding a recessed undermount basin
for x,w in [(-1.266,.768),(.677,1.946)]:panel(stone,x,0,.891,w,.646,.054)
for y in A:
 panel(stone,-.589,.257*y,.891,.586,.132,.054)
panel(iron,-.589,0,.849,.594,.381,.028)
tap(-.59,-.231,.918)
panel(dark,.819,0,.923,.59,.462,.013)
for a in A:
 for i in A:path(steel,[(.819+.136*a+.086*cos(t*pi/20),.107*i+.086*sin(t*pi/20),.93) for t in range(40)],.0014,True)
for i in range(3):
 panel(oak,1.244+.141*i,-.202,1.06,.185,.022,.286+i*.053,.01).rotation_euler[0]=-.18
vase(-1.32,-.06,.918,.294,sand)
for i in range(6):turn(milk,1.324,.11,[(.072,.924+.018*i),(.107,.966+.018*i),(.099,.967+.018*i),(.07,.933+.018*i)])
export('kitchen')
c=tint('steel','716f69')
panel(iron,0,-.033,1,.658,.577,1.971,.028)
for z,h in ((.364,.615),(1.344,1.32)):
 panel(c,0,.281,z,.662,.084,h,.029)
 path(steel,[(-.262,.315,z-.185),(-.262,.37,z-.185),(-.262,.37,z+.185),(-.262,.315,z+.185)],.012)
panel(dark,.098,.325,1.451,.17,.009,.071)
for i in range(4):panel(light,.046+i*.032,.331,1.45,.013,.004,.004)
export('fridge')
c=tint('linen','d7cbbc')
panel(c,0,0,.009,2.922,2.29,.018,.008)
for a in A:
 for i in range(3):panel(seam,1.292*a+.019*i,0,.019,.009,2.29,.002)
 for j in range(132):
  y=(j-65.5)*.0172
  path(linen,[(1.45*a,y,.009),(a*(1.498+.004*sin(j)),y+.004*cos(j),.004)],.0036)
export('rug')
c=tint('porcelain','aa7853')
turn(c,0,0,[(.067,0),(.086,.015),(.101,.071),(.098,.108),(.076,.148),(.032,.19),(.03,.213)],48)
turn(brass,0,0,[(.031,.208),(.032,.217),(.012,.221),(.012,.354)])
def shade(r,z,h):
 def pleat(a,t):
  w=r*(1-.33*t+.015*cos(a*64))
  return w*cos(a),w*sin(a),z+t*h
 rings(light,pleat,256,1,False)
 for t in (0,1):path(brass,[pleat(j*pi/64,t) for j in range(128)],.0026,True)
shade(.165,.24,.23)
export('lantern')
c=tint('linen','fff0c8')
turn(iron,0,0,[(.171,0),(.172,.028),(.168,.042),(.053,.06),(.022,.082)])
turn(brass,0,0,[(.018,.06),(.012,1.47)])
shade(.225,1.39,.31)
turn(c,0,0,[(.095,1.4),(.136,1.694)])
export('lamp')
c=tint('ceramic','ffffff')
def basin(x,y,z,w,d,h):
 turn(c,x,y,[(r*w*.5,z+t*h) for r,t in [(.72,0),(.76,.024),(.82,.106),(.985,.861),(1,.965),(.993,1),(.934,1),(.918,.953),(.804,.414),(.748,.252),(.625,.17),(.134,.147)]],64,d/w,.72)
 turn(steel,x,y,[(.029,z+.145*h),(.031,z+.16*h)])
basin(0,0,0,1.72,.704,.59)
tap(.326,-.403,.352)
turn(steel,.326,-.403,[(.043,0),(.04,.023),(.019,.024),(.019,.4)])
export('bath')
panel(oak,0,0,.392,.786,.423,.44,.015)
flutes(0,.222,.396,.761,.406,34,oak)
panel(stone,0,0,.628,.799,.478,.041)
basin(0,.041,.65,.557,.35,.172)
tap(.248,-.189,.651)
export('sink')
turn(c,0,0,[(.133,0),(.133,.097),(.139,.177),(.171,.216),(.195,.28),(.199,.391),(.164,.396),(.132,.319),(.092,.255)],52,1.32,.82)
panel(c,0,-.263,.407,.389,.169,.79,.035)
turn(steel,0,-.262,[(.035,.804),(.035,.811)])
turn(milk,0,.042,[(.184,.402),(.19,.413),(.188,.433),(.178,.44)],52,1.29,.81)
export('toilet')
panel(oak,0,0,0,1.4,.051,1.25)
panel(linen,0,.028,0,1.358,.011,1.207)
# Relief print with layered mountain contours
for i,m in enumerate([sand,umber,olive,oak,iron]):
 pts=[]
 for j in range(57):
  x=j/56
  pts.append((x*1.12-.56,.037+i*.004,.256-i*.117+.071*sin(6*x+i)+.046*sin(14*x+i*2)+.012*cos(43*x+i)))
 mesh(m,pts+[(.56,.037+i*.004,-.481),(-.56,.037+i*.004,-.481)],[tuple(range(59))],False).modifiers.new('Paper','SOLIDIFY').thickness=.002
path(brass,[(.197+.111*cos(i*pi/40),.06,.297+.111*sin(i*pi/40)) for i in range(80)],.006,True)
export('art')
# Arched brass vanity mirror with inset reflective glass
glass=mat('silvered','d9dedb',.085,.94)
outline=[(-.325,0),(.325,0)]+[(.325*cos(a*pi/48),.574+.325*sin(a*pi/48)) for a in range(49)]
mirror=mesh(glass,[(x,0,z) for x,z in outline],[tuple(range(len(outline)))],False)
mirror.modifiers.new('Backing','SOLIDIFY').thickness=.016
path(brass,[(x,.003,z) for x,z in outline],.009,True)
export('mirror')
# Drapery with gathered header, weighted hem and varying folds
c=tint('linen','ddcfb3')
for a in A:
 n=72;k=30
 def fabric(i,j):
  u=i/n;t=j/k
  phase=pi*10*u+.32*sin(t*5+u*7)
  return a*(1.34-(.42-.115*t)*u+.012*sin(6*t+u)),.054*cos(phase)+.013*sin(2*phase)+.018*sin(t*6+u*5),.03+2.615*t+.014*cos(phase)*(1-t)
 pts=[fabric(i,j) for j in range(k+1) for i in range(n+1)]
 fs=[(q,q+1,q+2+n,q+1+n) for j in range(k) for i in range(n) for q in [j*(n+1)+i]]
 mesh(c,pts,fs).modifiers.new('Pleated silk','SOLIDIFY').thickness=.004
 path(c,[fabric(i,0) for i in range(n+1)],.004)
path(iron,[(-1.355,0,2.658),(1.355,0,2.658)],.014)
export('curtains')
turn(iron,0,0,[(.065,.798),(.065,.835)])
path(iron,[(0,0,.2),(0,0,.8)],.004)
turn(brass,0,0,[(.036,.14),(.034,.256)])
turn(olive,0,0,[(.276,.03),(.28,.047),(.254,.093),(.221,.134),(.158,.165),(.082,.189),(.035,.191),(.025,.183),(.144,.144),(.218,.107),(.27,.03)],64)
turn(light,0,0,[(.15,.019),(.209,.035),(.149,.067)])
export('pendant')
# Writing desk, two inset drawers, tapered legs and brass shoes
c=tint('walnut','cfb596')
for a in A:
 for y in A:
  def leg(theta,t):
   r=.018+t*.014
   return a*(.595-.084*t)+r*cos(theta),y*(.277-.06*t)+r*sin(theta),.029+.67*t
  rings(oak,leg,20,1)
  turn(brass,a*.595,y*.277,[(.017,0),(.019,.032)])
panel(iron,0,0,.675,1.08,.46,.085)
for a in A:
 panel(c,a*.262,.24,.653,.516,.046,.09,.009)
 panel(brass,a*.262,.269,.662,.108,.021,.009)
panel(oak,0,0,.711,1.244,.59,.041,.018)
panel(c,0,0,.741,1.3,.646,.032,.016)
panel(olive,-.102,.031,.759,.649,.407,.005,.002)
turn(brass,.497,-.213,[(.032,.761),(.033,.764)])
export('desk')
c=tint('walnut','a57350')
panel(oak,0,0,1.255,1.386,.518,2.356,.036)
panel(iron,0,0,.064,1.312,.477,.128)
for a in A:
 panel(c,a*.348,.268,1.26,.683,.045,2.314,.017)
 flutes(a*.415,.296,1.256,.536,2.266,26,c)
 path(brass,[(a*.065,.29,.86),(a*.065,.335,.86),(a*.065,.335,1.49),(a*.065,.29,1.49)],.009)
export('cab')
c=tint('walnut','855638')
for a in A:
 for j in A:turn(iron,.844*a,.143*j,[(.013,0),(.017,.153)])
panel(oak,0,0,.298,2,.393,.34,.023)
for i in range(4):
 panel(c,(i-1.5)*.49,.195,.298,.485,.033,.305,.01)
 flutes((i-1.5)*.49,.214,.298,.47,.283,21,c)
panel(iron,0,-.078,1.116,1.64,.06,.955,.023)
panel(dark,0,-.042,1.116,1.617,.014,.923)
for a in A:path(iron,[(a*.563,-.105,.707),(a*.622,.071,.479),(a*.709,.108,.479)],.014)
vase(-.885,.018,.469,.245,stone)
export('tv')
c=tint('walnut','b48656')
for i in range(16):
 y=(i-7.5)*.234
 z=(i+1)*.172
 panel(c,0,y,z-.029,1,.244,.058,.009)
 for j in range(2):path(iron,[(.461,y+j*.117,z-.045),(.461,y+j*.117,z+.877+j*.086)],.007)
path(oak,[(.461,-1.755,1.05),(.461,1.872,3.713)],.027)
for a in A:panel(iron,.358*a,0,1.337,.065,4.43,.162).rotation_euler[0]=-.634
export('stairs')
c=tint('metal','f9f8f6')
turn(c,0,0,[(.186,.538),(.198,.54),(.2,.558),(.197,.56)],64)
turn(c,0,0,[(.158,0),(.16,.018),(.151,.022)],48)
for a in A:turn(c,.118,.043*a,[(.011,.016),(.011,.541)],24)
export('m015')
c=tint('metal','202020')
profile=[(-.218,.008),(.17,.008)]+[(.17+.053*sin(t*pi/16),.061-.053*cos(t*pi/16)) for t in range(1,17)]
# C-shaped continuous folded sheet
profile=profile[:10]+[(.223,.42)]+[(.17+.053*cos(t*pi/16),.42+.053*sin(t*pi/16)) for t in range(1,9)]+[(-.21,.473)]
o=mesh(c,[(x,y,z) for y,z in profile for x in [-.19,.19]],[(i,i+1,i+3,i+2) for i in range(0,2*len(profile)-2,2)])
o.modifiers.new('Folded steel','SOLIDIFY').thickness=.009
edge=o.modifiers.new('Softened edges','BEVEL');edge.width=.002;edge.segments=3
export('bent')
