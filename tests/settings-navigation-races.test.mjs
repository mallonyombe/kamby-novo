import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

// Execute the actual settings open/close functions, isolating DOM and network.
// The tests intentionally do not load Supabase or modify any real account.
const source = readFileSync(new URL('../frontend/settings.js',import.meta.url),'utf8');
const functions = source.slice(source.indexOf(' function cancelPendingOpen()') >= 0 ? source.indexOf(' function cancelPendingOpen()') : source.indexOf(' async function open(target,'),source.indexOf(" $('btnProfilePersonal').textContent"));
function deferred(){let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return {promise,resolve,reject};}
function harness(){
 const location=new URL('https://kamby.test/#perfil');
 const account={user:null};const reads=[];const writes=[];const renders=[];const errors=[];
 const view={hidden:true,classList:{add(){},remove(){}},scrollTop:0};
 const element={value:'',type:'password',hidden:true,focus(){},getClientRects(){return [];},querySelector(){return this;}};
 const body={replaceChildren(){},append(){}};
 const runtime={location,view,body,titles:{pessoais:'Dados pessoais',aparencia:'Aparência',entrar:'Entrar'},privateScreens:['pessoais'],
 getAccount:()=>account,loadAccount:()=>{const d=deferred();reads.push(d);return d.promise;},
 openSubscreen(){},closeSubscreen(){},window:{scrollY:0,scrollTo(){}},document:{getElementById:()=>element,querySelector:()=>element,title:''},$:()=>element,
 history:{state:null,pushState(_,__,hash){writes.push(hash);location.hash=hash;},replaceState(_,__,hash){writes.push(hash);location.hash=hash;}},
 confirm(){throw Error('unexpected confirmation');},empty(...args){errors.push(args);},button(){return {};},
 render(){const d=deferred();renders.push(d);return d.promise;}};
 runInNewContext(`let screen='',generation=0,openRequest=0,busy=false,dirty=false,returnScroll=0,returnFocus='',recovery=false,afterSignIn='';
 function renderScreen(){++generation;return render();}
 ${functions}
 globalThis.api={open,close,state:()=>({screen,afterSignIn}),setDirty:value=>dirty=value, cancel:()=>{if(typeof cancelPendingOpen==='function')cancelPendingOpen();}};`,runtime);
 return {location,account,reads,writes,renders,errors,view,...runtime.api};
}

test('private settings lookup must not reopen after navigating away',async()=>{
 const h=harness();const pending=h.open('pessoais');
 assert.equal(h.reads.length,1);h.location.hash='#inicio';h.account.user={id:'u'};h.reads[0].resolve();
 await new Promise(resolve=>setImmediate(resolve));
 // Resolve unexpected rendering too, so the original implementation fails deterministically.
 h.renders.forEach(d=>d.resolve());
 assert.equal(await pending,false);assert.equal(h.view.hidden,true);assert.deepEqual(h.writes,[]);
});
test('newer settings selection wins over an older account lookup',async()=>{
 const h=harness();const old=h.open('pessoais');const current=h.open('aparencia');h.renders[0].resolve();assert.equal(await current,true);
 h.account.user={id:'u'};h.reads[0].resolve();await new Promise(resolve=>setImmediate(resolve));h.renders.forEach(d=>d.resolve());
 assert.equal(await old,false);assert.equal(h.state().screen,'aparencia');assert.deepEqual(h.writes,['#definicoes/aparencia']);
});
test('late error from closed screen must not replace a new instance of the same screen',async()=>{
 const h=harness();const old=h.open('aparencia');h.close(true);const current=h.open('aparencia');
 h.renders[1].resolve();assert.equal(await current,true);h.renders[0].reject(Error('late response'));await old;
 assert.equal(h.errors.length,0);
});
test('private route still redirects a guest to the existing login',async()=>{
 const h=harness();const pending=h.open('pessoais',false);h.reads[0].resolve();await new Promise(resolve=>setImmediate(resolve));h.renders.forEach(d=>d.resolve());
 assert.equal(await pending,true);assert.equal(h.state().screen,'entrar');assert.equal(h.state().afterSignIn,'pessoais');assert.deepEqual(h.writes,['#definicoes/entrar']);
});
test('leaving and returning to the same URL still cancels an earlier lookup',async()=>{
 const h=harness();const pending=h.open('pessoais');h.cancel();h.location.hash='#inicio';h.cancel();h.location.hash='#perfil';
 h.account.user={id:'u'};h.reads[0].resolve();await new Promise(resolve=>setImmediate(resolve));h.renders.forEach(d=>d.resolve());
 assert.equal(await pending,false);assert.equal(h.view.hidden,true);assert.deepEqual(h.writes,[]);
});
test('an account lookup cannot discard edits made while waiting',async()=>{
 const h=harness();const pending=h.open('pessoais');h.setDirty(true);h.account.user={id:'u'};h.reads[0].resolve();await new Promise(resolve=>setImmediate(resolve));h.renders.forEach(d=>d.resolve());
 assert.equal(await pending,false);assert.deepEqual(h.writes,[]);
});
test('the app invalidates pending settings on hash navigation and explicit tab changes, not on internal subscreen opening',()=>{
 const app=readFileSync(new URL('../frontend/index.html',import.meta.url),'utf8');
 assert.ok(/function switchView\(viewId, updateHash\) \{\s*if \(updateHash !== false\) merchantController\?\.settings\.cancelPendingOpen\?\.\(\);/.test(app),'direct tab navigation must invalidate pending openings');
 assert.ok(/async function routeFromHash\(\) \{\s*merchantController\?\.settings\.cancelPendingOpen\?\.\(\);/.test(app),'hash navigation must invalidate pending openings');
 assert.ok(/openSubscreen: \(\) => \{\s*switchView\('perfil', false\);/.test(app),'internal subscreen opening does not invalidate its own request');
});
