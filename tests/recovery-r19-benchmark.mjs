// Synthetic storage merge benchmark. Run with the exact R18 commerce-domain.js copied as .mjs.
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {performance} from 'node:perf_hooks';
import assert from 'node:assert/strict';
import {readCartFromStorage as after} from '../frontend/commerce-domain.js';
const {readCartFromStorage:before}=await import(pathToFileURL(resolve(process.argv[2])).href);
const median=xs=>xs.slice().sort((a,b)=>a-b)[Math.floor(xs.length/2)];
for(const n of [20,500,5000]){
 const a=Array.from({length:n},(_,i)=>({storeId:'s',productId:'p'+i,variantId:'',priceMinor:100,quantity:1}));
 const b=Array.from({length:n},(_,i)=>({...a[i],productId:'p'+(i+Math.floor(n/2))}));
 const values={'kamby_cart':JSON.stringify(a),'kamby_cart_demo':JSON.stringify(b)};
 const storage={getItem:key=>values[key]??null};
 const run=fn=>fn(storage,undefined,{migrate:false});
 assert.deepEqual(run(before),run(after));
 for(let i=0;i<3;i++){run(before);run(after);}
 const samples={before:[],after:[]};
 for(let i=0;i<9;i++)for(const [name,fn] of (i%2===0?[['before',before],['after',after]]:[['after',after],['before',before]])){
  const start=performance.now();const result=run(fn);samples[name].push(performance.now()-start);assert.equal(result.length,n+Math.floor(n/2));
 }
 console.log(JSON.stringify({rowsPerStorage:n,medianBeforeMs:median(samples.before),medianAfterMs:median(samples.after),samples}));
}
