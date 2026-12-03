import test from 'node:test';
import assert from 'node:assert/strict';
import {readCartFromStorage, addCartLine, quantityLimit, storeCartGroup, promotionLabel} from '../frontend/commerce-domain.js';
import {whatsappURL} from '../frontend/whatsapp.js';
import {setupProductActionSheet} from '../frontend/product-action-sheet.js';
const line={storeId:'s',productId:'p',variantId:'',quantity:2,priceMinor:12345};
const normalize=x=>({...x,storeId:String(x.storeId||''),productId:String(x.productId||''),variantId:String(x.variantId||'')});
function storage(current,legacy){const map=new Map([['kamby_cart',JSON.stringify(current)],['kamby_cart_demo',JSON.stringify(legacy)]]);return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};}
for(const alias of [null,undefined])test(`legacy unvaried line (${alias}) does not duplicate canonical cart line`,()=>{
 const s=storage([line],[{...line,variantId:alias,quantity:1}]);
 assert.deepEqual(readCartFromStorage(s,normalize,{migrate:false}),[line]);
 assert.deepEqual(readCartFromStorage(s,normalize,{strict:true}),[line]);
 assert.deepEqual(JSON.parse(s.getItem('kamby_cart')),[line]);assert.equal(s.getItem('kamby_cart_demo'),null);
});
test('legacy migration preserves distinct variant and shop, even with same product ID',()=>{
 const other=[{...line,variantId:'v'},{...line,storeId:'other',variantId:null}];
 assert.deepEqual(readCartFromStorage(storage([line],other),normalize),[line,...other.map(normalize)]);
});
test('legacy duplicate aliases within legacy records retain first line instead of multiplying quantity',()=>{
 const s=storage([],[{...line,variantId:null},{...line,variantId:'',quantity:9}]);
 assert.deepEqual(readCartFromStorage(s,normalize),[line]);
});
// Deterministic multi-store cart contract sweep; no real customer data.
test('cart invariants across 99 stock limits, two stores and price updates',()=>{
 for(let stock=1;stock<=99;stock++){
  const product={id:'p',storeId:'s',storeName:'Fixture',images:[],title:'Arroz'};
  const variant={id:'v',name:'5 kg',priceMinor:12345,inStock:true,maxQuantity:stock};
  const other={...line,storeId:'other'};
  let cart=addCartLine([other],product,variant,1,'fixture');
  if(stock>1)cart=addCartLine(cart,product,{...variant,priceMinor:12500},stock-1,'fixture');
  assert.equal(quantityLimit(product,variant,'cart',cart),0);
  assert.equal(storeCartGroup(cart,'s').subtotalMinor,stock*(stock>1?12500:12345));
  assert.equal(storeCartGroup(cart,'other').subtotalMinor,24690);
  assert.throws(()=>addCartLine(cart,product,variant,1));assert.deepEqual(cart[0],other);
 }
});
test('promotion labels never round up and WhatsApp message round-trips without external contact',()=>{
 for(let old=100;old<=10000;old+=37){for(const price of [old,old-1,Math.floor(old*.7),1]){
  const label=promotionLabel(price,old);if(price===old)assert.equal(label,'');else if(label!=='Promoção')assert.ok(Number(label.slice(1,-1)) <= (old-price)*100/old+1e-8);
 }}
 const message='Arroz (5 kg) × 2 — 780 MT\n& # + %';const url=new URL(whatsappURL('+12025550101',message));assert.equal(url.searchParams.get('text'),message);assert.equal(url.pathname,'/12025550101');
});
class El {
 constructor(tag='div'){this.tagName=tag;this.children=[];this.dataset={};this.attributes={};this.disabled=false;this.open=false;this.style={setProperty(){},getPropertyValue(){return ''},removeProperty(){}};this.classList={toggle(){}};}
 append(...nodes){this.children.push(...nodes)} replaceChildren(...nodes){if(this.children.includes(document.activeElement))document.activeElement=document.body;this.children=nodes} setAttribute(k,v){this.attributes[k]=String(v)} addEventListener(){} querySelectorAll(tag){return this.children.filter(x=>x.tagName===tag)} focus(){if(!this.disabled)document.activeElement=this} scrollIntoView(){} showModal(){this.open=true} close(){this.open=false}
}
function sheet(t){const saved={document:globalThis.document,window:globalThis.window,getComputedStyle:globalThis.getComputedStyle};const nodes=new Map();globalThis.document={body:new El(),activeElement:null,createElement:tag=>new El(tag),getElementById:id=>{if(!nodes.has(id))nodes.set(id,new El());return nodes.get(id)}};globalThis.window={};globalThis.getComputedStyle=()=>({color:'black'});t.after(()=>Object.assign(globalThis,saved));const variants=[{id:'a',name:'A',priceMinor:100,inStock:true},{id:'b',name:'B',priceMinor:200,inStock:true}];let variant=variants[0],quantity=1;const product={title:'Fixture',storeName:'Loja',images:[],variants};const controller=setupProductActionSheet({getSelection:()=>({product,variant,quantity,limit:5}),setVariant:id=>{variant=variants.find(v=>v.id===id)},setQuantity:q=>{quantity=q},onConfirm:async()=>true,formatPrice:String});controller.open('cart');return {controller,variants,select:id=>{variant=variants.find(v=>v.id===id)},node:id=>document.getElementById(id),buttons:()=>document.getElementById('actionVariant').children};}
test('refresh preserves keyboard focus on the selected available variant',t=>{const h=sheet(t);h.buttons()[0].focus();h.variants[0].priceMinor=150;h.controller.refresh();assert.equal(document.activeElement,h.buttons()[0]);assert.equal(h.buttons()[0].attributes['aria-checked'],'true');});
test('refresh moves focus to new selected variant if previous option is unavailable',t=>{const h=sheet(t);h.buttons()[0].focus();h.variants[0].inStock=false;h.select('b');h.controller.refresh();assert.equal(document.activeElement,h.buttons()[1]);});
test('refresh never steals focus from the quantity control',t=>{const h=sheet(t);const control=h.node('btnPdpInc');control.focus();h.controller.refresh();assert.equal(document.activeElement,control);});
