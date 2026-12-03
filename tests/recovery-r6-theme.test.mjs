import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {readTheme} from '../frontend/settings-domain.js';
const source=readFileSync(new URL('../frontend/theme.js',import.meta.url),'utf8');
function harness(){
 let value='light',fail=false,systemDark=false,meta='';let change;const listeners={};const root={dataset:{},style:{}};
 const localStorage={getItem(){if(fail)throw Error('denied');return value;},setItem(_k,v){if(fail)throw Error('denied');value=v;}};
 const otherStorage={};
 const runtime={document:{documentElement:root,querySelector:()=>({setAttribute:(_k,v)=>meta=v})},localStorage,readTheme,matchMedia:()=>({matches:systemDark,addEventListener:(_k,fn)=>change=fn}),window:{addEventListener:(k,fn)=>listeners[k]=fn}};
 runInNewContext(source.replace(/^import .*\n/,'').replace('export function','function')+'\nglobalThis.apply=applyTheme;',runtime);
 return {root,apply:runtime.apply,localStorage,otherStorage,set:v=>value=v,fail:v=>fail=v,system:v=>{systemDark=v;change();},meta:()=>meta,event:(storageArea,key)=>listeners.storage({storageArea,key})};
}
test('clearing another storage area does not reset the chosen appearance',()=>{
 const h=harness();h.apply('dark',false);h.event(h.otherStorage,null);assert.equal(h.root.dataset.theme,'dark');assert.equal(h.meta(),'#111113');
});
test('failed preference read preserves the current appearance',()=>{
 const h=harness();h.apply('dark');h.fail(true);h.event(h.localStorage,'kamby:theme');assert.equal(h.root.dataset.theme,'dark');assert.equal(h.root.style.colorScheme,'dark');
});
test('local preference changes and removal synchronise the actual current value',()=>{
 const h=harness();h.set('dark');h.event(h.localStorage,'kamby:theme');assert.equal(h.root.dataset.theme,'dark');h.set(null);h.event(h.localStorage,null);assert.equal(h.root.dataset.theme,'auto');h.system(true);assert.equal(h.root.style.colorScheme,'dark');assert.equal(h.meta(),'#111113');
});
test('explicit theme ignores OS changes',()=>{const h=harness();h.apply('light');h.system(true);assert.equal(h.root.style.colorScheme,'light');assert.equal(h.meta(),'#F6F7F9');});
