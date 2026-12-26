"""Chromium integration. Run against a local build using the same arguments as qa.py."""
exec(open('qa.py').read().split("enter(True)")[0])
p.set_default_timeout(10000)
errors = []
p.on('pageerror', lambda e: errors.append(str(e)))
p.fill('[name=first]','Test')
p.fill('[name=email]','test@example.org')
p.fill('[name=password]','ARQ-demo-5678')
p.click('#credentials .solid')
p.locator('[data-do="new"]').first.click()
p.click('dialog form button.solid')
click('exact')
def panel(i):
    if not p.locator('[data-a=planTools]:visible').count():
        click('build')
    click('planTools')
    p.locator('.ap-tabs button').nth(i).click()
def submit():
    p.click('.arqPlans [type=submit]')
def field(name,value):
    p.fill('.arqPlans [name='+name+']',str(value))
panel(0)
field('lengthM',6)
field('thickness',.23)
submit()
w=state()['walls'][0]
assert w['t']==.23
panel(1)
p.select_option('.arqPlans [name=kind]',value='1')
field('width',1.8)
field('offset',.3)
p.screenshot(path='/tmp/measure-wide.png')
p.set_viewport_size(dict(width=390,height=844))
p.screenshot(path='/tmp/measure-phone.png')
submit()
p.set_viewport_size(dict(width=1280,height=820))
o=state()['walls'][0]['holes'][0]
assert o['k']=='Окно' and abs(o['t']-.2)<1e-6 and o['s']==.8
panel(1)
field('offset',.7)
submit()
assert 'пересекает' in p.inner_text('.arqPlans output')
p.keyboard.press('Escape')
panel(3)
field('reference',3)
submit()
assert state()['walls'][0]['holes'][0]['width']==.9
panel(2)
p.click('.ap-copy')
assert len(exported()['floors'])==2
panel(2)
field('ceil',3.3)
p.select_option('.arqPlans [name=position]',value='0')
submit()
assert state()['h']==3.3
click('undo')
assert state()['h']==2.8
click('redo')
assert state()['h']==3.3
p.reload()
enter(False)
assert state()['h']==3.3
click('plan','export')
with p.expect_download() as d:
    click('svg')
def load(filename,data):
    click('import')
    p.locator('#file').set_input_files(dict(name=filename,mimeType='application/octet-stream',buffer=data))
    p.wait_for_function("document.querySelector('#toast').textContent!=='Разбор файла…'")
    print(filename,p.locator('#toast').text_content())
load('room.svg',d.value.path().read_bytes())
assert len(exported()['floors'])==1 and state()['h']==3.3
dxf='0 SECTION 2 HEADER 9 $INSUNITS 70 4 0 ENDSEC 0 SECTION 2 ENTITIES 0 LWPOLYLINE 70 1 10 0 20 0 10 5000 20 0 10 5000 20 4000 10 0 20 4000 0 LINE 10 0 20 4000 11 -2000 21 4000 0 ENDSEC 0 EOF'
load('room.dxf',dxf.replace(' ','\n').encode())
f=state()
assert len(f['rooms'])==1 and len(f['walls'])==5 and f['walls'][0]['b']==[7,4]
load('floor.obj',b'v 0 0 0\nv 5 0 0\nv 5 0 2\nv 3 0 2\nv 3 0 4\nv 0 0 4\nf 1 2 3\nf 1 3 4\nf 1 4 5\nf 1 5 6\n')
assert len(state()['walls'])==6
assert not errors,errors
print('OK')
b.close()
a.stop()
