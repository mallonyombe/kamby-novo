import test from 'node:test';
import assert from 'node:assert/strict';
import {signedRelative,guardStorageSigningResponse,createCatalogueSigningBatch} from '../frontend/storage-efficiency.js';
const base='https://example.supabase.co', bucket='kg-product-images';
const relative=path=>'/object/sign/'+bucket+'/'+path.split('/').map(encodeURIComponent).join('/')+'?token=fixture';
const endpoint=path=>base+'/storage/v1/object/sign/'+bucket+'/'+path;
const json=value=>new Response(JSON.stringify(value),{status:200,headers:{'Content-Type':'application/json'}});
test('installed SDK would construct /storage/v1undefined without signedURL; guard rejects absent field',async()=>{
  const raw={}; assert.equal(base+'/storage/v1'+raw.signedURL,base+'/storage/v1undefined');
  const result=await guardStorageSigningResponse(endpoint('a.jpg'),{method:'POST'},json(raw),base);
  assert.equal(result.status,502);
});
test('guard normalises alternative valid response shape for SDK',async()=>{
 const result=await guardStorageSigningResponse(endpoint('a.jpg'),{method:'POST'},json({signedUrl:base+'/storage/v1'+relative('a.jpg')}),base);
 assert.equal((await result.json()).signedURL,relative('a.jpg'));
});
test('guard leaves valid single response intact',async()=>{
 const response=json({signedURL:relative('a.jpg')}); assert.equal(await guardStorageSigningResponse(endpoint('a.jpg'),{method:'POST'},response,base),response);
});
test('invalid URL, another bucket/path, missing token and external origin are rejected',()=>{
 for(const signedURL of ['undefined','/storage/v1undefined',relative('b.jpg'),'/object/sign/other/a.jpg?token=x','https://evil.test/storage/v1'+relative('a.jpg'),'/object/sign/'+bucket+'/a.jpg'])assert.equal(signedRelative({signedURL},base,bucket,'a.jpg'),'');
});
test('encoded object paths preserved and verified',()=>assert.equal(signedRelative({signedURL:relative('a/b c.jpg')},base,bucket,'a/b c.jpg'),relative('a/b c.jpg')));
test('GET and failed requests are unchanged',async()=>{
 const response=json({}); assert.equal(await guardStorageSigningResponse(endpoint('a.jpg'),{method:'GET'},response,base),response);
 const failed=new Response('',{status:403}); assert.equal(await guardStorageSigningResponse(endpoint('a.jpg'),{method:'POST'},failed,base),failed);
});
test('60 concurrent catalogue image signatures use only three requests with 24-item cap',async()=>{
 const batches=[]; const sign=createCatalogueSigningBatch({base,bucket,delay:0,request:async(endpoint,options)=>{
  assert.equal(endpoint,'/storage/v1/object/sign/'+bucket);const body=JSON.parse(options.body);assert.equal(body.expiresIn,3600);batches.push(body.paths);return body.paths.map(path=>({path,signedURL:relative(path)})).reverse();
 }}); const paths=Array.from({length:60},(_,i)=>`s/p${i}.jpg`);const result=await Promise.all(paths.map(sign));assert.deepEqual(batches.map(b=>b.length),[24,24,12]);assert.deepEqual(result.map(r=>r.signedURL),paths.map(relative));
});
test('batch shares pending duplicate paths and isolates per-object denial',async()=>{
 let count=0;const sign=createCatalogueSigningBatch({base,bucket,delay:0,request:async(_,opts)=>{count++;assert.deepEqual(JSON.parse(opts.body).paths,['a','b']);return [{path:'a',signedURL:relative('a')},{path:'b',error:'denied',signedURL:relative('b')}];}});
 assert.deepEqual(await Promise.all([sign('a'),sign('b'),sign('a')]),[{signedURL:relative('a')},{signedURL:''},{signedURL:relative('a')}]);assert.equal(count,1);
});
test('failed batch rejects consumers and a later explicit retry works',async()=>{
 let count=0;const sign=createCatalogueSigningBatch({base,bucket,delay:0,request:async()=>{if(++count===1)throw Error('offline');return [{path:'a',signedURL:relative('a')}];}});
 const outcomes=await Promise.allSettled([sign('a'),sign('b')]);assert.ok(outcomes.every(r=>r.status==='rejected'));assert.equal((await sign('a')).signedURL,relative('a'));assert.equal(count,2);
});
