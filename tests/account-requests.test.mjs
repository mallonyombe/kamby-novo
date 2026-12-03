import test from 'node:test';
import assert from 'node:assert/strict';
import {createAccountRequests} from '../frontend/account-session-events.js';
import {readFileSync} from 'node:fs';
const deferred=()=>{let resolve,reject;const promise=new Promise((yes,no)=>{resolve=yes;reject=no;});return {promise,resolve,reject};};
test('account reads coalesce only within the current request generation',async()=>{
 const state={accountRequest:0};const requests=[];
 const reads=createAccountRequests(state,id=>{const job=deferred();requests.push({id,...job});return job.promise;});
 const a=reads.load();assert.equal(reads.load(),a);assert.equal(reads.pending(),a);assert.equal(requests.length,1);
 ++state.accountRequest;assert.equal(reads.pending(),null);
 const b=reads.load();assert.notEqual(a,b);assert.equal(requests.length,2);
 requests[1].resolve('new');assert.equal(await b,'new');assert.equal(reads.pending(),null);
 requests[0].resolve('old');assert.equal(await a,'old');
});
test('completion of obsolete work cannot clear the newer pending account read',async()=>{
 const state={accountRequest:0};const old=deferred(),next=deferred();let calls=0;
 const reads=createAccountRequests(state,()=>++calls===1?old.promise:next.promise);
 const first=reads.load();++state.accountRequest;const second=reads.load();
 old.resolve();await first;assert.equal(reads.pending(),second);assert.equal(reads.load(),second);
 next.resolve();await second;assert.equal(reads.pending(),null);
});
test('a failed current read releases its slot for retry',async()=>{
 const state={accountRequest:0};let calls=0;
 const reads=createAccountRequests(state,async()=>{if(++calls===1)throw new Error('offline');return 'ready';});
 await assert.rejects(reads.load(),/offline/);assert.equal(reads.pending(),null);assert.equal(await reads.load(),'ready');
});
test('both account implementations use the same request scheduler',()=>{
 for(const file of ['merchant-advanced.js','merchant-legacy.js']){
  const source=readFileSync(new URL('../frontend/'+file,import.meta.url),'utf8');
  assert.match(source,/createAccountRequests\(state,performLoadAccount\)/);
  assert.match(source,/waitForAccount:accountReads.pending/);
  assert.match(source,/if\(change.invalidate\)await loadAccount\(\)/);
  assert.doesNotMatch(source,/let accountPending/);
 }
});
