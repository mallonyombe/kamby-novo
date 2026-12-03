import test from 'node:test';
import assert from 'node:assert/strict';
import {canPrepareStore,storeHoursDocument} from '../frontend/merchant-domain.js';
import {readFileSync} from 'node:fs';
test('preparation only for draft, pending and approved stores',()=>{
 for(const status of ['draft','pending','approved'])assert.equal(canPrepareStore({status}),true);
 for(const status of ['suspended','rejected','closed','unknown',null])assert.equal(canPrepareStore({status}),false);
 assert.equal(canPrepareStore(null),false);
});
test('preparation does not expose public preview or unlock opening controls',()=>{
 const workspace=readFileSync(new URL('../frontend/merchant-workspace.js',import.meta.url),'utf8');
 const account=readFileSync(new URL('../frontend/merchant-advanced.js',import.meta.url),'utf8');
 assert.ok(workspace.includes("$('merchantPublicPreview').hidden=s.status!=='approved'"));
 assert.ok(account.includes("button.disabled=state.busy||store.status!=='approved'"));
 assert.ok(account.includes("hooks.cartCount()"));
});

test('store information stays visible while editing remains an explicit action',()=>{
 const workspace=readFileSync(new URL('../frontend/merchant-workspace.js',import.meta.url),'utf8');
 assert.match(workspace,/<section class="mw-store-details" aria-labelledby="merchantStoreDetailsTitle">/);
 assert.doesNotMatch(workspace,/<details class="mw-store-details">/);
 assert.match(workspace,/storeEditor\.showModal\(\)/);
});

test('store profile and cover images are independent and verified before saving',()=>{
 const workspace=readFileSync(new URL('../frontend/merchant-workspace.js',import.meta.url),'utf8');
 assert.match(workspace,/id="merchantStoreLogo"/);
 assert.match(workspace,/id="merchantStoreBanner"/);
 assert.match(workspace,/document\[kind==='cover'\?'banner_path':'logo_path'\]=path/);
 assert.match(workspace,/createSignedUrl\(path,3600\)/);
 assert.match(workspace,/preparePhoto\(file,kind==='cover'\?1600:768\)/);
});

test('merchant access card is a single clickable button in both account flows',()=>{
 for(const file of ['merchant-advanced.js','merchant-legacy.js']){
  const account=readFileSync(new URL('../frontend/'+file,import.meta.url),'utf8');
  assert.match(account,/const banner=document\.createElement\('button'\); banner\.type='button'; banner\.className='merchant-access-banner';/);
  assert.match(account,/banner\.addEventListener\('click'/);
  assert.match(account,/action\.className='btn-enter-merchant'/);
  assert.match(account,/banner\.append\(meta,action\)/);
 }
});

test('editing identity preserves manual hours and existing weekly schedule',()=>{
 const weekly=[{day:0,closed:false,open:'22:00',close:'02:00'}];
 assert.deepEqual(storeHoursDocument([],false,weekly),[]);
 assert.deepEqual(storeHoursDocument(undefined,false,weekly),[]);
 assert.deepEqual(storeHoursDocument(weekly,false,[]),weekly);
 assert.deepEqual(storeHoursDocument([],true,weekly),weekly);
});
