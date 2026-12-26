"""Run ARQ browser suites against the current built files, without deploying."""
import argparse
import functools
import http.server
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import threading

ROOT = Path(__file__).resolve().parents[4]
SUITES = ('smoke', 'qa', 'more', 'tour', 'recovery', 'catalog', 'gallery','plans_test','objects_test')
PUBLIC = ('index.html', 'style.css', 'portal.css', 'start.js', 'studio.js', 'reader.js','plans.css','budget.css','viewer.js')


class Static(http.server.SimpleHTTPRequestHandler):
    def log_message(self, fmt, *args):
        if not str(getattr(self, 'path', '')).startswith('/favicon.ico') and len(args)>1 and str(args[1]).startswith(('4','5')):
            super().log_message(fmt, *args)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('suites', nargs='+', choices=(*SUITES, 'all'))
    parser.add_argument('--build', action='store_true', help='Run bash build.sh in the project first')
    args = parser.parse_args()
    suites = SUITES if 'all' in args.suites else list(dict.fromkeys(args.suites))
    if args.build:
        subprocess.run(['bash','build.sh'],cwd=ROOT,check=True)
    env = dict(os.environ, PYTHONUNBUFFERED='1')
    env.setdefault('BROWSERS','chromium')
    failures = []
    with tempfile.TemporaryDirectory(prefix='arq-site-') as tmp:
        for name in PUBLIC:
            shutil.copyfile(ROOT / name, Path(tmp) / name)
        shutil.copytree(ROOT / 'objects',Path(tmp)/'objects')
        shutil.copytree(ROOT / 'assets', Path(tmp) / 'assets')
        handler = functools.partial(Static,directory=tmp)
        with http.server.ThreadingHTTPServer(('127.0.0.1',0),handler) as server:
            url = 'http://127.0.0.1:%s/' % server.server_port
            threading.Thread(target=server.serve_forever,daemon=True).start()
            try:
                for name in suites:
                    print(f'Running {name}.py',flush=True)
                    try:
                        result = subprocess.run([sys.executable,name+'.py',url],cwd=ROOT,env=env,timeout=240)
                        if result.returncode:
                            failures.append(name)
                    except subprocess.TimeoutExpired:
                        print('Timeout',flush=True)
                        failures.append(name)
            finally:
                server.shutdown()
    print('Failed: '+', '.join(failures) if failures else 'Passed: '+', '.join(suites))
    return int(bool(failures))


if __name__ == '__main__':
    sys.exit(main())
