import test from 'node:test';
import assert from 'node:assert/strict';
import {bindAccountAuth} from '../frontend/account-auth.js';
function deferred(){let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};}
async function withAuth(run){
 const elements=new Map(),calls=[],messages=[],jobs=[];const names=['document','navigator','window','MutationObserver','fetch','getComputedStyle'];const original=Object.fromEntries(names.map(name=>[name,Object.getOwnPropertyDescriptor(globalThis,name)]));
 function element(id){const attrs=new Map();return {id,hidden:id==='btnGoogleSignIn',disabled:false,type:'password',value:id==='accountIdentity'?'buyer@example.test':'test-password',events:{},style:{getPropertyValue:()=>'',setProperty(){},removeProperty(){}},classList:{toggle(){}},setAttribute:(k,v)=>attrs.set(k,v),getAttribute:k=>attrs.get(k),addEventListener(type,fn){this.events[type]=fn;}};}
 const byId=id=>{if(!elements.has(id))elements.set(id,element(id));return elements.get(id);};
 const put=(name,value)=>Object.defineProperty(globalThis,name,{value,writable:true,configurable:true});
 function start(kind){calls.push(kind);const d=deferred();jobs.push(d);return d.promise;}
 try{
  put('document',{getElementById:byId});put('navigator',{onLine:true});put('window',{location:{origin:'https://kamby.test'},addEventListener(){}});put('MutationObserver',class{observe(){}});put('getComputedStyle',()=>({color:'black'}));put('fetch',async()=>new Response(JSON.stringify({external:{google:true}})));
  bindAccountAuth({platform:{auth:{signInWithPassword:()=>start('password'),signInWithOAuth:()=>start('google')}},catalogueConfig:{supabaseUrl:'https://kamby.test',publishableKey:'test'},loadAccount:async()=>{},waitForAccount:async()=>{},message:(...v)=>messages.push(v)});
  await new Promise(r=>setImmediate(r));
  await run({calls,jobs,messages,byId,password:()=>byId('profileLoginForm').events.submit({preventDefault(){}}),google:()=>byId('btnGoogleSignIn').events.click()});
 }finally{for(const name of names){if(original[name])Object.defineProperty(globalThis,name,original[name]);else delete globalThis[name];}}
}
test('password login excludes a concurrent Google attempt',()=>withAuth(async h=>{
 const p=h.password();const q=h.google();const blocked=h.byId('btnGoogleSignIn').disabled;h.jobs.forEach(d=>d.resolve({error:null}));await Promise.all([p,q]);
 assert.deepEqual(h.calls,['password']);assert.equal(blocked,true);assert.equal(h.byId('btnGoogleSignIn').disabled,false);
}));
test('Google login excludes concurrent password submit and unlocks after failure',()=>withAuth(async h=>{
 const p=h.google();const q=h.password();const blocked=h.byId('btnAccountSignIn').disabled;h.jobs.forEach(d=>d.resolve({error:{code:'offline'}}));await Promise.all([p,q]);
 assert.deepEqual(h.calls,['google']);assert.equal(blocked,true);assert.equal(h.byId('btnAccountSignIn').disabled,false);
 const retry=h.password();h.jobs.at(-1).resolve({error:null});await retry;assert.deepEqual(h.calls,['google','password']);
}));
test('offline attempt makes no authentication request and does not lock the other method',()=>withAuth(async h=>{
 navigator.onLine=false;await h.password();await h.google();assert.deepEqual(h.calls,[]);assert.equal(h.byId('btnGoogleSignIn').disabled,false);assert.equal(h.byId('btnAccountSignIn').disabled,false);
}));
