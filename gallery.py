"""Regression for Casa Nera → Luce and input during loading."""
exec(open('qa.py').read().split('def enter(')[0])
p.set_default_timeout(30000)
for w in (375,768,1280):
 p.set_viewport_size(dict(width=w,height=812))
 p.reload()
 p.evaluate('document.fonts.ready')
 def check(name):
  p.wait_for_function("""n=> document.querySelector('.caption h2')?.textContent===n &&
   document.querySelectorAll('.cover img').length===1 && document.querySelector('.cover img').naturalWidth>0""",arg=name)
  assert p.evaluate("""()=>{let box=s=>document.querySelector(s).getBoundingClientRect();
   return box('.cover img').height>=box('.photo').height-1 && box('.caption [data-do=next]').right <=box('.photo').right &&
   box('.caption h2').bottom<box('.caption small').bottom}""")
 check('Casa Nera')
 p.click('[data-do=next]')
 check('Luce')
 p.locator('.photo').screenshot(path='/tmp/luce'+str(w)+'.png')
 p.click('[data-do=prev]')
 check('Casa Nera')
 p.mouse.move(280,148);p.mouse.down();p.mouse.move(129,150,steps=6);p.mouse.up()
 check('Luce')
 p.emulate_media(reduced_motion='reduce')
 p.click('[data-do=next]')
 check('Forma')
 p.click('[data-do=next]')
 check('Casa Nera')
 p.emulate_media(reduced_motion='no-preference')
 print(w,'ok')
