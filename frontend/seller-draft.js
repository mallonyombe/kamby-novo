// Only business contact details are saved. Permission and consent are always read from the server.
export function sellerDraft(userId, storage) {
  const key = 'kamby:seller-setup:' + userId;
  let draft = null;
  function change(action) {
    try { action(storage || globalThis.localStorage); } catch { /* Continue in memory. */ }
  }
  change(store => {
    const saved = JSON.parse(store.getItem(key));
    if (typeof saved?.name === 'string' && typeof saved.phone === 'string') {
      draft = { name: saved.name.slice(0, 80), phone: saved.phone.slice(0, 24) };
    }
  });
  return {
    get values() { return draft; },
    save(name, phone) {
      draft = { name, phone };
      change(store => store.setItem(key, JSON.stringify(draft)));
    },
    clear() {
      draft = null;
      change(store => store.removeItem(key));
    }
  };
}

// Local, unsubmitted new-product drafts only. No credentials, permission data,
// signed URLs or server publication state are written to this database.
const draftDatabase = 'kamby-product-drafts-v1';
const draftTable = 'drafts';
const cleanupKey = '__cleanup_generation__';
const draftLifetime = 7 * 24 * 60 * 60 * 1000;
const fields = ['id','title','category_id','description','condition','attributes','price','quantity','in_stock','promotionEnabled','promoPrice','promotionStartDate','promotionStartTime','promotionEndDate','promotionEndTime','variantsEnabled','hadVariants'];
const variantFields = ['id','option_name','price','quantity','in_stock','promotionEnabled','promoPrice','promotionStartDate','promotionStartTime','promotionEndDate','promotionEndTime','imageKey'];
function pickScalars(value, keys) {
  const output = {};
  for (const key of keys) {
    const item = value[key];
    if (typeof item === 'string' && item.length <= 5000 || typeof item === 'boolean') output[key] = item;
  }
  return output;
}
function snapshotProduct(model) {
  if (!model?.id || model.status !== 'draft' || model.updated_at || !Array.isArray(model.images) || model.images.length > 10 || !Array.isArray(model.variants) || model.variants.length > 100) throw Error('Rascunho local inválido.');
  const images = model.images.map(photo => {
    if (typeof photo.key !== 'string' || !(photo.file instanceof Blob) || !['image/jpeg','image/png','image/webp'].includes(photo.file.type) || photo.file.size < 1 || photo.file.size > 5*1024*1024) throw Error('Fotografia inválida no rascunho.');
    return {key:photo.key,file:photo.file,path:'',preview:''};
  });
  return {...pickScalars(model,fields),status:'draft',updated_at:null,images,variants:model.variants.map(v=>pickScalars(v,variantFields))};
}
function openDraftDatabase() {
  return new Promise((resolve,reject)=>{
    const request=globalThis.indexedDB.open(draftDatabase,1);
    request.onupgradeneeded=()=>request.result.createObjectStore(draftTable);
    request.onerror=()=>reject(request.error);
    let abandoned=false;
    request.onblocked=()=>{abandoned=true;reject(Error('Armazenamento de rascunhos indisponível.'));};
    request.onsuccess=()=>{if(abandoned)request.result.close();else resolve(request.result);};
  });
}
// Resolve on transaction completion, not on the put/delete request's success.
async function draftTransaction(key, mutate) {
  const db=await openDraftDatabase();
  try {
    return await new Promise((resolve,reject)=>{
      const tx=db.transaction(draftTable,'readwrite');
      const store=tx.objectStore(draftTable);
      let value, failure;
      tx.oncomplete=()=>resolve(value);
      tx.onabort=()=>reject(failure||tx.error||Error('Não foi possível guardar o rascunho.'));
      const read=store.get(key);
      read.onsuccess=()=>{
        const generation=store.get(cleanupKey);
        generation.onsuccess=()=>{
          try {
            const result=mutate(read.result,generation.result);
            value=result.value;
            if(result.write)store.put(result.write,key);
            if(result.remove)store.delete(key);
          } catch(error) {failure=error;tx.abort();}
        };
      };
    });
  } finally {db.close();}
}
export async function openProductDraft(userId,storeId,transact=draftTransaction) {
  if(typeof userId!=='string'||!userId||typeof storeId!=='string'||!storeId)throw Error('Conta ou loja inválida.');
  const key=JSON.stringify([userId,storeId]);
  let generation;
  const record=await transact(key,(row,epoch)=>{
    generation=epoch;
    if(!row)return {value:null};
    if(row.expiresAt<=Date.now())return {remove:true,value:null};
    return {value:row};
  });
  let revision=record?.revision||null;
  const model=record?snapshotProduct(record.model):null;
  let chain=Promise.resolve();
  function compare(row,epoch) {
    if(epoch!==generation||(row?.revision||null)!==revision)throw Error('O rascunho foi alterado noutra janela.');
  }
  function enqueue(operation) {
    const result=chain.then(operation);
    chain=result.catch(()=>{});
    return result;
  }
  return {model,save:async value=>{
    const saved=snapshotProduct(value);
    return enqueue(async()=>{
      const next=crypto.randomUUID();
      await transact(key,(row,epoch)=>{compare(row,epoch);return {write:{revision:next,expiresAt:Date.now()+draftLifetime,model:saved}};});
      revision=next;
    });
  },clear:()=>enqueue(async()=>{
    await transact(key,(row,epoch)=>{compare(row,epoch);return {remove:true};});
    revision=null;
  })};
}

