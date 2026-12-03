import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {protectModalEdits,requestModalDismiss} from '../frontend/modal-dismiss.js';
import {bindAccountAuth} from '../frontend/account-auth.js';
const source=name=>readFileSync(new URL('../frontend/'+name,import.meta.url),'utf8');
function worker({failOpen=false,failMatch=false,failPut=false,failFetch=false}={}){
 const callbacks={};let fetches=0;const runtime={BUILD_VERSION:'test',BUILD_ASSETS:['index.html','lazy.js'],BUILD_PRECACHE_ASSETS:['index.html'],Request,Response,URL,fetch:async()=>{fetches++;if(failFetch)throw Error('offline');return new Response('valid');},caches:{open:async()=>{if(failOpen)throw Error('cache unavailable');return {match:async()=>{if(failMatch)throw Error('read failed');},put:async()=>{if(failPut)throw Error('quota');}};}},self:{registration:{scope:'https://example.test/'},addEventListener:(n,f)=>callbacks[n]=f}};
 runInNewContext(source('sw.js'),runtime);
 return {get fetches(){return fetches;},fetch(path){let p;callbacks.fetch({request:{url:'https://example.test/'+path,method:'GET',cache:'default',mode:path?'cors':'navigate',headers:new Headers()},respondWith:v=>p=v});return p;},install(){let p;callbacks.install({waitUntil:v=>p=v});return p;}};
}
for(const [label,options] of [['open',{failOpen:true}],['read',{failMatch:true}],['write',{failPut:true}]])for(const path of ['','lazy.js'])test(`PWA ${label} failure does not discard valid network response (${path||'shell'})`,async()=>{const w=worker(options);assert.equal(await (await w.fetch(path)).text(),'valid');assert.equal(w.fetches,1);});
test('install must still fail when precache cannot be written',async()=>{await assert.rejects(worker({failPut:true}).install(),/quota/);});
test('offline shell without cached data returns explicit network error',async()=>{assert.equal((await worker({failFetch:true}).fetch('')).type,'error');});
class Modal extends EventTarget{open=true;isConnected=true;getAttribute(){return null;}querySelectorAll(){return [];}close(){this.open=false;this.dispatchEvent(new Event('close'));}}
function modal(){const dialog=new Modal(),form=new EventTarget();let resolve;protectModalEdits(dialog,form,()=>new Promise(r=>resolve=r));return {dialog,form,answer:v=>resolve(v)};}
test('new edits made while discard confirmation is pending remain intact',async()=>{const h=modal();h.form.dispatchEvent(new Event('input'));requestModalDismiss(h.dialog);h.form.dispatchEvent(new Event('input'));h.answer(true);await Promise.resolve();assert.equal(h.dialog.open,true);});
test('an obsolete discard decision cannot close a reopened dialog',async()=>{const h=modal();h.form.dispatchEvent(new Event('input'));requestModalDismiss(h.dialog);h.dialog.close();h.dialog.open=true;h.form.dispatchEvent(new Event('input'));h.answer(true);await Promise.resolve();assert.equal(h.dialog.open,true);});
test('a detached form cannot be closed by its old confirmation',async()=>{const h=modal();h.form.dispatchEvent(new Event('input'));requestModalDismiss(h.dialog);h.dialog.isConnected=false;h.answer(true);await Promise.resolve();assert.equal(h.dialog.open,true);});
test('change-only edits require confirmation',()=>{const h=modal();h.form.dispatchEvent(new Event('change'));requestModalDismiss(h.dialog);assert.equal(h.dialog.open,true);h.answer(false);});
test('store availability uses a single semantic theme token without changing approved colours',()=>{const css=source('design-tokens.css'),html=source('index.html'),polish=source('buyer-polish.css');assert.match(css,/--ui-store-open:\s*#267353/i);assert.equal((css.match(/--ui-store-open:\s*#74d99e/gi)||[]).length,2);assert.match(html,/\.customer-store-status\[data-open="true"\]\s*\{\s*color:\s*var\(--ui-store-open\)/);assert.doesNotMatch(html,/\.customer-store-status\[data-open="true"\]\s*\{\s*color:\s*#/);assert.doesNotMatch(polish,/--store-status-open/);});
async function withAuth({signInError=null,refreshError=null}={}){
 const names=['document','navigator','window','MutationObserver','fetch','getComputedStyle'];const original=Object.fromEntries(names.map(n=>[n,Object.getOwnPropertyDescriptor(globalThis,n)]));const elements=new Map(),messages=[];let refresh=0;
 const byId=id=>{if(!elements.has(id)){const attrs=new Map();elements.set(id,{id,hidden:id==='accountSocial',disabled:false,type:'password',value:id==='accountIdentity'?'buyer@example.test':'password',events:{},style:{getPropertyValue:()=>'',setProperty(){},removeProperty(){}},classList:{toggle(){}},setAttribute:(k,v)=>attrs.set(k,v),getAttribute:k=>attrs.get(k),addEventListener(k,f){this.events[k]=f;}});}return elements.get(id);};
 const put=(n,v)=>Object.defineProperty(globalThis,n,{value:v,writable:true,configurable:true});
 try{put('document',{getElementById:byId});put('navigator',{onLine:true});put('window',{location:{origin:'https://example.test'},addEventListener(){}});put('MutationObserver',class{observe(){}});put('getComputedStyle',()=>({color:'black'}));
 bindAccountAuth({platform:{auth:{signInWithPassword:async()=>({error:signInError})}},catalogueConfig:{},waitForAccount:async()=>{},loadAccount:async()=>{refresh++;if(refreshError)throw refreshError;},message:(...v)=>messages.push(v)});
 await byId('profileLoginForm').events.submit({preventDefault(){}});return {messages,refresh,password:byId('accountPassword').value,disabled:byId('btnAccountSignIn').disabled};
 }finally{for(const n of names){if(original[n])Object.defineProperty(globalThis,n,original[n]);else delete globalThis[n];}}
}
test('successful authentication followed by refresh failure is not a credential failure',async()=>{const h=await withAuth({refreshError:Error('network')});assert.equal(h.refresh,1);assert.equal(h.password,'');assert.equal(h.disabled,false);assert.match(h.messages.at(-1)[1],/sessão iniciada/i);});
test('invalid credentials do not refresh the account',async()=>{const h=await withAuth({signInError:{code:'invalid_credentials'}});assert.equal(h.refresh,0);assert.match(h.messages.at(-1)[1],/incorretos/);});
