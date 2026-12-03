import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';

const css=readFileSync(new URL('../frontend/merchant-refinements.css',import.meta.url),'utf8');
const workspace=readFileSync(new URL('../frontend/merchant-workspace.js',import.meta.url),'utf8');

test('activity period keeps a compact trigger and opens app-owned options',()=>{
 assert.doesNotMatch(workspace,/<select id="merchantActivityPeriod"/);
 assert.match(workspace,/id="merchantActivityPeriodTrigger"[^>]*aria-expanded="false" aria-controls="merchantActivityOptions"/);
 assert.match(workspace,/id="merchantActivityOptions"[^>]*role="group"[^>]*hidden/);
 for(const days of [7,30,90])assert.match(workspace,new RegExp(`data-activity-period="${days}"`));
 assert.match(workspace,/activityPeriodTrigger\.addEventListener\('click'/);
 assert.match(workspace,/activityPeriodOptions\.hidden=false/);
 assert.match(workspace,/activityPeriodOptions\.addEventListener\('keydown'/);
 assert.match(workspace,/event\.key==='Escape'/);
});

test('activity period popup has a clear selected state, keyboard focus, and compact dimensions',()=>{
 assert.match(css,/#viewMerchant \.mw-activity-options button\[aria-pressed="true"\]/);
 assert.match(css,/#viewMerchant \.mw-activity-options button:focus-visible/);
 assert.match(css,/#viewMerchant \.mw-activity-options button[^}]*min-height:44px/);
 assert.match(css,/#viewMerchant \.mw-activity-select \{[^}]*width:136px/);
 assert.match(css,/#viewMerchant \.mw-activity-options\[hidden\] \{display:none;\}/);
});
