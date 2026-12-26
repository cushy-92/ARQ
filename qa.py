from playwright.sync_api import sync_playwright
import sys,os
a=sync_playwright().start()
b=a.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--no-sandbox','--no-proxy-server','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
p=b.new_page(viewport=dict(width=1280,height=820))
p.on('pageerror',lambda e: print(e,e.stack))
p.on('console',lambda e: print(e.text[:180]) if e.type=='error' else None)
p.goto(sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:8832/')
def shot(n):
 p.wait_for_timeout(1450)
 p.screenshot(path='/tmp/'+n+'.png')
import json
p.set_default_timeout(12000)
def click(*ns):
 for n in ns:p.locator('[data-a="'+n+'"]:visible').first.click()
def enter(first):
 if first:p.fill('[name=first]','Тест')
 p.fill('[name=email]','test@example.org')
 p.fill('[name=password]','ARQ-demo-5678')
 p.click('#credentials .solid')
 p.click('[data-do=demo]' if first else '[data-do="open:0"]')
 p.wait_for_selector('header .homeLogo')
def exported():
 click('export')
 with p.expect_download() as download:click('json')
 click('close')
 return json.loads(download.value.path().read_text())
def state():return exported()['floors'][0]
enter(True)
click('plan')
shot('plan')
click('projects','new','build','exact')
assert len(state()['walls'])==4
click('doors','Дверь')
w=p.locator('#plan g[data-id]').nth(1).bounding_box()
p.mouse.click(w['x']+w['width']/2,w['y']+w['height']-12)
assert len(state()['walls'][0]['holes'])==1
print('Door',state()['walls'][0]['holes'])
click('catalog','add-sofa','rotate','copy')
assert len(state()['items'])==2
click('undo','redo','undo')
assert len(state()['items'])==1
click('3d')
shot('small')
p.reload()
enter(False)
assert state()['items'][0]['r']==45
click('plan','export')
with p.expect_download() as d:click('json')
d.value.save_as('/tmp/check.arq')
def load(name,txt):
 click('import')
 p.locator('#file').set_input_files(dict(name=name,mimeType='application/octet-stream',buffer=txt))
 p.wait_for_function("document.querySelector('#toast').textContent!=='Разбор файла…'")
 print(name,p.locator('#toast').text_content(),len(state()['walls']))
def surface(x,y,w,h):return dict(transform=[1,0,0,0,0,1,0,0,0,0,1,0,x,y,0,1],dimensions=[w,h,0])
load('scan.json',json.dumps(dict(walls=[surface(0,1.5,6,3)],windows=[surface(0,1.6,2,1.3)])).encode())
assert state()['walls'][0]['holes'][0]['width']==2
load('box.obj',b'v 0 0 0\nv 5 0 0\nv 5 0 4\nv 0 3 4\nf 1 2 3\nf 1 3 4\n')
assert len(state()['walls'])==4
load('project.arq',open('/tmp/check.arq','rb').read())
assert state()['items'][0]['r']==45
p.set_viewport_size(dict(width=390,height=844))
click('catalog','market','buy0','close','budget')
print('BUDGET',p.locator('aside').inner_text()[:145])
click('close','floors','repeat')
assert len(exported()['floors'])==2
click('walk','go0','3d')
print('ok')
