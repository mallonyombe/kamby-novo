"""QA CSS isolado: usa CSS reais e markup sintético, sem navegação nem serviços externos.
Uso: python tests/recovery-r17-component-browser.py --base ZIP --output DIR
Requer Playwright Python e Chromium. Não substitui QA de jornadas completas.
"""
import argparse, json, os, re, zipfile
from pathlib import Path
from playwright.sync_api import sync_playwright
p=argparse.ArgumentParser();p.add_argument('--base',required=True);p.add_argument('--output',required=True);args=p.parse_args()
root=Path(__file__).resolve().parents[1]; out=Path(args.output);out.mkdir(parents=True,exist_ok=True)
base=zipfile.ZipFile(args.base); sources={'before':lambda n:base.read('Kamby/frontend/'+n).decode(),'after':lambda n:(root/'frontend'/n).read_text()}
def css(read):
 html=read('index.html');return '\n'.join(re.findall(r'<style[^>]*>(.*?)</style>',html,re.S)+[read(n.removeprefix('./')) for n in re.findall(r'<link[^>]*rel="stylesheet"[^>]*href="([^"]+)"',html)]+[read('list-controls.css')])
# Markup matches the product-card structure in createProductCard, without network or production data.
card='''<article class="product-card"><a href="#produto/fixture" class="product-card-link"><div class="product-card-visual"><div class="product-img-wrap"></div><span class="product-discount">Opções em promoção</span></div><h3 class="product-card-title">Arroz de grão longo — embalagem familiar</h3><span class="product-store-badge">Mercado de teste</span></a><div class="product-card-footer"><button class="product-card-action product-card-save" aria-label="Guardar produto">♡</button><span class="product-price-wrap"><span class="product-price-prefix">A partir de</span><span class="product-card-price">12 500,50 MT</span><del class="product-previous-price">15 000,00 MT</del></span><button class="product-card-action product-card-cart" aria-label="Adicionar ao carrinho">+</button></div></article>'''
metric='''()=>{let e=s=>document.querySelector(s), v=s=>getComputedStyle(e(s)), r=s=>e(s).getBoundingClientRect();return {title:parseFloat(v('.product-card-title').fontSize),price:parseFloat(v('.product-card-price').fontSize),previous:parseFloat(v('.product-previous-price').fontSize),prefix:parseFloat(v('.product-price-prefix').fontSize),priceWidth:r('.product-price-wrap').width,cardWidth:r('.product-card-footer').width,priceScroll:e('.product-price-wrap').scrollWidth,priceClient:e('.product-price-wrap').clientWidth,titleScroll:e('.product-card-title').scrollWidth,titleClient:e('.product-card-title').clientWidth,save:[r('.product-card-save').width,r('.product-card-save').height],cart:[r('.product-card-cart').width,r('.product-card-cart').height],list:[r('.kamby-list-icon').width,r('.kamby-list-icon').height],filter:getComputedStyle(e('.kamby-filter-active'),'::after').backgroundColor,outline:v('.kamby-list-icon').outlineColor,outlineStyle:v('.kamby-list-icon').outlineStyle,outlineWidth:parseFloat(v('.kamby-list-icon').outlineWidth),focus:e('.kamby-list-icon').matches(':focus-visible'),badgePosition:v('.product-discount').position,badgeWidth:r('.product-discount').width,badgeHeight:r('.product-discount').height,visualWidth:r('.product-card-visual').width,visualHeight:r('.product-card-visual').height,documentOverflow:document.documentElement.scrollWidth>innerWidth}}'''
results={}
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=os.environ.get('KAMBY_QA_CHROMIUM','/usr/bin/chromium'),headless=True,args=['--no-sandbox'])
 for stage,read in sources.items():
  styles=css(read)
  for width in (320,390,1040):
   for theme in ('light','dark'):
    for size in (16,32):
     page=browser.new_page(viewport={'width':width,'height':950},color_scheme=theme, reduced_motion='reduce');page.route('**/*',lambda route:route.abort())
     page.set_content(f'<html lang="pt-MZ" data-theme="{theme}" style="font-size:{size}px"><style>{styles}</style><body><main style="padding:16px"><div class="products-grid">{card*2}</div><div class="kamby-list-actions"><button class="kamby-list-icon kamby-filter-active" aria-label="Filtros (ativos)">≡</button></div></main></body></html>');
     for _ in range(7): page.keyboard.press('Tab')
     page.wait_for_timeout(150);data=page.evaluate(metric);key=f'{stage}-{width}-{theme}-{size}';results[key]=data
     page.screenshot(path=str(out/(key+'.png')),full_page=True);page.close()
  # Forced colours and automatic theme: separately verify the real computed styles.
  for mode in ('forced','auto'):
   page=browser.new_page(viewport={'width':390,'height':600},color_scheme='dark',forced_colors='active' if mode=='forced' else 'none');page.route('**/*',lambda route:route.abort());page.set_content(f'<html data-theme="auto"><style>{styles}</style><body><div class="products-grid">{card}</div><button class="kamby-list-icon kamby-filter-active">≡</button></body></html>');
   for _ in range(4): page.keyboard.press('Tab')
   page.wait_for_timeout(150);results[f'{stage}-{mode}']=page.evaluate(metric);page.close()
 browser.close()
base.close();(out/'metrics.json').write_text(json.dumps(results,indent=2)+'\n')
for width in (320,390,1040):
 for theme in ('light','dark'):
  before=results[f'before-{width}-{theme}-16'];after=results[f'after-{width}-{theme}-16'];scaled=results[f'after-{width}-{theme}-32']
  assert after['title']==before['title']==14 and after['price']==before['price'] and after['previous']==before['previous']
  assert scaled['title']==28 and scaled['previous']==22 and scaled['prefix']==22 and scaled['price']>=24
  for state in (after,scaled):
   assert state['save']==state['cart']==state['list']==[44,44],state
   assert state['focus'] and state['outlineStyle']=='solid' and state['outlineWidth']>=2
   assert state['priceScroll']<=state['priceClient']+1 and state['titleScroll']<=state['titleClient']+1,state
   assert not state['documentOverflow'],state
   assert state['filter']==('rgb(168, 73, 0)' if theme=='light' else 'rgb(255, 172, 102)'),state
  if width==320:
   assert after['priceWidth']==after['cardWidth'] and before['priceWidth']<after['priceWidth']
   assert scaled['badgePosition']=='static' and scaled['badgeHeight']<=scaled['visualHeight']
  else: assert abs(after['priceWidth']-before['priceWidth'])<=1,(width,after,before)
  print(f'PASS {width}px {theme}: normal typography preserved; targets 44px; scaled title 28px; price {before["priceWidth"]:.0f} -> {after["priceWidth"]:.0f}px; no horizontal overflow in measured elements')
assert results['after-auto']['filter']=='rgb(255, 172, 102)'
assert results['after-forced']['outlineStyle']=='solid' and results['after-forced']['outlineWidth']>=2
print('PASS auto dark filter; forced colours focus outline')
