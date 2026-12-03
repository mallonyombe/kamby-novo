import test from 'node:test';
import assert from 'node:assert/strict';
import {showProductThumbnail} from '../frontend/merchant-ui.js';

function fakeImage(){
 const image={
  hidden:false,
  isConnected:true,
  loading:'lazy',
  style:{opacity:''},
  sources:[],
  set src(value){this.sources.push(value);},
  get src(){return this.sources.at(-1)||'';}
 };
 return image;
}

test('lazy product thumbnails stay rendered while loading and reveal on load',async()=>{
 const originalDocument=globalThis.document;
 globalThis.document={baseURI:'http://localhost:4173/'};
 try{
  const image=fakeImage();
  const platform={supabaseUrl:'https://kamby-fixture.invalid',storage:{from:()=>({createSignedUrl:async path=>({data:{signedUrl:'https://images.test/'+path},error:null})})}};
  await showProductThumbnail(platform,{images:[{storage_path:'store/product/photo.webp',sort_order:0}]},image);
  assert.equal(image.loading,'lazy');
  assert.equal(image.hidden,false);
  assert.equal(image.style.opacity,'0');
  assert.equal(image.src,'https://images.test/store/product/photo.webp');
  image.onload();
  assert.equal(image.hidden,false);
  assert.equal(image.style.opacity,'');
 }finally{
  if(originalDocument===undefined)delete globalThis.document;
  else globalThis.document=originalDocument;
 }
});

test('a failed gallery image unhides the next source so lazy loading can continue',async()=>{
 const originalDocument=globalThis.document;
 globalThis.document={baseURI:'http://localhost:4173/'};
 try{
  const image=fakeImage();
  const platform={supabaseUrl:'https://kamby-fixture.invalid',storage:{from:()=>({createSignedUrl:async path=>({data:{signedUrl:'https://images.test/'+path},error:null})})}};
  const product={
   image_url:'https://kamby-fixture.invalid/storage/v1/object/sign/kg-product-images/legacy/original.webp?token=test',
   images:[{storage_path:'store/product/primary.webp',sort_order:0}]
  };
  await showProductThumbnail(platform,product,image);
  image.onerror();
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(image.hidden,false);
  assert.equal(image.style.opacity,'0');
  assert.equal(image.src,'https://images.test/legacy/original.webp');
 }finally{
  if(originalDocument===undefined)delete globalThis.document;
  else globalThis.document=originalDocument;
 }
});
