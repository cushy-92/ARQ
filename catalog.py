"""Portal catalog regression with a disposable browser profile."""
exec(open('smoke.py').read().split("shot('goods')")[0])
p.set_default_timeout(45000)
c('filter:1')
p.fill('#productQuery','ДИВАН')
p.fill('#maxWidth','255')
assert p.locator('.product:visible').count()==1
c('pick:0')
canvas=p.locator('.turntable canvas')
canvas.wait_for()
original=canvas.screenshot()
p.click('[aria-label=Терракота]')
assert canvas.screenshot()!=original
p.click('[aria-label=Исходный]')
assert canvas.screenshot()==original
c('dismiss')
p.set_viewport_size(dict(width=390,height=844))
p.fill('#maxWidth','109')
p.wait_for_selector('.noResults')
p.click('.resetFind')
c('filter:0')
p.fill('#productQuery','80710580')
assert p.locator('.product:visible').count()==1
p.locator('.product:visible .card').click()
assert 'hoff.ru/' in p.locator('.sourceLink').get_attribute('href')
c('dismiss')
p.fill('#productQuery','ковер')
assert p.locator('.product:visible').count()==1
p.fill('#productQuery','кровать')
c('pick:2')
canvas.wait_for()
p.click('[aria-label=Шалфей]')
shot('sage')
c('furnish')
p.wait_for_selector('header .homeLogo')
assert not p.locator('aside').is_visible()
p.click('header .homeLogo')
c('profile')
c('logout')
p.wait_for_selector('#credentials')
if p.locator('[name=first]').count():c('switch')
sign(False)
c('open:0')
p.wait_for_selector('header .homeLogo')
import json
p.locator('[data-a=export]:visible').first.click()
with p.expect_download() as save:
 p.locator('[data-a=json]:visible').first.click()
bed=json.loads(save.value.path().read_text())['floors'][0]['items'][0]
assert bed['k']=='bed' and bed['color']=='#84907c'
assert not errors,errors
print('catalog ok')
