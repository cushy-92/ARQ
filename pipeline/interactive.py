"""Blender 4.3 source builder. Build independent editable scenes with named animation pivots."""
from pathlib import Path
import sys
root=Path(__file__).resolve().parents[1]
base=(root/'pipeline/atelier.py').read_text()
exec(base[:base.index("c=tint('linen','d4bea3')")])
scene=b.context.scene
scene.frame_start=1;scene.frame_end=25
scene.render.fps=30
scene.unit_settings.system='METRIC'
def finish(name,previous,pivot=(0,0,0),angle=0,slide=0):
 b.ops.object.select_all(action='DESELECT')
 parts=[o for o in scene.objects if o not in previous]
 for p in parts:p.select_set(True)
 b.context.view_layer.objects.active=parts[0]
 b.ops.object.convert(target='MESH')
 b.ops.object.join()
 o=b.context.object
 o.name=name
 scene.cursor.location=pivot
 b.ops.object.origin_set(type='ORIGIN_CURSOR')
 b.ops.object.transform_apply(location=False,rotation=True,scale=True)
 if angle or slide:
  prop='rotation_euler' if angle else 'location'
  o.keyframe_insert(data_path=prop,frame=1)
  o.rotation_euler.z=angle
  o.location.y-=slide
  o.keyframe_insert(data_path=prop,frame=25)
  o.animation_data.action.name=name+'Open'
  scene.frame_set(1)
def save(k):
 scene.frame_set(1)
 b.ops.object.select_all(action='DESELECT')
 b.context.preferences.filepaths.save_version=0
 b.ops.wm.save_as_mainfile(filepath=str(root/'objects'/k/'source.blend'),compress=True)
 b.ops.export_scene.gltf(filepath='/tmp/raw9/'+k+'.glb',export_format='GLB',export_apply=True,export_yup=True,export_animations=True,export_animation_mode='ACTIVE_ACTIONS',export_force_sampling=True,export_frame_range=True)
def drawer(c,name,x,y,z,w,d,h,travel):
 old=set(scene.objects)
 panel(c,x,y,z,w,.024,h,.006)
 panel(oak,x,y-d*.5,z-h*.41,w-.035,d,.012)
 panel(oak,x,y-d,z,w-.035,.013,h*.79)
 for side in A:
  panel(oak,x+side*(w*.5-.024),y-d*.5,z,.014,d,h*.81)
  panel(iron,x+side*(w*.5-.014),y-d*.51,z-.009,.005,d-.02,.012,.002)
 path(brass,[(x-.082,y+.01,z),(x-.082,y+.032,z),(x+.082,y+.032,z),(x+.082,y+.01,z)],.006)
 finish(name,old,(x,-y,z),slide=travel)
if sys.argv[-1]=='cab':
 c=tint('walnut','a57350')
 panel(iron,0,-.015,.043,1.311,.502,.086)
 for a in A:
  panel(c,a*.688,-.028,1.266,.024,.544,2.368)
  for z in (.72,1.04,2.23):panel(brass,a*.668,.218,z,.009,.05,.052)
 panel(oak,0,-.29571339,1.258,1.35,.016,2.326)
 for z in (.096,.616,2.011,2.438):panel(c,0,-.024,z,1.36,.534,.024)
 panel(oak,.088,-.03,1.318,.023,.504,1.377)
 for z in (.954,1.314,1.682):panel(c,.391,-.031,z,.569,.498,.019)
 path(brass,[(-.674,-.018,1.914),(.086,-.018,1.914)],.013)
 for i in range(5):
  x=-.55+i*.116
  path(brass,[(x,.015,1.857),(x,.022,1.918),(x,.008,1.938),(x,-.029,1.941),(x,-.048,1.91)],.003)
  path(oak,[(x,-.22,1.769),(x,0,1.857),(x,.21,1.769),(x,-.22,1.769)],.009)
 for j in range(3):
  for i in range(3):
   soft([linen,olive,sand][(i+j)%3],.392,.021,[.671,.999,1.358][j]+i*.069,.405,.345,.077,power=.3)
 for i in range(3):
  x=(i-1)*.425
  panel(sand,x,-.021,2.178,.402,.411,.28,.018)
  panel(linen,x,-.021,2.312,.417,.425,.046,.009)
  panel(iron,x,.187,2.187,.107,.005,.041)
  panel(stone,x,.191,2.187,.096,.003,.031)
 finish('Carcass',set())
 for a in A:
  old=set(scene.objects)
  panel(c,a*.346,.255,1.528,.686,.022,1.826,.007)
  for j in range(23):panel(c,a*(.13+.024*j),.272,1.528,.02,.018,1.807,.009)
  path(brass,[(a*.065,.264,.865),(a*.065,.292,.865),(a*.065,.292,1.51),(a*.065,.264,1.51)],.007)
  finish('DoorLeft' if a<0 else 'DoorRight',old,(a*.688,-.27,1.528),angle=a*1.94)
 for j in range(2):drawer(c,'DrawerTop' if j else 'DrawerBase',0,.256,.238+j*.248,1.339,.464,.237,.369)
 save('cab')
else:
 exec(base[base.index("c=tint('walnut','cfb596')"):base.index('panel(iron,0,0,.675')])
 for x in [-.536,0,.536]:panel(oak,x,0,.658,.014,.47,.104)
 panel(oak,0,-.223,.658,1.072,.022,.1)
 panel(oak,0,0,.711,1.244,.59,.041,.018)
 panel(c,0,0,.737,1.3,.65,.032,.016)
 panel(olive,-.102,.031,.755,.649,.407,.005,.002)
 turn(brass,.497,-.213,[(.032,.757),(.033,.760)])
 finish('Workspace',set())
 for a in A:drawer(c,'DrawerLeft' if a<0 else 'DrawerRight',a*.269,.248,.646,.516,.431,.091,.314)
 save('desk')
