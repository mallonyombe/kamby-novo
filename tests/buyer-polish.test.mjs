import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const css=readFileSync(new URL('../frontend/buyer-polish.css',import.meta.url),'utf8');
const cardCss=readFileSync(new URL('../frontend/product-card.css',import.meta.url),'utf8');
const tokens=readFileSync(new URL('../frontend/design-tokens.css',import.meta.url),'utf8');
const html=readFileSync(new URL('../frontend/index.html',import.meta.url),'utf8');
const luminance=hex=>hex.replace('#','').match(/../g).map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4).reduce((n,v,i)=>n+v*[.2126,.7152,.0722][i],0);
const contrast=(a,b)=>{const x=luminance(a),y=luminance(b);return(Math.max(x,y)+.05)/(Math.min(x,y)+.05);};
const mix=(foreground,background,weight)=>'#'+foreground.slice(1).match(/../g).map((value,index)=>Math.round(parseInt(value,16)*weight+parseInt(background.slice(1).match(/../g)[index],16)*(1-weight)).toString(16).padStart(2,'0')).join('');
test('small-text brand inks and muted text meet 4.5:1 on their light/dark surfaces',()=>{
 for(const [ink,bg] of [['#A84900','#FFFFFF'],['#A84900','#F6F7F9'],['#BA0644','#EFEFF2'],['#FFAC66','#1D1D20'],['#FF86AF','#2B2B30'],['#69717D','#F6F7F9'],['#A1A1AD','#1D1D20']]) assert.ok(contrast(ink,bg)>=4.5,`${ink} on ${bg}`);
 assert.match(html,/--text-muted: #69717D;/);assert.match(html,/--text-muted: #A1A1AD;/);
 assert.match(css,/--buyer-accent-ink:var\(--ui-selection\)/);
 for(const ink of ['#a84900','#ffac66'])assert.ok(tokens.includes(ink));
 for(const ink of ['#BA0644','#FF86AF'])assert.ok(css.includes(ink));
});
test('store status and avatar fallback retain contrast and clear placement',()=>{
 for(const [ink,surface,weight] of [['#267353','#FFFFFF',.1],['#74D99E','#1D1D20',.1],['#A84900','#FFFFFF',.08],['#FFAC66','#1D1D20',.08]]) {
  assert.ok(contrast(ink,mix(ink,surface,weight))>=4.5,`${ink} on its tinted surface`);
 }
 assert.ok(contrast('#267353','#FFFFFF')>=4.5);
 assert.ok(contrast('#74D99E','#1D1D20')>=4.5);
 assert.match(css,/flex:0 0 84px;[\s\S]*margin:-22px 0 0 8px;/);
 assert.match(css,/\.store-dir-title-row\s*\{\s*justify-content:flex-start;\s*column-gap:12px;/);
 assert.match(css,/\.store-dir-availability,\.storefront-availability\s*\{\s*margin-inline-start:0;/);
 assert.match(css,/\.customer-store-status\.store-dir-availability,\s*\.customer-store-status\.storefront-availability\s*\{\s*min-height:0;\s*padding:0;\s*border:0;\s*border-radius:0;\s*background:transparent;/);
 assert.match(css,/\.customer-store-status\.store-dir-availability::before,\s*\.customer-store-status\.storefront-availability::before\s*\{\s*display:none;/);
 assert.match(css,/#viewStorefront \.storefront-name-row\s*\{\s*display:flex;align-items:center;gap:12px;min-width:0;/);
 assert.match(css,/#viewStorefront \.storefront-name\s*\{\s*flex:0 1 auto;/);
});
test('buyer polish preserves uncropped products and reduces all motion on request',()=>{
 assert.match(css,/\.product-img-wrap img,\.pdp-gallery-slide img\s*\{\s*object-fit:contain;/);
 assert.match(cardCss,/\.product-card \.product-img-wrap img\s*\{\s*padding:\s*0;/);
 assert.doesNotMatch(cardCss,/translateX\(6%\).*scale\(\.83\)/);
 assert.match(css,/@media \(prefers-reduced-motion:reduce\)/);
 assert.match(css,/\*,\*::before,\*::after/);assert.match(css,/animation-iteration-count:1!important/);assert.match(css,/scroll-behavior:auto!important/);
 assert.ok(html.indexOf('buyer-polish.css')>html.indexOf('chrome-fade.css'));
});
test('cart accessible labels distinguish singular and plural',()=>{
 assert.ok(html.includes("count === 1 ? ' artigo, subtotal ' : ' artigos, subtotal '"));
 assert.ok(html.includes("count===1?' artigo':' artigos'"));
});

test('brief feedback expires even when the touch browser retains hover',async()=>{
 const [success,error]=await Promise.all([feedbackHarness(),feedbackHarness({tone:'error'})]);
 assert.equal(success.timer.delay,3200);
 assert.equal(error.timer.delay,5000);
 await success.timer.run();
 await error.timer.run();
 assert.equal(success.toast.hidden,true);
 assert.equal(error.toast.hidden,true);
});

test('undo lasts 5.5 seconds and stays available while its action has focus',async()=>{
 const h=await feedbackHarness({action:()=>{},label:'Desfazer'});
 assert.equal(h.timer.delay,5500);
 h.document.activeElement=h.action;
 await h.timer.run();
 assert.equal(h.toast.hidden,false);
 assert.equal(h.timer.delay,1000);
 h.document.activeElement=null;
 await h.timer.run();
 assert.equal(h.toast.hidden,true);
});

function feedbackHarness({action,label,tone}={}){
 const tones=html.slice(html.indexOf('      const feedbackTones = {'),html.indexOf('      let feedbackTimer'));
 const definition=html.slice(html.indexOf('      function showCommerceToast('),html.indexOf('      function updateScopedCartBadges('));
 const toast={hidden:true,dataset:{},matches:()=>true};
 const button={};
 const toneLabel={},copyNode={},iconNode={};
 const document={activeElement:null,querySelectorAll:()=>[],getElementById:()=>({})};
 const h={toast,action:button,document};
 const run=Function('feedbackToast','feedbackAction','feedbackToneLabel','feedbackToastCopy','feedbackToastIcon','document','matchMedia','setTimeout','currentFeedbackPage',
  `let feedbackRevision=0, feedbackPage, feedbackDialog, feedbackTimer;
   ${tones}
   function dismissFeedback(){feedbackRevision++;feedbackToast.hidden=true;}
   ${definition}
   return showCommerceToast;`)(toast,button,toneLabel,copyNode,iconNode,document,()=>({matches:true}),
    (run,delay)=>{h.timer={run,delay};},()=> '#carrinho');
 run('Artigo removido.',action,label,tone);
 return h;
}
