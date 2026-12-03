"""Isolated browser QA: real component markup/CSS/JS, synthetic data, zero network.
Run from project root: python tests/recovery-r19-browser.py --stage before|after --output DIR
Not full application navigation, OAuth, PWA installation or native device QA.
"""
import argparse, json, os, re, subprocess, statistics
from pathlib import Path
from playwright.sync_api import sync_playwright
parser=argparse.ArgumentParser();parser.add_argument('--stage',required=True);parser.add_argument('--output',required=True);args=parser.parse_args()
root=Path(__file__).resolve().parents[1];out=Path(args.output);out.mkdir(parents=True,exist_ok=True)
html=(root/'frontend/index.html').read_text();markup=re.search(r'<dialog id="productActionSheet".*?</dialog>',html,re.S).group()
styles='\n'.join(re.findall(r'<style[^>]*>(.*?)</style>',html,re.S)+[(root/'frontend'/name.removeprefix('./')).read_text() for name in re.findall(r'<link[^>]*rel="stylesheet"[^>]*href="([^"]+)"',html)])
def bundle(file,name):
 return subprocess.check_output([str(root/'node_modules/.bin/esbuild'),str(root/'frontend'/file),'--bundle','--format=iife','--global-name='+name],text=True,cwd=root)
js=bundle('product-action-sheet.js','KambyAction');photo=bundle('prepare-photo.js','KambyPhoto')
setup='''()=>{const variants=[{id:'a',name:'1 kg',inStock:true,priceMinor:9000},{id:'b',name:'5 kg',inStock:true,priceMinor:39000,previousPriceMinor:45000},{id:'c',name:'10 kg',inStock:false,priceMinor:75000}];let variant=variants[0],quantity=1;const product={title:'Arroz do ensaio',storeName:'Mercado QA',images:[],variants};let pending=null;const controller=KambyAction.setupProductActionSheet({getSelection:()=>({product,variant,quantity,limit:3}),setVariant:id=>variant=variants.find(v=>v.id===id),setQuantity:q=>quantity=q,onConfirm:()=>new Promise((resolve,reject)=>pending={resolve,reject}),formatPrice:n=>(n/100).toFixed(2)+' MT'});window.qa={controller,variants,getPending:()=>pending,select:id=>variant=variants.find(v=>v.id===id)};document.querySelector('#launch').onclick=()=>controller.open('cart');}'''
results={};failed=[]
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=os.environ.get('KAMBY_QA_CHROMIUM','/usr/bin/chromium'),headless=True)
 for width in (320,390,1040):
  for theme in ('light','dark'):
   context=browser.new_context(viewport={'width':width,'height':844},color_scheme=theme,reduced_motion='reduce',service_workers='block');context.route('**/*',lambda r:r.abort());page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.set_content(f'<html lang="pt-MZ" data-theme="{theme}"><style>{styles}</style><body><button id="launch">Abrir opções</button>{markup}</body></html>');page.add_script_tag(content=js);page.evaluate(setup);page.locator('#launch').click();page.locator('[data-variant-id="a"]').focus();page.keyboard.press('Home')
   page.screenshot(path=str(out/f'{args.stage}-{width}-{theme}-initial.png'))
   page.evaluate('qa.variants[0].priceMinor=10000;qa.controller.refresh()')
   focus=page.evaluate('document.activeElement?.dataset.variantId||document.activeElement?.id||document.activeElement?.tagName');visible_focus=page.evaluate("document.activeElement?.matches(':focus-visible') && getComputedStyle(document.activeElement).outlineStyle !== 'none'");page.screenshot(path=str(out/f'{args.stage}-{width}-{theme}-refresh.png'))
   page.locator('[data-variant-id="a"]').focus();page.keyboard.press('End');keyboard=page.evaluate('document.activeElement.dataset.variantId');page.locator('#btnPdpInc').click();total=page.locator('#pdpSubtotalVal').inner_text();page.locator('[data-variant-id="b"]').focus();page.evaluate("qa.variants[1].inStock=false;qa.select('a');qa.controller.refresh()");fallback=page.evaluate('document.activeElement?.dataset.variantId||document.activeElement?.tagName');
   # Restore valid options, then exercise busy and network-failure feedback and Esc.
   page.evaluate('qa.variants[1].inStock=true;qa.controller.refresh()');page.locator('#actionConfirm').click();busy=page.locator('#actionConfirm').is_disabled();page.evaluate("qa.getPending().reject(Error('Falha de rede simulada'))");page.locator('#productActionNotice').wait_for(state='visible');notice=page.locator('#productActionNotice').inner_text();unlocked=not page.locator('#actionConfirm').is_disabled();page.keyboard.press('Escape');closed=not page.locator('#productActionSheet').evaluate('(el)=>el.open');restored=page.evaluate('document.activeElement.id');
   page.locator('#launch').click();layout=page.evaluate('''()=>{const d=document.querySelector('#productActionSheet'),o=document.querySelector('#actionVariant');return {width:d.getBoundingClientRect().width,viewport:innerWidth,overflow:o.scrollWidth>o.clientWidth+1,controls:[...document.querySelectorAll('.action-variant-option,.pdp-stepper button')].map(e=>[e.getBoundingClientRect().width,e.getBoundingClientRect().height])}}''');
   data={'focus':focus,'visible_focus':visible_focus,'fallback':fallback,'keyboard':keyboard,'total':total,'busy':busy,'notice':notice,'unlocked':unlocked,'closed':closed,'restored':restored,'layout':layout,'errors':errors};key=f'{width}-{theme}';results[key]=data
   checks={'refresh_focus':focus=='a','visible_keyboard_focus':bool(visible_focus),'unavailable_focus':fallback=='a','keyboard':keyboard=='b','quantity':total=='780.00 MT','busy':busy,'error':notice=='Falha de rede simulada' and unlocked,'close':closed and restored=='launch','layout':layout['width']<=width+1 and not layout['overflow'] and all(min(c)>=44 for c in layout['controls']),'no_page_errors':not errors}
   for name,ok in checks.items():
    if not ok:failed.append(f'{key}: {name}')
   print(key,json.dumps(checks),flush=True);context.close()
 # Real image encoder with an original synthetic pattern, no source photographs.
 context=browser.new_context(service_workers='block');context.route('**/*',lambda r:r.abort());page=context.new_page();page.set_content('<html><body></body></html>');page.add_script_tag(content=photo)
 perf=page.evaluate('''async()=>{const source=document.createElement('canvas');source.width=2400;source.height=1800;const ctx=source.getContext('2d');for(let y=0;y<1800;y+=8){for(let x=0;x<2400;x+=8){ctx.fillStyle=`rgb(${x%256},${y%256},${(x+y)%256})`;ctx.fillRect(x,y,8,8);}}const blob=await new Promise(r=>source.toBlob(r,'image/png'));let runs=[];for(let i=0;i<6;i++){const start=performance.now();const output=await KambyPhoto.preparePhoto(blob,1600);const bm=await createImageBitmap(output);runs.push({ms:performance.now()-start,bytes:output.size,width:bm.width,height:bm.height,type:output.type});bm.close();}source.width=source.height=0;let rejected=false;try{await KambyPhoto.preparePhoto(new Blob(['invalid'],{type:'image/png'}),1600)}catch{rejected=true}return {inputBytes:blob.size,runs,rejected}}''');context.close();browser.close()
 perf['medianMsExcludingWarmup']=statistics.median([r['ms'] for r in perf['runs'][1:]])
 if not perf['rejected'] or not all(r['width']==1600 and r['height']==1200 and r['type']=='image/webp' and r['bytes']>0 for r in perf['runs']): failed.append('image encoding')
 results['imageBenchmark']=perf;results['failed']=failed;(out/f'{args.stage}-results.json').write_text(json.dumps(results,indent=2)+'\n');print('image',json.dumps(perf),flush=True);print('FAILURES',failed,flush=True);raise SystemExit(bool(failed))
