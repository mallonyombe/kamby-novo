import test from 'node:test';
import assert from 'node:assert/strict';
import {openProductSubmission} from '../frontend/seller-draft.js';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

function database(){
  const rows=new Map();let generation;
  return {rows,clean(){rows.clear();generation='cleaned';},async transact(key,mutate){
    const result=mutate(rows.get(key),generation);
    if(result.write)rows.set(key,structuredClone(result.write));
    if(result.remove)rows.delete(key);
    return structuredClone(result.value);
  }};
}
const receipt={request:'request-1',productId:'product-1',expected:null,document:{title:'Caneca',status:'published',images:['u/s/p/photo.webp'],variants:[]}};
const model={id:'product-1',title:'Caneca',status:'draft',price:'90',images:[{key:'photo',path:'u/s/p/photo.webp',file:new Blob(['photo']),preview:'blob:temporary'}],variants:[],password:'never persist',access_token:'never persist'};

test('reload recovers the exact pending request and uploaded object paths without secrets',async()=>{
  const db=database();
  const first=await openProductSubmission('u','s','backend',db.transact);
  await first.save(receipt,model);
  const reloaded=await openProductSubmission('u','s','backend',db.transact);
  assert.deepEqual(reloaded.pending.receipt,receipt);
  assert.equal(reloaded.pending.model.images[0].path,'u/s/p/photo.webp');
  assert.equal(reloaded.pending.model.images[0].preview,'');
  assert.equal(reloaded.pending.model.images[0].file,null);
  assert.equal(reloaded.pending.model.password,undefined);
  assert.equal(reloaded.pending.model.access_token,undefined);
  await reloaded.clear();
  assert.equal((await openProductSubmission('u','s','backend',db.transact)).pending,null);
});

test('pending requests are isolated by backend, account and store',async()=>{
  const db=database();
  await (await openProductSubmission('u','s','backend',db.transact)).save(receipt,model);
  for(const scope of [['v','s','backend'],['u','t','backend'],['u','s','other']])
    assert.equal((await openProductSubmission(...scope,db.transact)).pending,null);
});

test('a second tab cannot replace or clear an existing submission',async()=>{
  const db=database();
  const first=await openProductSubmission('u','s','backend',db.transact);
  const second=await openProductSubmission('u','s','backend',db.transact);
  await first.save(receipt,model);
  await assert.rejects(second.save({...receipt,request:'different'},model),/outra janela/);
  await assert.rejects(second.clear(),/outra janela/);
  assert.deepEqual((await openProductSubmission('u','s','backend',db.transact)).pending.receipt,receipt);
});

test('explicit device cleanup invalidates old submission handles',async()=>{
  const db=database();const first=await openProductSubmission('u','s','backend',db.transact);
  db.clean();
  await assert.rejects(first.save(receipt,model),/outra janela/);
});

test('storage failures reject before a pending submission can be reported as saved',async()=>{
  let fail=false;const db=database();
  const handle=await openProductSubmission('u','s','backend',async(...args)=>{if(fail)throw Error('quota');return db.transact(...args);});
  fail=true;await assert.rejects(handle.save(receipt,model),/quota/);
  assert.equal(db.rows.size,0);
});

function editor({persist=async()=>{},clear=async()=>{},rpc=async()=>({data:{id:'product-1',status:'published',updated_at:'confirmed'}})}={}){
  const order=[],errors=[];
  const target={...model,images:[],editorOwner:'u',submission:{save:async(...args)=>{order.push('persist');await persist(...args);},clear:async()=>{order.push('clear');await clear();}}};
  const context={dialog:{open:true},editorVisit:1,model:target,storeId:'s',busy:false,uncertain:null,dirty:true,quickEdit:false,
    navigator:{onLine:true},documentData:()=>receipt.document,reportProblem:e=>errors.push(e.message),lock:v=>context.busy=v,
    fail:m=>{if(m)errors.push(m);},q:()=>({}),setButtonBusy(){},notice(){},crypto:{randomUUID:()=>receipt.request},
    platform:{auth:{getUser:async()=>({data:{user:{id:'u'}}})},rpc:async(...args)=>{order.push('rpc');return rpc(...args);}},
    hooks:{getDraftOwner:()=> 'u',getStore:()=>({id:'s'}),onPublished:async()=>false,onFeedback:m=>order.push('success')},
    close:async()=>{context.model=null;context.dialog.open=false;},saveAccessMessage:()=> 'denied'};
  const source=readFileSync(new URL('../frontend/product-composer.js',import.meta.url),'utf8');
  const save=runInNewContext('('+source.slice(source.indexOf('async function save(status)'),source.indexOf('\n function saveDraft()')).trim()+')',context);
  return {save,order,errors,context};
}

test('editor persists the submission before sending it and clears only after acknowledgement',async()=>{
  const h=editor();await h.save('published');
  assert.deepEqual(h.order,['persist','rpc','clear','success']);
});

test('editor never sends when durable storage fails',async()=>{
  const h=editor({persist:async()=>{throw Error('quota');}});await h.save('published');
  assert.deepEqual(h.order,['persist']);assert.equal(h.context.dialog.open,true);
});

test('lost acknowledgement keeps the persisted request for an identical retry',async()=>{
  const calls=[];
  const h=editor({rpc:async(_name,args)=>{calls.push(structuredClone(args));throw Error('offline');}});
  await h.save('published');await h.save('published');
  assert.deepEqual(h.order,['persist','rpc','rpc']);assert.deepEqual(calls[0],calls[1]);
});

test('failed journal cleanup keeps the confirmed request pending rather than sending a new one',async()=>{
  const h=editor({clear:async()=>{throw Error('disk');}});await h.save('published');
  assert.ok(h.context.uncertain);assert.equal(h.context.dialog.open,true);assert.ok(!h.order.includes('success'));
});
