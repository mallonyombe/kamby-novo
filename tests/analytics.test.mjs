import test from 'node:test';
import assert from 'node:assert/strict';
import {setAnalyticsAllowed,startAnalytics,trackAnalytics,analyticsAllowed,analyticsChoice,bindMeasurementChoice} from '../frontend/analytics.js';
import {startAudience} from '../frontend/audience.js';
function fixture(fail=false){
 const values=new Map([['kamby:analytics','allow'],['kamby:analytics-scope','catalogue-and-google-v1'],['kamby:audience-device','old'],['kamby_cart','keep'],['kamby:account','keep']]);
 const cookies=[]; const scripts=[];
 globalThis.localStorage={removeItem(key){if(fail)throw Error('storage unavailable');values.delete(key);}};
 globalThis.sessionStorage={length:0};globalThis.location={protocol:'https:'};globalThis.window={};
 globalThis.document={set cookie(v){cookies.push(v)},createElement(){return{}},head:{append(x){scripts.push(x)}}};
 return {values,cookies,scripts};
}
test('old opt in cannot activate any telemetry, even when requested',()=>{const {scripts}=fixture();startAnalytics();setAnalyticsAllowed(true);trackAnalytics('view_item');assert.equal(analyticsChoice(),false);assert.equal(analyticsAllowed(),false);assert.deepEqual(scripts,[]);assert.equal(window.dataLayer,undefined);});
test('cleanup removes old measurement identifiers but preserves cart and account',()=>{const {values,cookies}=fixture();startAnalytics();assert(!values.has('kamby:audience-device'));assert(!values.has('kamby:analytics'));assert.equal(values.get('kamby_cart'),'keep');assert.equal(values.get('kamby:account'),'keep');assert.equal(cookies.length,2);assert(cookies.every(c=>c.includes('Max-Age=0')));});
test('tracking remains disabled when storage fails; no audience RPC or banner',()=>{const {scripts}=fixture(true);startAnalytics();setAnalyticsAllowed(true);trackAnalytics('page_view');let calls=0;startAudience({rpc(){calls++}});const banner={hidden:false};bindMeasurementChoice(banner);assert(banner.hidden);assert.equal(calls,0);assert.deepEqual(scripts,[]);assert.equal(window['ga-disable-G-XWTGWKM4XH'],true);});
