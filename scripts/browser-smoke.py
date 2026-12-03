#!/usr/bin/env python3
"""Offline compiled-app smoke. Playwright + Chromium required. No hosted API allowed."""
import argparse, pathlib, json, mimetypes, urllib.parse
from playwright.sync_api import sync_playwright
parser=argparse.ArgumentParser();parser.add_argument('--chromium',default='/usr/bin/chromium');parser.add_argument('--out',default='docs/release-handoff/evidence/browser');args=parser.parse_args()
root=pathlib.Path(__file__).resolve().parents[1]; dist=(root/'dist-fixture').resolve(); out=root/args.out; out.mkdir(parents=True,exist_ok=True)
assert json.loads((dist/'BUILD-TARGET.json').read_text())['target']=='fixture'
origin='https://kamby-ui.invalid'; checks=[]; errors=[]; external=[]
def record(name,condition=True,**details):
 checks.append({'check':name,'pass':bool(condition),**details})
def intercept(route):
 u=urllib.parse.urlparse(route.request.url)
 if u.scheme+'://'+u.netloc!=origin:
  external.append(u.scheme+'://'+u.netloc+u.path);route.abort();return
 path=(dist/(urllib.parse.unquote(u.path).lstrip('/') or 'index.html')).resolve()
 if not path.is_relative_to(dist) or not path.is_file():route.fulfill(status=404,body='Not found');return
 mime=mimetypes.guess_type(path.name)[0] or 'application/octet-stream'
 if path.suffix=='.js':mime='text/javascript'
 route.fulfill(status=200,body=path.read_bytes(),content_type=mime)
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=args.chromium,headless=True,args=['--no-sandbox','--disable-dev-shm-usage'])
  context=browser.new_context(viewport={'width':390,'height':844},service_workers='block')
  context.route('**/*',intercept)
  page=context.new_page();page.on('pageerror',lambda e:errors.append(str(e)));page.add_init_script(path=str(root/'tests/roadmap/catalogue-fixture.js'))
  page.goto(origin+'/?scope=pilot#inicio',wait_until='domcontentloaded',timeout=10000)
  page.locator('.product-card').first.wait_for(timeout=6000)
  record('compiled catalogue fixture rendered',cards=page.locator('.product-card').count());page.screenshot(path=str(out/'feed-390.png'))
  page.evaluate("location.hash='#definicoes/entrar'");page.locator('#profileLoginForm').wait_for(state='visible',timeout=6000);record('original login route visible');page.screenshot(path=str(out/'login-390.png'))
  page.evaluate("location.hash='#produto/00000000-0000-4000-8000-000000000061'");page.locator('.variant-promotion').first.wait_for(state='visible',timeout=6000);record('promotion visible before selecting variant');page.screenshot(path=str(out/'promotion-390.png'))
  for width in (320,390,1040):
   page.set_viewport_size({'width':width,'height':844});page.wait_for_timeout(120);record(f'no document horizontal overflow {width}',page.evaluate('document.documentElement.scrollWidth<=innerWidth'))
  record('no external network requests',not external,blocked=external);record('no JS runtime errors',not errors,errors=errors);browser.close()
except Exception as e:
 record('browser full navigation',False,error=str(e)[:1200],runtime_errors=errors,blocked=external)
(out/'results.json').write_text(json.dumps(checks,indent=2,ensure_ascii=False));print(json.dumps(checks,indent=2,ensure_ascii=False))
raise SystemExit(0 if checks and all(c['pass'] for c in checks) else 1)
