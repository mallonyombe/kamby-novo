import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {storeCartGroup,variantLimit} from '../frontend/commerce-domain.js';
const source=readFileSync(new URL('../frontend/index.html',import.meta.url),'utf8');
function section(start,end){return source.slice(source.indexOf(start),source.indexOf(end,source.indexOf(start)));}
function deferred(){let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b;});return {promise,resolve,reject};}
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function harness({empty=false,holdLock=false}={}){
 const location=new URL('https://kamby.test/#carrinho');const writes=[],renders=[],contacts=[],fetches=[],checks=[],loads=[],locks=[];
 const makeElement=()=>{const classes=new Set();return {hidden:true,disabled:false,scrollTop:0,textContent:'',classList:{add:k=>classes.add(k),remove:k=>classes.delete(k),contains:k=>classes.has(k)},replaceChildren(...args){this.children=args;this.textContent='';},setAttribute(){},addEventListener(type,fn){this[type]=fn;}};};
 const elements=new Map();const byId=id=>{if(!elements.has(id))elements.set(id,makeElement());return elements.get(id);};
 const viewStoreCart=makeElement(),viewPDP=makeElement(),viewStorefront=makeElement();
 const storesState={loaded:false,stores:[]};
 let cart=empty?[]:['a','b'].map(id=>({storeId:id,storeName:id.toUpperCase(),storePhone:'258840000000',productId:id+'p',variantId:'',productTitle:'Item '+id,priceMinor:100,quantity:1}));
 let mutations=0;
 const runtime={availabilityChecks:new WeakMap(),location,history:{state:null,pushState(state,_,hash){this.state=state;location.hash=hash;writes.push(hash);},replaceState(state,_,hash){this.state=state;location.hash=hash;writes.push(hash);}},window:{location,scrollY:0,addEventListener(){}},document:{getElementById:byId,createElement:makeElement,body:makeElement(),title:''},viewStoreCart,viewPDP,viewStorefront,storesState,productAction:{close(){}},floatingNavbar:makeElement(),setMainNavigationInert(){},readCart:()=>structuredClone(cart),storeCartGroup,variantLimit,
 loadStores(){const d=deferred();loads.push(d);return d.promise;},
 renderStoreCart(){renders.push(runtime.api.state().storeId);const group=storeCartGroup(cart,runtime.api.state().storeId);const button=byId('btnStoreCartWhatsApp');button.disabled=!group?.items.length||button.classList.contains('is-pending');},renderCartView(){},updateScopedCartBadges(){},
 setButtonBusy(button,busy){button.classList[busy?'add':'remove']('is-pending');},trackStoreEvent(){},isTestContact:()=>false,
 fetchPDPProduct(id){const d=deferred();fetches.push({id,...d});return d.promise;},
 async mutateCart(change){if(holdLock){const d=deferred();locks.push(d);await d.promise;}const result=change(structuredClone(cart));if(!result)return;cart=result.cart;mutations++;return result.result;},
 firstRelation:x=>x,displayStoreName:x=>x.name,formatPrice:x=>String(x),catalogueRequest(){},requireStoreOpen(_,id){const d=deferred();checks.push({id,...d});return d.promise;},
 openTestContact(...args){contacts.push(args);return true;},whatsappURL:()=> 'https://wa.me/258840000000'};
 const declarations=section('      const scopedCart=','      const feedbackToast');
 const functions=section('      async function dispatchStoreWhatsApp(group)','      function createCartProductLink(item)')+'\n'+section('      async function openStoreCart(','      window.addEventListener(\'kamby:cart-updated\'');
 runInNewContext(declarations+'\n'+functions+'\nglobalThis.api={open:openStoreCart,close:closeStoreCart,state:()=>({...scopedCart}),checkout:()=>document.getElementById("btnStoreCartWhatsApp").onclick({currentTarget:document.getElementById("btnStoreCartWhatsApp")})};',runtime);
 const row=(id,price=100)=>({title:'Item '+id,price_minor:price,stock_status:'in',variants:[],store:{id,name:id.toUpperCase(),is_open:true,whatsapp_e164:'258840000000'}});
 return {...runtime.api,location,storesState,viewStoreCart,byId,writes,renders,contacts,fetches,checks,loads,locks,row,mutations:()=>mutations};
}
test('older directory lookup cannot replace a newer cart choice on the same source URL',async()=>{
 const h=harness({empty:true});const old=h.open('a');assert.equal(h.loads.length,1);await h.open('b',false,'B');h.loads[0].resolve();await old;assert.equal(h.state().storeId,'b');assert.equal(h.state().name,'B');assert.deepEqual(h.writes,[]);assert.deepEqual(h.renders,['b']);
});
test('closing a pending cart cancels its lookup even if the hash stays the same',async()=>{
 const h=harness({empty:true});const old=h.open('a');h.close();h.loads[0].resolve();await old;assert.equal(h.viewStoreCart.hidden,true);assert.deepEqual(h.writes,[]);
});
test('a late checkout cannot contact WhatsApp after closing and reopening the same store',async()=>{
 const h=harness();await h.open('a');const old=h.checkout();h.fetches[0].resolve(h.row('a'));await tick();assert.equal(h.checks.length,1);h.close();await h.open('a');h.checks[0].resolve();await old;assert.equal(h.contacts.length,0);
});
test('a late catalogue error cannot overwrite a different store notice',async()=>{
 const h=harness();await h.open('a');const old=h.checkout();h.close();await h.open('b');h.fetches[0].reject(Error('Erro antigo'));await old;assert.equal(h.byId('storeCartNotice').hidden,true);assert.equal(h.byId('storeCartNotice').textContent,'');
});
test('an old checkout must not unlock or scroll a newly pending checkout',async()=>{
 const h=harness();await h.open('a');h.viewStoreCart.scrollTop=17;const old=h.checkout();h.close();await h.open('b');const button=h.byId('btnStoreCartWhatsApp');const active=h.checkout();assert.equal(h.fetches.length,2);h.viewStoreCart.scrollTop=93;h.fetches[0].reject(Error('old'));await old;assert.equal(button.classList.contains('is-pending'),true);assert.equal(button.disabled,true);assert.equal(h.viewStoreCart.scrollTop,93);h.fetches[1].reject(Error('new'));await active;assert.equal(button.classList.contains('is-pending'),false);
});
test('a checkout cancelled while waiting for the cart lock cannot rewrite prices',async()=>{
 const h=harness({holdLock:true});await h.open('a');const old=h.checkout();h.fetches[0].resolve(h.row('a',200));await tick();assert.equal(h.locks.length,1);h.close();await h.open('b');h.locks[0].resolve();await old;assert.equal(h.mutations(),0);assert.equal(h.byId('storeCartNotice').hidden,true);
});
test('an uninterrupted checkout still validates the catalogue and contacts the correct store',async()=>{
 const h=harness();await h.open('a');const active=h.checkout();h.fetches[0].resolve(h.row('a'));await tick();h.checks[0].resolve();await active;assert.equal(h.contacts.length,1);assert.equal(h.contacts[0][2],'A');assert.equal(h.mutations(),1);assert.equal(h.byId('btnStoreCartWhatsApp').disabled,false);
});
test('a changed price still requires customer review and never opens WhatsApp',async()=>{
 const h=harness();await h.open('a');const active=h.checkout();h.fetches[0].resolve(h.row('a',250));await active;
 assert.equal(h.mutations(),1);assert.equal(h.contacts.length,0);assert.equal(h.checks.length,0);assert.equal(h.byId('storeCartNotice').hidden,false);assert.match(h.byId('storeCartNotice').textContent,/preços foram atualizados/);
});
test('a closed store still blocks checkout with the existing validation message',async()=>{
 const h=harness();await h.open('a');const active=h.checkout();const row=h.row('a');row.store.is_open=false;h.fetches[0].resolve(row);await active;
 assert.equal(h.mutations(),0);assert.equal(h.contacts.length,0);assert.match(h.byId('storeCartNotice').textContent,/loja está indisponível/);
});
test('hash navigation and direct product, store and tab transitions cancel pending cart opens',()=>{
 for(const [start,end] of [['async function routeFromHash()','const requestedHash'],['function switchView(viewId, updateHash)','if(!viewStoreCart.hidden)'],['async function openStorefront(storeId, pushHistory','const hash'],['async function openPDP(productId, pushHistory','if (!productId)']]){
  assert.match(section(start,end),/cancelPendingStoreCart\(\)/,start);
 }
});
