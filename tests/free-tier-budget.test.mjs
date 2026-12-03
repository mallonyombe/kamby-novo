import test from 'node:test';
import assert from 'node:assert/strict';
import {createAccountRequests} from '../frontend/account-session-events.js';
import {localBuildConfig} from '../scripts/local-build-config.mjs';
import {readFileSync} from 'node:fs';
const env={KAMBY_BUILD_TARGET:'local',KAMBY_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_fixture'};
test('a local build cannot use a hosted or non-loopback URL',()=>{
 for(const url of ['https://project.supabase.co','http://192.168.1.1:54321','http://127.0.0.1.evil.test','http://127.0.0.1:54321/path','http://user:pass@localhost:54321','http://localhost:54321?q=x'])assert.throws(()=>localBuildConfig({...env,KAMBY_SUPABASE_URL:url}),/loopback/);
 assert.equal(localBuildConfig(env).supabaseUrl,'http://127.0.0.1:54321');
});
test('local build refuses absent or privileged credentials',()=>{
 const jwt=role=> 'header.'+Buffer.from(JSON.stringify({role})).toString('base64url')+'.signature';
 for(const key of ['', 'sb_secret_no',jwt('service_role'),jwt('authenticated')])assert.throws(()=>localBuildConfig({...env,KAMBY_SUPABASE_PUBLISHABLE_KEY:key}),/publishable/);
 assert.equal(localBuildConfig({...env,KAMBY_SUPABASE_PUBLISHABLE_KEY:jwt('anon')}).publishableKey,jwt('anon'));
});
test('passive account refresh collapses bursts, but explicit refresh never uses freshness',async()=>{
 const state={accountRequest:0,phase:'ready',user:{id:'u'}};let calls=0;
 const reads=createAccountRequests(state,async()=>{calls++});await reads.load();
 await Promise.all(Array.from({length:20},()=>reads.refreshIfStale()));assert.equal(calls,1);
 await reads.load();assert.equal(calls,2);
 await reads.refreshIfStale(0);assert.equal(calls,3);
});
test('freshness is invalidated by account generation, identity or non-ready state',async()=>{
 const state={accountRequest:0,phase:'ready',user:{id:'a'}};let calls=0;
 const reads=createAccountRequests(state,async()=>{calls++});await reads.load();
 state.accountRequest++;await reads.refreshIfStale();assert.equal(calls,2);
 state.user={id:'b'};await reads.refreshIfStale();assert.equal(calls,3);
 state.phase='error';await reads.refreshIfStale();assert.equal(calls,4);
});
test('obsolete reads do not mark current identity fresh',async()=>{
 const state={accountRequest:0,phase:'ready',user:{id:'a'}};let release,calls=0;
 const reads=createAccountRequests(state,()=>{calls++;return calls===1?new Promise(r=>release=r):Promise.resolve()});
 const old=reads.load();state.accountRequest++;state.user={id:'b'};release();await old;
 await reads.refreshIfStale();assert.equal(calls,2);
});
test('passive refresh deduplicates in flight and failures remain retryable',async()=>{
 const state={accountRequest:0,phase:'ready',user:{id:'a'}};let reject,calls=0;
 const reads=createAccountRequests(state,()=>{calls++;return calls===1?new Promise((_,r)=>reject=r):Promise.resolve()});
 const a=reads.refreshIfStale();assert.equal(reads.refreshIfStale(),a);reject(Error('offline'));await assert.rejects(a,/offline/);
 await reads.refreshIfStale();assert.equal(calls,2);
});
test('remote fetch is blocked by the frontend test runner',async()=>{
 await assert.rejects(fetch('https://example.invalid/'),/Remote fetch blocked/);
});
test('both controllers keep explicit verification for identity changes and user updates',()=>{
 for(const name of ['merchant-advanced.js','merchant-legacy.js']){const s=readFileSync(new URL('../frontend/'+name,import.meta.url),'utf8');assert.match(s,/if\(change.invalidate\)await loadAccount\(\)/);assert.match(s,/event==='USER_UPDATED'\|\|event==='PASSWORD_RECOVERY'/);assert.match(s,/accountReads\.refreshIfStale\(\)/);}
});

import {loadAccountAccess} from '../frontend/account-access.js';
import {createStoreAvailabilityPreview,requireStoreOpen} from '../frontend/store-availability.js';
test('verified customer with no assigned store skips the unnecessary managed-store RPC',async()=>{
 const calls=[];const result=await loadAccountAccess({rpc:async name=>{calls.push(name);return {data:{user_id:'u',roles:['customer'],merchant_store_ids:[],admin_access:false,admin_mfa_required:false}}}},'u');
 assert.deepEqual(calls,['kg_account_context']);assert.deepEqual(result.stores,[]);
});
test('presentation availability reuses positive preview, checkout always checks again',async()=>{
 let clock=10000,calls=0,open=true;const request=async()=>{calls++;return {available:open,reason:open?'open':'closed'};};const preview=createStoreAvailabilityPreview(request,{now:()=>clock});
 await Promise.all(Array.from({length:20},()=>preview('s')));assert.equal(calls,1);
 clock+=1000;await preview('s');assert.equal(calls,1);
 open=false;await assert.rejects(requireStoreOpen(request,'s'));assert.equal(calls,2);
 clock+=5000;await assert.rejects(preview('s'));await assert.rejects(preview('s'));assert.equal(calls,4);
});
test('presentation cache never shares results across shops and retries on errors',async()=>{
 let calls=0;const preview=createStoreAvailabilityPreview(async(_,options)=>{calls++;const id=JSON.parse(options.body).p_store_id;if(id==='bad')throw Error('offline');return {available:true};});
 await preview('a');await preview('b');await preview('a');assert.equal(calls,2);
 await assert.rejects(preview('bad'));await assert.rejects(preview('bad'));assert.equal(calls,4);
});
