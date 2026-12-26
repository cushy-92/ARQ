exec(open('qa.py').read().split("click('plan')")[0])
p.set_default_timeout(45000)
errors=[]
p.on('pageerror',lambda e: errors.append(str(e)))
click('walk')
p.select_option('#jump','1')
shot('bedroom')
p.set_viewport_size(dict(width=390,height=844))
p.select_option('#jump','2')
shot('wc')
p.select_option('#jump','0')
click('light')
shot('tour')
click('cinema')
assert not p.locator('header').is_visible()
click('restore')
p.set_viewport_size(dict(width=1050,height=740))
click('go0')
with p.expect_download() as save:click('png')
assert save.value.path().stat().st_size>10000
click('3d','paint','mat4')
shot('finish')
click('close')
assert state()['rooms'][0]['finish']=='boards'
click('undo')
assert 'finish' not in state()['rooms'][0]
print('tour ok',errors)
assert not errors
