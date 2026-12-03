import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as domain from '../frontend/commerce-domain.js';
import {setupProductActionSheet} from '../frontend/product-action-sheet.js';
const read = name => readFileSync(new URL('../frontend/'+name, import.meta.url),'utf8');
const source = read('index.html');
const formatPrice = minor => `${minor/100} MT`;
class Element {
  constructor(tag='div'){this.tagName=tag;this.children=[];this.dataset={};this.attributes={};this.open=false;this.hidden=false;this.textContent='';this.style={setProperty(){}};this.classList={toggle(){}};}
  append(...children){this.children.push(...children)}
  appendChild(child){this.append(child)}
  replaceChildren(...children){this.children=children}
  setAttribute(key,value){this.attributes[key]=String(value)}
  addEventListener(){} showModal(){this.open=true} close(){this.open=false} focus(){} scrollIntoView(){}
}
const labels = element => typeof element==='string'?[]:[...(element.className==='variant-promotion'?[element.textContent]:[]),...element.children.flatMap(labels)];
const makeVariants = () => [
  {id:'1',name:'1 kg',priceMinor:9000,previousPriceMinor:0,inStock:true},
  {id:'5',name:'5 kg',priceMinor:39000,previousPriceMinor:45000,inStock:true},
  {id:'10',name:'10 kg',priceMinor:75000,previousPriceMinor:90000,inStock:false},
  {id:'20',name:'20 kg',priceMinor:150000,previousPriceMinor:200000,inStock:true}
];
function pdp(variants=makeVariants()){
  const grid=new Element(),wrap=new Element();
  const currentPDP={product:{variants},activeVariant:variants[0]};
  const document={createElement:tag=>new Element(tag),createDocumentFragment:()=>new Element('fragment')};
  const from=source.indexOf('function renderPDPVariants()'),to=source.indexOf('function rememberProductSelection()',from);
  const render=Function('currentPDP','pdpElements','document','formatPrice','promotionLabel',source.slice(from,to)+';return renderPDPVariants;')(currentPDP,{variantsGrid:grid,variantsWrap:wrap},document,formatPrice,domain.promotionLabel);
  const buttons=()=>grid.children[0]?.children||[];
  render();return {render,buttons,wrap,currentPDP};
}
function sheet(t, variants=makeVariants()){
  const nodes=new Map();const saved={document:globalThis.document,window:globalThis.window};
  const document={activeElement:null,createElement:tag=>new Element(tag),getElementById:id=>{if(!nodes.has(id))nodes.set(id,new Element());return nodes.get(id)}};
  globalThis.document=document;globalThis.window={};t.after(()=>Object.assign(globalThis,saved));
  const product={title:'Arroz',storeName:'Loja',images:[],variants};let variant=variants[0],quantity=1;
  const controller=setupProductActionSheet({getSelection:()=>({product,variant,quantity,limit:99}),setVariant:id=>{variant=variants.find(v=>v.id===id)},setQuantity:q=>{quantity=q},onConfirm:async()=>true,formatPrice});
  controller.open('cart');return {controller,buttons:()=>document.getElementById('actionVariant').children};
}
test('PDP identifies every discounted available variant before selection, in original order',()=>{
  const h=pdp(),buttons=h.buttons();assert.deepEqual(buttons.map(b=>b.dataset.variantId),['1','5','10','20']);assert.deepEqual(buttons.map(labels),[[],['−13%'],[],['−25%']]);assert.equal(buttons[0].attributes['aria-checked'],'true');assert.equal(buttons[1].attributes['aria-checked'],'false');
});
test('PDP promotion is independent of selection; exhausted option remains disabled',()=>{
  const h=pdp();h.currentPDP.activeVariant=h.currentPDP.product.variants[1];h.render();assert.deepEqual(h.buttons().map(labels),[[],['−13%'],[],['−25%']]);assert.equal(h.buttons()[1].attributes['aria-checked'],'true');assert.equal(h.buttons()[2].disabled,true);
});
test('PDP removes discount when fresh effective prices no longer have a promotion',()=>{
  const h=pdp();const option=h.currentPDP.product.variants[1];option.priceMinor=45000;option.previousPriceMinor=0;h.render();assert.deepEqual(h.buttons().map(labels),[[],[],[],['−25%']]);
});
test('PDP accessible label announces price and previous price for promotion',()=>{
  const button=pdp().buttons()[1];assert.match(button.attributes['aria-label'],/5 kg, 390 MT, antes 450 MT, −13%/);
});
test('all discounted options are individually marked even at equal current prices',()=>{
  const variants=makeVariants().slice(0,2).map((v,i)=>({...v,priceMinor:10000,previousPriceMinor:i?20000:12500}));assert.deepEqual(pdp(variants).buttons().map(labels),[['−20%'],['−50%']]);
});
test('simple product still hides the variant selector',()=>{const h=pdp([{...makeVariants()[0],id:''}]);assert.equal(h.wrap.hidden,true);assert.equal(h.buttons().length,0);});
test('action sheet shows matching promotion labels and retains crossed previous price',t=>{
  const h=sheet(t);assert.deepEqual(h.buttons().map(labels),[[],['−13%'],[],['−25%']]);const price=h.buttons()[1].children.find(x=>x.className==='action-variant-price');assert.equal(price.children.find(x=>x.tagName==='del').textContent,'450 MT');assert.equal(h.buttons()[2].disabled,true);
});
test('action sheet refresh removes ended discount without changing the selected option',t=>{
  const variants=makeVariants(),h=sheet(t,variants);variants[1].previousPriceMinor=0;variants[1].priceMinor=45000;h.controller.refresh();assert.deepEqual(h.buttons().map(labels),[[],[],[],['−25%']]);assert.equal(h.buttons()[0].attributes['aria-checked'],'true');
});
test('rounded percentage never overstates promotion and tiny discounts retain a label',()=>{
  assert.equal(typeof domain.promotionLabel,'function');for(const [price,previous,expected] of [[39000,45000,'−13%'],[9000,10000,'−10%'],[9999,10000,'Promoção'],[100,100,''],[100,0,''],[101,100,''],[-1,100,''],[NaN,100,''],[100,Infinity,'']])assert.equal(domain.promotionLabel(price,previous),expected);
});
test('visual marker uses existing promotional ink and is not hidden with variant prices',()=>{
  const css=read('commerce.css');assert.match(css,/\.pdp-var-chip\s*>\s*\.variant-promotion,\s*\.action-variant-price\s*>\s*\.variant-promotion\s*\{[^}]*color:\s*var\(--buyer-selection-ink\)/);assert.match(css,/\.pdp-var-price\s*\{\s*display:none;\s*\}/);
});
