import test from 'node:test';
import assert from 'node:assert/strict';
import {createAccountSessionEvents} from '../frontend/account-session-events.js';
const session=id=>({user:{id}});
test('initial session and same-user refresh keep terms and account requests valid',()=>{
 const observe=createAccountSessionEvents();
 assert.deepEqual(observe('INITIAL_SESSION',session('a')),{initial:true,invalidate:false,reset:false});
 for(const event of ['TOKEN_REFRESHED','SIGNED_IN','USER_UPDATED','PASSWORD_RECOVERY']) assert.deepEqual(observe(event,session('a'),'a'),{initial:false,invalidate:false,reset:false});
});
test('identity change invalidates stale account requests and purges displayed private data',()=>{
 const observe=createAccountSessionEvents();observe('INITIAL_SESSION',session('a'));
 assert.deepEqual(observe('SIGNED_IN',session('b'),'a'),{initial:false,invalidate:true,reset:true});
 assert.deepEqual(observe('TOKEN_REFRESHED',session('b'),'b'),{initial:false,invalidate:false,reset:false});
});
test('sign-out invalidates pending work even when profile has not loaded',()=>{
 const observe=createAccountSessionEvents();observe('INITIAL_SESSION',session('a'));
 assert.deepEqual(observe('SIGNED_OUT',null),{initial:false,invalidate:true,reset:true});
 assert.deepEqual(observe('SIGNED_IN',session('b')),{initial:false,invalidate:true,reset:false});
});
test('a first event can be compared with the current rendered identity',()=>{
 const observe=createAccountSessionEvents();assert.equal(observe('TOKEN_REFRESHED',session('a'),'a').invalidate,false);
 assert.equal(observe('SIGNED_IN',session('b'),'a').reset,true);
});
