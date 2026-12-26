"""Close a real database connection just before ARQ attempts a transaction."""
import os,sys
from playwright.sync_api import sync_playwright

url=sys.argv[1] if len(sys.argv)>1 else 'http://127.0.0.1:8832/'
with sync_playwright() as pw:
 for engine in os.getenv('BROWSERS','chromium webkit').split():
    print(engine,flush=True)
    opts={'executable_path':os.getenv('CHROMIUM')} if engine=='chromium' else {}
    if url.startswith('https') and os.getenv('HTTPS_PROXY'):
        opts['proxy']={'server':os.environ['HTTPS_PROXY']}
    browser=getattr(pw,engine).launch(**opts)
    page=browser.new_page(viewport={'width':375,'height':812},has_touch=True,is_mobile=True)
    page.set_default_timeout(12000)
    page.on('pageerror',lambda e: print(e))
    page.add_init_script("""const original=IDBDatabase.prototype.transaction;
    window.remaining={readonly:1,readwrite:1};
    IDBDatabase.prototype.transaction=function(name,mode,...args){
      if(this.name==='ARQ.profiles' && remaining[mode]>0){remaining[mode]--;this.close()}
      return original.call(this,name,mode,...args)
    }""")
    page.goto(url)
    def submit(password='Synthetic1234'):
        page.fill('[name=email]','local-test@example.invalid')
        page.fill('[name=password]',password)
        page.tap('#credentials .solid')
    page.fill('[name=first]','Тест')
    button = page.locator('#credentials .solid')
    def button_style():
        return button.evaluate('''b => {
          const s = getComputedStyle(b)
          return [s.backgroundColor, s.color, s.opacity]
        }''')
    initial = button_style()
    assert initial[0] != initial[1] and initial[0] != 'rgba(0, 0, 0, 0)'
    page.evaluate('remaining.readonly=3')
    submit()
    page.wait_for_selector('[role=alert]:not(:empty)')
    assert 'Хранилище' in page.inner_text('[role=alert]')
    assert page.locator('#credentials .solid').is_enabled()
    assert button.is_visible()
    page.wait_for_function('''expected => {
      const s = getComputedStyle(document.querySelector('#credentials .solid'))
      return [s.backgroundColor, s.color, s.opacity].every((v,i) => v === expected[i])
    }''', arg=initial)
    page.evaluate('remaining.readonly=1')
    page.tap('[data-do=eye]')
    submit()
    page.wait_for_selector('.hero')
    assert page.evaluate('remaining')==dict(readonly=0,readwrite=0)
    page.tap('[data-do=catalog]')
    page.evaluate('remaining.readwrite=1')
    page.tap('[data-do="like:0"]')
    page.wait_for_selector('.liked')
    page.reload()
    submit('Invalid-pass')
    page.wait_for_selector('[role=alert]:not(:empty)')
    submit()
    page.tap('[data-do=favorites]')
    page.wait_for_selector('.liked')
    print('recovery, retry, password rejection and saved favorite OK',flush=True)
    browser.close()
