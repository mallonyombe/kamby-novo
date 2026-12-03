"""Optional local Chromium QA, fixtures only. Requires Python playwright and Chromium.
Run after npm run build; server is temporary and all non-local requests are blocked.
"""
import os, subprocess, tempfile, shutil, threading, sys
from pathlib import Path
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from functools import partial
from playwright.sync_api import sync_playwright, expect
root=Path(__file__).resolve().parents[1]
# Generate the existing isolated merchant fixture; do not include it in production dist.
subprocess.run(['node','tests/build-merchant-fixture.mjs'],cwd=root,check=True)
fixture=root/'dist/merchant-qa.html'
try:
    with tempfile.TemporaryDirectory(prefix='kamby-browser-qa-') as tmp:
        shutil.copytree(root/'dist',tmp,dirs_exist_ok=True)
        server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=tmp))
        threading.Thread(target=server.serve_forever,daemon=True).start()
        address=f'http://127.0.0.1:{server.server_port}'
        try:
            with sync_playwright() as p:
                opts={'headless':True}
                if os.environ.get('KAMBY_QA_CHROMIUM'): opts['executable_path']=os.environ['KAMBY_QA_CHROMIUM']
                browser=p.chromium.launch(**opts)
                try:
                    for width in [320,360,390,412,768,1024,1440]:
                        for theme in ['light','dark']:
                            c=browser.new_context(viewport={'width':width,'height':844},color_scheme=theme,service_workers='block')
                            c.route('**/*',lambda route:route.continue_() if route.request.url.startswith(address+'/') else route.abort())
                            page=c.new_page();errors=[];page.on('pageerror',lambda error:errors.append(str(error)))
                            for mode in ['guest','guest-legacy']:
                                page.goto(address+'/merchant-qa.html?qa='+mode+'#definicoes/entrar')
                                expect(page.locator('#profileLoginForm')).to_be_visible(timeout=15000)
                                expect(page.locator('#btnGoogleSignIn')).to_be_visible(timeout=15000)
                                assert page.locator('#viewLogin').count()==0
                                assert page.evaluate('document.documentElement.scrollWidth <= innerWidth')
                                page.locator('#btnShowAccountPassword').click();expect(page.locator('#accountPassword')).to_have_attribute('type','text')
                                page.locator('#btnShowAccountPassword').click();expect(page.locator('#accountPassword')).to_have_attribute('type','password')
                                page.locator('#btnForgotPassword').click();expect(page.locator('#settingsSubscreenTitle')).to_have_text('Recuperar acesso')
                                page.locator('#btnBackSettings').click();expect(page.locator('#profileLoginForm')).to_be_visible()
                                page.evaluate("location.hash='#produto/%ZZ'");expect(page.locator('#viewNotFound')).to_be_visible()
                                assert not errors,errors
                            c.close()
                            print(f'PASS: {width}px {theme}: login, Google, senha, recuperação, rota inválida, editor actual/legado')
                finally: browser.close()
        finally: server.shutdown();server.server_close()
finally: fixture.unlink(missing_ok=True)
