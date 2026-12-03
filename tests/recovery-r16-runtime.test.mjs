import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {preparePhoto} from '../frontend/prepare-photo.js';
const source = name => readFileSync(new URL('../frontend/'+name, import.meta.url),'utf8');
function worker(response = new Response('asset')) {
  const callbacks = new Map(), writes = [], reads = [];
  runInNewContext(source('sw.js'), {BUILD_VERSION:'test',BUILD_ASSETS:['index.html','lazy.js'],BUILD_PRECACHE_ASSETS:['index.html'],Request,Response,URL,
    fetch:async()=>response.clone(),caches:{open:async()=>({match:async key=>{reads.push(key);},put:async(key,res)=>{writes.push(key);}})},
    self:{registration:{scope:'https://example.test/'},addEventListener:(name,cb)=>callbacks.set(name,cb)}});
  return {writes,reads,fetch(headers={}){let result;callbacks.get('fetch')({request:{url:'https://example.test/lazy.js',method:'GET',mode:'cors',cache:'default',headers:new Headers(headers)},respondWith:p=>result=p});return result;},install(){let p;callbacks.get('install')({waitUntil:v=>p=v});return p;}};
}
test('range and conditional range requests bypass the full-resource cache',()=>{
  for(const headers of [{Range:'bytes=0-10'},{'If-Range':'"etag"'}]){const w=worker();assert.equal(w.fetch(headers),undefined);assert.equal(w.reads.length,0);}
});
for(const [name,make] of [['partial',()=>new Response('partial',{status:206})],['empty',()=>new Response(null,{status:204})],['vary wildcard',()=>new Response('asset',{headers:{Vary:'*'}})],['vary cookie',()=>new Response('asset',{headers:{Vary:'Accept-Encoding, Cookie'}})]]){
  test(`runtime does not store ${name} as a full public asset`,async()=>{const w=worker(make());assert.ok(await w.fetch());assert.equal(w.writes.length,0);});
  test(`installation rejects ${name} before writing`,async()=>{const w=worker(make());await assert.rejects(w.install(),/não pode integrar/);assert.equal(w.writes.length,0);});
}
test('ordinary versioned public asset is still cached',async()=>{const w=worker(new Response('asset',{headers:{Vary:'Accept-Encoding'}}));assert.equal(await (await w.fetch()).text(),'asset');assert.equal(w.writes.length,1);});
function installUI(){const listeners=new Map(),buttons=new Map(),invite={hidden:true},messages=[];const nodes=new Map([['#kambyInstallInvite',invite]]);for(const id of ['#kambyInstallAccept','#kambyInstallDismiss'])nodes.set(id,{addEventListener:(_,cb)=>buttons.set(id,cb)});runInNewContext(source('pwa.js').replace("import { trackAnalytics } from './analytics.js';",''),{document:{querySelector:id=>nodes.get(id)},navigator:{},localStorage:{getItem:()=>null,setItem(){}},matchMedia:()=>({matches:false,addEventListener(){}}),window:{addEventListener:(n,f)=>listeners.set(n,f),dispatchEvent:e=>messages.push(e)},CustomEvent:class{constructor(n,o){this.detail=o.detail;}},trackAnalytics(){}});return {invite,messages,ready(prompt){listeners.get('beforeinstallprompt')({preventDefault(){},...prompt});},accept:()=>buttons.get('#kambyInstallAccept')(),installed:()=>listeners.get('appinstalled')()};}
test('a failed installation prompt cannot be reused',async()=>{const h=installUI();let calls=0;h.ready({prompt:async()=>{calls++;throw Error('consumed');}});await h.accept();assert.equal(h.messages.length,1);assert.equal(h.invite.hidden,true);await h.accept();assert.equal(calls,1);});
test('a newly issued install event does not allow a second concurrent prompt',async()=>{const h=installUI();let release;let calls=0;h.ready({prompt:()=>new Promise(r=>release=r),userChoice:Promise.resolve({outcome:'accepted'})});const first=h.accept();h.ready({prompt:async()=>{calls++;},userChoice:Promise.resolve({outcome:'accepted'})});const hidden=h.invite.hidden;await h.accept();release();await first;assert.equal(hidden,true);assert.equal(calls,0);assert.equal(h.invite.hidden,true);});
test('a failed old prompt never overwrites a newly issued event',async()=>{const h=installUI();let fail;let oldCalls=0,newCalls=0;h.ready({prompt:()=>{oldCalls++;return new Promise((_,r)=>fail=r);}});const first=h.accept();h.ready({prompt:async()=>{newCalls++;},userChoice:Promise.resolve({outcome:'accepted'})});fail(Error('old'));await first;const second=h.accept();if(oldCalls>1)fail(Error('consumed'));await second;assert.equal(oldCalls,1);assert.equal(newCalls,1);});
test('invalid photo dimensions are rejected before allocating a canvas and bitmap is released',async t=>{const old={document:globalThis.document,createImageBitmap:globalThis.createImageBitmap};t.after(()=>Object.assign(globalThis,old));let allocated=0,closed=0;globalThis.document={createElement:()=>{allocated++;return {getContext:()=>({drawImage(){}}),toBlob:cb=>cb(new Blob(['x']))};}};globalThis.createImageBitmap=async()=>({width:0,height:100,close(){closed++;}});await assert.rejects(preparePhoto(new Blob(['x']),1600),/resolução/);assert.equal(allocated,0);assert.equal(closed,1);});
test('invalid target size does not start image decoding',async t=>{const old=globalThis.createImageBitmap;t.after(()=>{globalThis.createImageBitmap=old;});let decoded=0;globalThis.createImageBitmap=async()=>{decoded++;throw Error('unexpected decode');};await assert.rejects(preparePhoto(new Blob(['x']),NaN),/resolução/);assert.equal(decoded,0);});
