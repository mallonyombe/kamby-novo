import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {decodeRouteSegment,hasInvalidRouteSegment,navigateMain,isAuthCallback} from '../frontend/navigation.js';
import {createRecoveryLatch} from '../frontend/account-recovery.js';
import {probeEditorContract} from '../frontend/catalogue-contract.js';
import {readCartFromStorage,withCartWriteLock} from '../frontend/commerce-domain.js';
import {bindAccountAuth} from '../frontend/account-auth.js';
const source=name=>readFileSync(new URL('../frontend/'+name,import.meta.url),'utf8');

test('malformed route fragments do not throw, valid encoded IDs are preserved',()=>{
 for(const hash of ['#loja/%','#produto/%C0%AF','#definicoes/%ZZ','#carrinho/loja/','#lojista/%00'])assert.equal(hasInvalidRouteSegment(hash),true,hash);
 for(const hash of ['#inicio','#pesquisa?q=%','#produto/abc%2Fdef','#definicoes/entrar','#loja/abc'])assert.equal(hasInvalidRouteSegment(hash),false,hash);
 assert.equal(decodeRouteSegment('abc%2Fdef'),'abc/def');assert.equal(decodeRouteSegment('%20'),null);
});
test('main tabs append history without duplicating the same destination',()=>{
 const states=[];const history={pushState:(...args)=>states.push(args)};
 navigateMain(history,'#inicio','#lojas');navigateMain(history,'#lojas','#lojas');navigateMain(history,'#lojas','#perfil');
 assert.deepEqual(states.map(v=>v[2]),['#lojas','#perfil']);
});
test('auth callback detection does not confer password recovery rights',()=>{
 assert.equal(isAuthCallback('?code=test',''),true);
 assert.equal(isAuthCallback('?account=recovery',''),true);
 assert.equal(isAuthCallback('','#access_token=x&type=recovery'),true);
 assert.equal(isAuthCallback('','#produto/1'),false);
 const latch=createRecoveryLatch();latch.observe('SIGNED_IN',{user:{id:'a'}});assert.equal(latch.consume(),null);
 latch.observe('PASSWORD_RECOVERY',{user:{id:'a'}});assert.equal(latch.consume(),'a');assert.equal(latch.consume(),null);
 latch.observe('PASSWORD_RECOVERY',{user:{id:'a'}});latch.observe('SIGNED_OUT',null);assert.equal(latch.consume(),null);
 latch.observe('PASSWORD_RECOVERY',{user:{id:'a'}});latch.observe('SIGNED_IN',{user:{id:'b'}});assert.equal(latch.consume(),null);
});
test('catalogue contract distinguishes confirmed legacy schema from connection errors',async()=>{
 const mock=(status,body={})=>async()=>new Response(JSON.stringify(body),{status});
 assert.equal(await probeEditorContract(mock(200)),true);
 assert.equal(await probeEditorContract(mock(400,{code:'42703'})),false);
 assert.equal(await probeEditorContract(mock(400,{code:'PGRST204'})),false);
 for(const status of [401,403,429,500,503])await assert.rejects(probeEditorContract(mock(status)));
 await assert.rejects(probeEditorContract(mock(400,{code:'OTHER'})));
 await assert.rejects(probeEditorContract(async()=>{throw Error('offline');}));
});
test('cart display recovers valid lines but strict writes refuse corrupt storage',()=>{
 const line={storeId:'s',productId:'p',quantity:1};let writes=0;
 const storage={getItem:key=>key==='kamby_cart'?JSON.stringify([null,line]):null,setItem(){writes++;},removeItem(){writes++;}};
 assert.deepEqual(readCartFromStorage(storage,undefined,{migrate:false}),[line]);
 assert.throws(()=>readCartFromStorage(storage,undefined,{strict:true}));assert.equal(writes,0);
 const malformed={...storage,getItem:key=>key==='kamby_cart'?'{not json':null};
 assert.throws(()=>readCartFromStorage(malformed,undefined,{strict:true}));
 const denied={...storage,getItem(){throw Error('storage denied');}};
 assert.throws(()=>readCartFromStorage(denied,undefined,{strict:true}));
});
test('cart write lock serialises cooperating writers and fallback still executes',async()=>{
 let tail=Promise.resolve(),quantity=0;const locks={request(name,options,action){assert.equal(name,'kamby:cart-write');assert.equal(options.mode,'exclusive');const result=tail.then(action);tail=result.catch(()=>{});return result;}};
 await Promise.all([withCartWriteLock(locks,async()=>{const value=quantity;await Promise.resolve();quantity=value+1;}),withCartWriteLock(locks,()=>{quantity++;})]);
 assert.equal(quantity,2);await withCartWriteLock(undefined,()=>{quantity++;});assert.equal(quantity,3);
});
test('theme applies even when browser storage denies persistence',()=>{
 const root={dataset:{},style:{}};let meta='';const listeners={};let change;
 const runtime={document:{documentElement:root,querySelector:()=>({setAttribute:(k,v)=>meta=v})},localStorage:{getItem(){throw Error('denied');},setItem(){throw Error('denied');}},readTheme:()=> 'auto',matchMedia:()=>({matches:false,addEventListener:(_,fn)=>{change=fn;}}),window:{addEventListener:(name,fn)=>listeners[name]=fn}};
 runInNewContext(source('theme.js').replace(/^import .*\n/,'').replace('export function','function')+'\nglobalThis.apply=applyTheme;',runtime);
 assert.equal(runtime.apply('dark'),false);assert.equal(root.dataset.theme,'dark');assert.equal(root.style.colorScheme,'dark');assert.equal(meta,'#111113');change();assert.equal(root.dataset.theme,'dark');
 assert.equal(runtime.apply('light',false),true);assert.equal(meta,'#F6F7F9');
});
test('shared login controller enables Google for both editors and retries failed provider discovery',async()=>{
 const elements=new Map();let observer;const listeners={};let calls=0,oauth=0;const original={};
 const names=['document','navigator','window','MutationObserver','fetch','getComputedStyle'];for(const name of names)original[name]=Object.getOwnPropertyDescriptor(globalThis,name);
 const put=(name,value)=>Object.defineProperty(globalThis,name,{value,writable:true,configurable:true});
 function element(id){const attributes=new Map();return {id,hidden:id==='btnGoogleSignIn',disabled:false,type:'password',value:'',events:{},style:{getPropertyValue:()=>'',setProperty(){},removeProperty(){}},classList:{toggle(){}},setAttribute:(k,v)=>attributes.set(k,v),getAttribute:k=>attributes.get(k),addEventListener(type,fn){this.events[type]=fn;}};}
 const byId=id=>{if(!elements.has(id))elements.set(id,element(id));return elements.get(id);};
 try{
  put('document',{getElementById:byId});put('navigator',{onLine:true});put('window',{location:{origin:'https://example.test'},addEventListener:(type,fn)=>listeners[type]=fn});put('MutationObserver',class{constructor(fn){observer=fn;}observe(){}});put('getComputedStyle',()=>({color:'black'}));
  put('fetch',async()=>{calls++;if(calls===1)throw Error('offline');return new Response(JSON.stringify({external:{google:true}}));});
  bindAccountAuth({platform:{auth:{signInWithOAuth:async({provider})=>{assert.equal(provider,'google');oauth++;return {error:null};}}},catalogueConfig:{supabaseUrl:'https://example.test',publishableKey:'test'},loadAccount:async()=>{},waitForAccount:async()=>{},message:()=>{}});
  await new Promise(resolve=>setImmediate(resolve));assert.equal(byId('btnGoogleSignIn').hidden,true);
  listeners.online();await new Promise(resolve=>setImmediate(resolve));assert.equal(byId('btnGoogleSignIn').hidden,false);
  await byId('btnGoogleSignIn').events.click();assert.equal(oauth,1);
  byId('btnShowAccountPassword').events.click();assert.equal(byId('accountPassword').type,'text');
  for(const file of ['merchant-advanced.js','merchant-legacy.js'])assert.match(source(file),/bindAccountAuth\(\{platform,catalogueConfig/);
 }finally{for(const name of names){if(original[name])Object.defineProperty(globalThis,name,original[name]);else delete globalThis[name];}}
});
test('PWA installs in waiting state rather than forcing activation under an open client',async()=>{
 const callbacks={};let forced=0;
 runInNewContext(source('sw.js'),{BUILD_VERSION:'test',BUILD_ASSETS:[],BUILD_PRECACHE_ASSETS:[],URL,Request,Response,fetch:async()=>new Response('asset'),caches:{open:async()=>({put:async()=>{}})},self:{registration:{scope:'https://example.test/'},addEventListener:(name,fn)=>callbacks[name]=fn,skipWaiting:()=>{forced++;}}});
 let pending;callbacks.install({waitUntil:p=>pending=p});await pending;assert.equal(forced,0);
});
test('approved login markup and private database contracts remain in place',()=>{
 const html=source('index.html');assert.match(html,/id="profileLoginForm"/);assert.match(html,/id="btnGoogleSignIn"/);assert.doesNotMatch(html,/id="viewLogin"|login\.css/);
 assert.match(source('settings.js'),/getAccount\(\)\.user\?\.id!==userId/);
 assert.match(html,/withCartWriteLock\(navigator\.locks/);
});
