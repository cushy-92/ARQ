exec(open('qa.py').read().split("click('plan')")[0])
import struct,base64,io,zipfile
click('render')
shot('render')
click('3d','plan','projects','new','build','room')
for pt in [(430,240),(820,240),(820,430),(630,550),(430,540),(430,240)]:p.mouse.click(*pt)
assert len(state()['walls'])==5
exec('def load('+open('qa.py').read().split('def load(')[1].split('def surface')[0])
points=[(0,0,0),(5,0,0),(5,0,4),(0,0,0),(5,0,4),(0,0,4),(2,0,0),(2,3,0),(2,3,4),(2,0,0),(2,3,4),(2,0,4)]
raw=b''.join(struct.pack('<fff',*pt) for pt in points)
doc={'asset':{'version':'2.0'},'scene':0,'scenes':[{'nodes':[0]}],'nodes':[{'mesh':0}],'meshes':[{'primitives':[{'attributes':{'POSITION':0}}]}],'accessors':[{'bufferView':0,'componentType':5126,'count':12,'type':'VEC3','min':[0,0,0],'max':[5,3,4]}],'buffers':[{'byteLength':len(raw)}],'bufferViews':[{'buffer':0,'byteLength':len(raw)}]}
js=json.dumps(doc).encode()
js+=b' '*(-len(js)%4)
glb=struct.pack('<4sIII4s',b'glTF',2,28+len(js)+len(raw),len(js),b'JSON')+js+struct.pack('<I4s',len(raw),b'BIN\0')+raw
load('scan.glb',glb)
assert len(state()['walls'])==5
doc['buffers'][0]['uri']='data:application/octet-stream;base64,'+base64.b64encode(raw).decode()
load('example.gltf',json.dumps(doc).encode())
assert len(state()['walls'])==5
ply='ply\nformat ascii 1.0\nelement vertex 12\nproperty float x\nproperty float y\nproperty float z\nend_header\n'+''.join('%s %s %s\n'%pt for pt in points)
load('points.ply',ply.encode())
assert len(state()['walls'])==4
buf=io.BytesIO()
with zipfile.ZipFile(buf,'w',zipfile.ZIP_STORED) as z:
 z.writestr('scan.usda','''#usda 1.0
def Xform "Box"
{
 def Mesh "Mesh"
 {
  int[] faceVertexCounts = [3,3,3,3]
  int[] faceVertexIndices = [0,1,2,3,4,5,6,7,8,9,10,11]
  point3f[] points = '''+str(points)+'''
 }
}
''')
load('pack.usdz',buf.getvalue())
print('USDZ',p.evaluate('JSON.parse(localStorage.arq3)[0].name'))
click('catalog','market')
p.locator('#file').evaluate("e=>e.dataset.kind='feed'")
p.locator('#file').set_input_files(dict(name='example.xml',mimeType='application/xml',buffer='''<yml_catalog><shop><offers><offer id="demo"><name>Стол</name><url>https://hoff.ru/example</url><currencyId>RUB</currencyId><price>100</price><param name="Ширина" unit="см">100</param><param name="Глубина" unit="см">40</param><param name="Высота" unit="см">70</param></offer></offers></shop></yml_catalog>'''.encode()))
p.wait_for_timeout(300)
print('Feed',p.locator('#toast').text_content())
assert p.evaluate('JSON.parse(localStorage.arqFeed)[0].w')==1
