import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const read=name=>readFileSync(new URL('../frontend/'+name,import.meta.url),'utf8');
const html=read('index.html'),composer=read('product-composer.js'),workspace=read('merchant-workspace.js');
const deferred=()=>{let resolve,reject;const promise=new Promise((r,j)=>{resolve=r;reject=j});return {promise,resolve,reject}};
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const extract=(src,from,to,context)=>runInNewContext('('+src.slice(src.indexOf(from),src.indexOf(to,src.indexOf(from))).trim()+')',context);
function editorHarness(){
 const decision=deferred(),old={id:'p'},fresh={id:'q'},calls=[];
 const node={reset(){},after(){},replaceChildren(){}};
 const context={dialog:{open:true,close(){this.open=false;calls.push('close')}},dirty:true,busy:false,uncertain:null,model:old,chooseExit:()=>decision.promise,saveDraft:()=>calls.push('draft'),exitDialog:null,categoryPicker:{open:false},details:{open:false},historyEntry:null,document:{body:{classList:{remove(){}}}},release(){},clearFieldProblem(){},q:()=>node,fail(){},setButtonBusy(){},lock(){}};
 return {context,decision,old,fresh,calls,close:extract(composer,'async function close(force=false)','\n function back()',context)};
}
for(const choice of ['discard','draft'])test('old '+choice+' decision cannot affect the newly opened product',async()=>{const h=editorHarness();const p=h.close();h.context.model=h.fresh;h.decision.resolve(choice);assert.equal(await p,false);assert.equal(h.context.model,h.fresh);assert.deepEqual(h.calls,[]);});
test('current discard closes the editor',async()=>{const h=editorHarness();const p=h.close();h.decision.resolve('discard');assert.equal(await p,true);assert.deepEqual(h.calls,['close']);});
test('current draft decision saves rather than closing',async()=>{const h=editorHarness();const p=h.close();h.decision.resolve('draft');assert.equal(await p,false);assert.deepEqual(h.calls,['draft']);});
function photoHarness({rejectRefresh=false,rejectSave=false}={}){
 const store={id:'s',updated_at:'old',name:'shop',whatsapp_e164:'+258840000000'},next={...store,updated_at:'new'},notices=[],success=[],removed=[];
 const context={view:{hidden:false},state:{store},storeBusy:false,canPrepareStore:()=>true,navigator:{onLine:true},$:()=>({}),setButtonBusy(){},profileNotice:m=>notices.push(m),profileSaved:m=>success.push(m),storeAssets:{},onStoreChanged(){},renderProfile(){},onChanged:async()=>{if(rejectRefresh)throw Error('refresh')},syncStorePhotoButton(){},platform:{rpc:async()=>rejectSave?{error:{code:'40001'}}:{data:next},storage:{from:()=>({remove:async a=>{removed.push(a);return {}}})}}};
 return {context,store,next,notices,success,removed,save:extract(workspace,'async function saveStorePhoto(','\n form.addEventListener(\'invalid\'',context)};
}
test('confirmed photo removal followed by refresh failure must not claim save failed',async()=>{const h=photoHarness({rejectRefresh:true});await h.save(null);assert.equal(h.context.state.store,h.next);assert.equal(h.success.length,1);assert.equal(h.notices.length,1);assert.match(h.notices[0],/atualiz|actualiz/i);assert.doesNotMatch(h.notices[0],/Não foi possível guardar a fotografia/);assert.deepEqual(h.removed,[]);});
test('unconfirmed conflicting photo write still reports a write error',async()=>{const h=photoHarness({rejectSave:true});await h.save(null);assert.equal(h.context.state.store,h.store);assert.equal(h.success.length,0);assert.match(h.notices[0],/mudou noutra sessão/);});
test('normal photo removal reports success once',async()=>{const h=photoHarness();await h.save(null);assert.equal(h.success.length,1);assert.equal(h.notices.length,0);});
function directoryHarness(){
 const requests=[],render=[],state={stores:[],activeLocation:'all',loading:false,loaded:false,pending:null,scrollPosition:0};
 const context={storesState:state,fetchApprovedStores:()=>{const d=deferred();requests.push(d);return d.promise},renderStoresLoading:()=>render.push('loading'),renderStoreFilters:()=>render.push('filters'),renderStoresList:()=>render.push('list'),console:{error(){}},storesListContainer:{setAttribute(){},replaceChildren(){render.push('error')}},createFeedState(){return {}}};
 return {requests,render,state,load:extract(html,'async function loadStores(forceReload)','\n      const storefrontDiscovery',context)};
}
test('multiple forced refreshes while a fetch is active share one trailing fetch',async()=>{const h=directoryHarness();const a=h.load(false),b=h.load(true),c=h.load(true),d=h.load(true);h.requests[0].resolve([{id:'a'}]);await tick();assert.equal(h.requests.length,2);h.requests[1].resolve([{id:'b'}]);await tick();const n=h.requests.length;for(const p of h.requests.slice(2))p.resolve([{id:'b'}]);if(n>2){await tick();for(const p of h.requests.slice(3))p.resolve([{id:'b'}]);}await Promise.all([a,b,c,d]);assert.equal(n,2);assert.equal(h.requests.length,2);assert.equal(h.state.stores[0].id,'b');});
test('a failed forced refresh does not mark the failed directory as loaded',async()=>{const h=directoryHarness();const a=h.load(false);h.requests[0].resolve([{id:'a'}]);await a;const b=h.load(true);h.requests[1].reject(Error('offline'));await b;assert.equal(h.state.loaded,false);const c=h.load(false);assert.equal(h.requests.length,3);h.requests[2].resolve([{id:'b'}]);await c;assert.equal(h.state.stores[0].id,'b');});
test('ordinary concurrent reads share the initial fetch',async()=>{const h=directoryHarness();const a=h.load(false),b=h.load(false);assert.equal(h.requests.length,1);h.requests[0].resolve([]);await Promise.all([a,b]);assert.equal(h.requests.length,1);});
function scrollHarness(kind){
 const frames=[],scrolls=[],location={hash:kind==='pdp'?'#produto/p':'#loja/s'},state={originScroll:250,originView:'lojas',originHash:'#lojas',originStoreId:'',requestId:1};
 const view=()=>({hidden:false,classList:{remove(){},add(){}},scrollTo:a=>scrolls.push(a.top)}),pdp=view(),store=view();if(kind==='pdp')store.hidden=true;else pdp.hidden=true;
 const context={location,window:{location,requestAnimationFrame:f=>frames.push(f),scrollTo:a=>scrolls.push(a.top)},history:{replaceState(a,b,hash){location.hash=hash}},currentPDP:state,storefrontState:{...state,store:{id:'s',name:'shop'}},storefrontRequest:1,viewPDP:pdp,viewStorefront:store,viewStoreCart:{hidden:true},activeMainView:'lojas',document:{title:'',body:{classList:{remove(){},add(){},contains:()=>false}}},floatingNavbar:{classList:{remove(){},add(){}}},productAction:{close(){}},setMainNavigationInert(){},storefrontDiscovery:{leave(){}},searchState:{},headerScroll:{sync(){}},routeFromHash(){},ensureHomeFeed(){}};
 const close=kind==='pdp'?extract(html,'function closePDP(updateHash)','\n      window.addEventListener(\'kamby:navigate-product\'',context):extract(html,'function closeStorefront(updateHash)','\n      storefrontElements.back.addEventListener',context);
 return {frames,scrolls,location,state,context,close};
}
for(const kind of ['pdp','store']){
 test(kind+' must not restore scroll onto an unrelated destination',()=>{const h=scrollHarness(kind);h.location.hash='#perfil';h.close(false);h.context.activeMainView='perfil';h.frames[0]();assert.deepEqual(h.scrolls,[]);});
 test(kind+' must not restore scroll after a new visit',()=>{const h=scrollHarness(kind);h.location.hash='#lojas';h.close(false);if(kind==='pdp')h.context.currentPDP.requestId++;else h.context.storefrontRequest++;h.frames[0]();assert.deepEqual(h.scrolls,[]);});
 test(kind+' restores correct scroll on normal return',()=>{const h=scrollHarness(kind);h.location.hash='#lojas';h.close(false);h.frames[0]();assert.deepEqual(h.scrolls,[250]);});
}
function saveHarness({withPhoto=false}={}){
 const auth=deferred(),rpc=deferred(),refresh=deferred(),calls=[],feedback=[],errors=[],old={id:'p',status:'draft',updated_at:'old',images:withPhoto?[{path:'',file:{type:'image/png'}}]:[]},fresh={id:'q',status:'draft',updated_at:'new',images:[]};
 const nodes=new Map();const q=id=>{if(!nodes.has(id))nodes.set(id,{});return nodes.get(id)};
 const context={dialog:{open:true},editorVisit:1,model:old,storeId:'s',busy:false,uncertain:null,dirty:true,quickEdit:false,navigator:{onLine:true},documentData:status=>({status}),reportProblem:e=>errors.push(e.message),lock:v=>{context.busy=v;calls.push(['lock',v])},fail:m=>{if(m)errors.push(m)},q,setButtonBusy(){},notice(){},validateProductPhoto:()=> 'png',crypto:{randomUUID:()=> 'uuid'},fieldProblem:m=>Error(m),platform:{auth:{getUser:()=>auth.promise},storage:{from:()=>({upload:async path=>{calls.push(['upload',path]);return {}}})},rpc:(name,doc)=>{calls.push(['rpc',doc]);return rpc.promise}},close:async()=>{context.model=null;context.dialog.open=false;context.busy=false;return true},hooks:{getStore:()=>({id:context.storeId}),onPublished:()=>refresh.promise,onFeedback:m=>feedback.push(m)},saveAccessMessage:()=> 'denied'};
 const save=extract(composer,'async function save(status)','\n function saveDraft()',context);
 function reopen(){context.editorVisit++;context.model=fresh;context.storeId='other';context.dialog.open=true;context.busy=true;context.uncertain=null;}
 return {context,old,fresh,auth,rpc,refresh,calls,errors,feedback,save,reopen};
}
test('old photo authentication response cannot upload under the replacement store or submit its editor',async()=>{const h=saveHarness({withPhoto:true});const p=h.save('draft');h.reopen();h.auth.resolve({data:{user:{id:'u'}}});await tick();h.rpc.resolve({data:{updated_at:'confirmed',status:'draft'}});h.refresh.resolve(false);await p;assert.deepEqual(h.calls.filter(x=>['upload','rpc'].includes(x[0])),[]);assert.equal(h.context.model,h.fresh);assert.equal(h.context.busy,true);});
test('confirmed old product request cannot modify or close a replacement editor',async()=>{const h=saveHarness();const p=h.save('draft');h.reopen();h.rpc.resolve({data:{updated_at:'confirmed',status:'published'}});h.refresh.resolve(false);await p;assert.equal(h.context.model,h.fresh);assert.equal(h.fresh.updated_at,'new');assert.equal(h.fresh.status,'draft');assert.equal(h.context.busy,true);assert.equal(h.feedback.length,0);});
test('confirmed product save with failed catalogue refresh announces the confirmed save, not a form error',async()=>{const h=saveHarness();const p=h.save('draft');h.rpc.resolve({data:{updated_at:'confirmed',status:'draft'}});await tick();h.refresh.reject(Error('offline'));await p;assert.equal(h.errors.length,0);assert.equal(h.feedback.length,1);assert.match(h.feedback[0],/guardad/i);assert.match(h.feedback[0],/catálogo/i);});
test('late refresh completion does not unlock a different product editor',async()=>{const h=saveHarness();const p=h.save('draft');h.rpc.resolve({data:{updated_at:'confirmed',status:'draft'}});await tick();h.reopen();h.refresh.resolve(false);await p;assert.equal(h.context.model,h.fresh);assert.equal(h.context.busy,true);assert.equal(h.feedback.length,0);});
test('normal product save reports confirmed draft and no form error',async()=>{const h=saveHarness();const p=h.save('draft');h.rpc.resolve({data:{updated_at:'confirmed',status:'draft'}});await tick();h.refresh.resolve(false);await p;assert.equal(h.context.model,null);assert.equal(h.feedback[0],'Rascunho guardado.');assert.equal(h.errors.length,0);});
