"""Verify dimensions and measure real WebGL camera movement or refresh thumbnails."""
from pathlib import Path
import tempfile, http.server, shutil, threading, functools, os, subprocess, base64, sys
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
generate='--previews' in sys.argv
script='previews' if generate else 'probe'
with tempfile.TemporaryDirectory() as folder, sync_playwright() as pw:
    path=Path(folder)
    shutil.copytree(root/'objects',path/'objects')
    shutil.copytree(root/'assets',path/'assets')
    (path/'index.html').write_text('<body style="margin:0"><div style="width:800px;height:510px"></div><script type="module" src="./test.js"></script>')
    subprocess.run(['node_modules/.bin/esbuild','pipeline/'+script+'.js','--bundle','--format=esm','--outfile='+str(path/'test.js')],cwd=root,check=True)
    handler=functools.partial(http.server.SimpleHTTPRequestHandler,directory=folder)
    with http.server.ThreadingHTTPServer(('127.0.0.1',0),handler) as server:
        threading.Thread(target=server.serve_forever,daemon=True).start()
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] if '--software' in sys.argv else [])
        page=browser.new_page()
        errors=[]
        page.on('pageerror',lambda e: errors.append(str(e)))
        for w,h in ([(1280,820)] if generate else [(390,700),(960,600)]):
            page.set_viewport_size(dict(width=w,height=h))
            page.goto('http://127.0.0.1:%s/'%server.server_port)
            if generate:
                for key,data in page.evaluate('photos('+('true' if '--interactive' in sys.argv else 'false')+')').items():
                    assert key.isalnum() and len(data)>100
                    (root/'assets'/(key+'.webp')).write_bytes(base64.b64decode(data))
                    if key in ['cab','desk']: (root/'objects'/key/'preview.webp').write_bytes(base64.b64decode(data))
            else:
                print(w,page.evaluate('verify()'),flush=True)
                page.evaluate('([w,h])=>document.querySelector("div").style.cssText="width:"+w+"px;height:"+h+"px"',[w,h])
                print(w,page.evaluate('measure()'),flush=True)
                page.wait_for_timeout(1600)
                page.screenshot(path='/tmp/arq-%s.png'%w,timeout=90000)
            assert not errors,errors
        browser.close()
        server.shutdown()