// The existing explicit device-cleanup command also removes local product drafts.
export async function clearProductDrafts() {
  if(!globalThis.indexedDB)return;
  const db=await openDraftDatabase();
  try {
    await new Promise((resolve,reject)=>{
      const tx=db.transaction(draftTable,'readwrite');
      tx.oncomplete=resolve;
      tx.onabort=()=>reject(tx.error||Error('Não foi possível limpar os rascunhos.'));
      const store=tx.objectStore(draftTable);
      store.clear();
      // A non-personal marker invalidates every handle opened before cleanup.
      store.put(crypto.randomUUID(),cleanupKey);
    });
  } finally {db.close();}
}


// A pending submission is retained until the server confirms its outcome.
// It contains product data and object paths, never credentials or signed URLs.
export async function openProductSubmission(userId, storeId, backend, transact=draftTransaction) {
  if (!userId || !storeId || !backend) throw Error('Conta, loja ou origem inválida.');
  const key=JSON.stringify(['submission',backend,userId,storeId]);
  let generation;
  const pending=await transact(key,(row,epoch)=>{generation=epoch;return {value:row?.pending||null};});
  let request=pending?.receipt.request||null;
  let chain=Promise.resolve();
  const enqueue=operation=>{const result=chain.then(operation);chain=result.catch(()=>{});return result;};
  function compare(row,epoch) {
    if(epoch!==generation || (row?.pending?.receipt.request||null)!==request) throw Error('A gravação pendente foi alterada noutra janela.');
  }
  return {pending,save(receipt,model){
    const saved={receipt:structuredClone(receipt),model:{...pickScalars(model,fields),status:model.status,updated_at:model.updated_at||null,
      images:model.images.map(photo=>({key:photo.key,path:photo.path,preview:'',file:null})),
      variants:model.variants.map(variant=>pickScalars(variant,variantFields))}};
    return enqueue(async()=>{
      await transact(key,(row,epoch)=>{compare(row,epoch);if(request&&request!==receipt.request)throw Error('Confirma a gravação anterior antes de continuar.');return {write:{pending:saved}};});
      request=receipt.request;
    });
  },clear(){return enqueue(async()=>{
    await transact(key,(row,epoch)=>{compare(row,epoch);return {remove:true};});request=null;
  });}};
}
