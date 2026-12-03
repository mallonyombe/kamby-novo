import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {canonicalAccountHash,hasInvalidRouteSegment,mainRouteDestination} from '../frontend/navigation.js';
const source=readFileSync(new URL('../frontend/index.html',import.meta.url),'utf8');
const start=source.indexOf('      async function routeFromHash()');
const body=source.slice(start,source.indexOf('      listenForNavigation(window, routeFromHash);',start));
function deferred(){let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};}
function harness(){
 const location=new URL('https://kamby.test/#lojista/s');let merchantOpen=true;const calls=[],reads=[],writes=[];
 const hidden={hidden:true};const merchantController={isOpen:()=>merchantOpen,currentRoute:()=>merchantOpen?'#lojista/s':null,canLeave(){const d=deferred();reads.push(d);return d.promise;},close(){merchantOpen=false;calls.push('close');},open:async id=>calls.push('merchant:'+id),settings:{cancelPendingOpen(){},isOpen:()=>false}};
 const runtime={location,window:{location},history:{state:null,pushState(_a,_b,hash){writes.push(hash);location.hash=hash;},replaceState(_a,_b,hash){writes.push(hash);location.hash=hash;}},merchantController,document:{getElementById:()=>({hash:'#loja/s'})},viewStoreCart:hidden,viewPDP:hidden,viewStorefront:hidden,productAction:{close(){}},cancelPendingStoreCart(){},canonicalAccountHash,hasInvalidRouteSegment,mainRouteDestination,switchView:dest=>calls.push(dest),openStoreCart:async id=>calls.push('cart:'+id)};
 // R5 has no generation/exit slot. Declare them in the harness for the R6 function.
 runInNewContext('let routeGeneration=0, pendingMerchantExit=null;\n'+body+'\nglobalThis.route=routeFromHash;',runtime);
 return {location,calls,reads,writes,route:runtime.route,open:()=>merchantOpen};
}
test('latest destination wins while merchant exit confirmation is pending',async()=>{
 const h=harness();h.location.hash='#inicio';const first=h.route();h.location.hash='#carrinho/loja/s';const second=h.route();
 // Resolve every request even on R5; avoid a dangling test.
 h.reads.forEach(d=>d.resolve(true));await Promise.all([first,second]);
 assert.equal(h.reads.length,1);assert.deepEqual(h.calls,['close','cart:s']);
});
test('cancelling entry into store cart restores current merchant route',async()=>{
 const h=harness();h.location.hash='#carrinho/loja/s';const p=h.route();h.reads[0].resolve(false);await p;
 assert.equal(h.open(),true);assert.equal(h.location.hash,'#lojista/s');assert.deepEqual(h.calls,[]);
});
test('a stale refusal cannot overwrite a newer merchant destination',async()=>{
 const h=harness();h.location.hash='#inicio';const p=h.route();h.location.hash='#lojista/s';await h.route();h.reads[0].resolve(false);await p;
 assert.deepEqual(h.writes,[]);assert.equal(h.location.hash,'#lojista/s');
});
test('opening a different merchant shop must respect the exit confirmation',async()=>{
 const h=harness();h.location.hash='#lojista/t';const p=h.route();if(h.reads.length)h.reads[0].resolve(false);await p;
 assert.equal(h.reads.length,1);assert.equal(h.location.hash,'#lojista/s');assert.deepEqual(h.calls,[]);
});
test('ordinary confirmed departure still closes merchant and navigates',async()=>{
 const h=harness();h.location.hash='#inicio';const p=h.route();h.reads[0].resolve(true);await p;assert.deepEqual(h.calls,['close','inicio']);
});
