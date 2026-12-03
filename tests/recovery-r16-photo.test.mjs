import test from 'node:test';
import assert from 'node:assert/strict';
import {preparePhoto} from '../frontend/prepare-photo.js';

test('fallback registers handlers before assigning src, even for immediate load', async t => {
  const old = {Image:globalThis.Image, document:globalThis.document, createImageBitmap:globalThis.createImageBitmap};
  t.after(()=>Object.assign(globalThis,old));
  globalThis.createImageBitmap=undefined;
  globalThis.Image=class {naturalWidth=100; naturalHeight=50; set src(v){assert.equal(typeof this.onload,'function'); this.onload();}};
  const output=new Blob(['photo']);
  globalThis.document={createElement:()=>({getContext:()=>({drawImage(){}}),toBlob:cb=>cb(output)})};
  assert.equal(await preparePhoto(new Blob(['input']),100),output);
});

test('canvas backing store is released after encoding and after encoding failure', async t=>{
  const old={document:globalThis.document,createImageBitmap:globalThis.createImageBitmap};
  t.after(()=>Object.assign(globalThis,old));
  let closed=0;
  globalThis.createImageBitmap=async()=>({width:1200,height:800,close(){closed++;}});
  for(const success of [true,false]){
    const canvas={getContext:()=>({drawImage(){}}),toBlob:cb=>cb(success?new Blob(['photo']):null)};
    globalThis.document={createElement:()=>canvas};
    if(success) await preparePhoto(new Blob(['input']),600); else await assert.rejects(preparePhoto(new Blob(['input']),600));
    assert.equal(canvas.width,0); assert.equal(canvas.height,0);
  }
  assert.equal(closed,2);
});
