"""Isolated Chromium CSP checks. No navigation or external requests."""
import json, os
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
config=json.loads((root/'vercel.json').read_text())
csp=next((h['value'] for r in config['headers'] if r['source']=='/(.*)' for h in r['headers'] if h['key']=='Content-Security-Policy'),'')
results={}
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.getenv('KAMBY_QA_CHROMIUM','/usr/bin/chromium'),headless=True)
 for label,policy in [('without_policy',''),('with_policy',csp)]:
  context=browser.new_context(service_workers='block');context.route('**/*',lambda r:r.abort());page=context.new_page()
  page.set_content('<html><head>'+('<meta http-equiv="Content-Security-Policy" content="'+policy+'">' if policy else '')+'</head><body><button id="action">Teste</button></body></html>')
  page.evaluate('''()=>{window.violations=[];document.addEventListener('securitypolicyviolation',e=>violations.push(e.effectiveDirective));window.clicked=0;document.querySelector('#action').onclick=()=>clicked++;const base=document.createElement('base');base.href='https://example.invalid/';document.head.append(base);const object=document.createElement('object');object.data='data:text/html,synthetic';document.body.append(object);}''')
  page.locator('#action').click();page.wait_for_timeout(200)
  results[label]=page.evaluate('''()=>({base:document.baseURI,violations:[...new Set(violations)].sort(),clicked})''')
  if label=='with_policy':
   # about:blank is an opaque origin in this environment; document inability, do not bypass policy.
   results['indexeddb']=page.evaluate('''()=>{try{const r=indexedDB.open('kamby-r20-synthetic');return new Promise(resolve=>{r.onsuccess=()=>{r.result.close();resolve('available')};r.onerror=()=>resolve(r.error?.name||'error')})}catch(e){return e.name}}''')
  context.close()
 browser.close()
checks={'control_base_changes':results['without_policy']['base']=='https://example.invalid/','protected_base_unchanged':results['with_policy']['base']!='https://example.invalid/','base_violation': 'base-uri' in results['with_policy']['violations'],'object_violation':'object-src' in results['with_policy']['violations'],'interaction_unchanged':all(results[k]['clicked']==1 for k in ['with_policy','without_policy'])}
print(json.dumps({'results':results,'checks':checks},indent=2))
if not all(checks.values()):raise SystemExit(1)
