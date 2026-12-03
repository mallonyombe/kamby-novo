// The server owns the clock and opening rules. Never infer permission from device time.
export const STORE_CLOSED_COPY = 'Loja fechada. Podes guardar os artigos no carrinho e voltar mais tarde.';
export const STORE_UNKNOWN_COPY = 'Não foi possível confirmar se a loja está aberta. Tenta novamente.';
export function publicStoreStatus(store) {
  if (store?.status !== 'approved') return '';
  const isOpen = store.isOpen ?? store.is_open;
  return isOpen === true ? 'Aberta' : isOpen === false ? 'Fechada' : '';
}
export async function requireStoreOpen(request, storeId) {
  let status;
  try {
    status = await request('/rest/v1/rpc/kg_store_contact_availability', {
      method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({p_store_id:storeId})
    });
  } catch { throw new Error(STORE_UNKNOWN_COPY); }
  if (status?.available !== true) throw new Error(status?.reason === 'closed' ? STORE_CLOSED_COPY : STORE_UNKNOWN_COPY);
  return status;
}
// Guards every handoff, including a second click after a popup was blocked.
export async function checkedStoreHandoff(request, storeId, handoff) {
  await requireStoreOpen(request, storeId);
  return handoff();
}
export function formatOpeningHours(hours) {
  const days=['Segunda-feira','Terça-feira','Quarta-feira','Quinta-feira','Sexta-feira','Sábado','Domingo'];
  if (!Array.isArray(hours) || !hours.length) return '';
  return days.map((name,day)=>{
    const item=hours.find(h=>h && h.day===day);
    if (!item || item.closed) return name+' · Fechado';
    return name+' · '+item.open+'–'+item.close+(item.close<item.open?' (dia seguinte)':'');
  }).join('\n');
}

// Presentation only: share concurrent checks and reuse a recent positive
// preview briefly during quantity edits. The final handoff must use
// requireStoreOpen directly, never this cache. Negative results are not cached.
export function createStoreAvailabilityPreview(request,{maxAge=5000,limit=64,now=Date.now}={}) {
  const entries=new Map();
  return function preview(storeId){
    const previous=entries.get(storeId);
    if(previous && (previous.pending || (now()>=previous.at && now()-previous.at<maxAge))) return previous.promise;
    entries.delete(storeId);
    const entry={pending:true,at:0,promise:null};
    entry.promise=requireStoreOpen(request,storeId).then(status=>{
      entry.at=now();entry.pending=false;return status;
    },error=>{if(entries.get(storeId)===entry)entries.delete(storeId);throw error;});
    entries.set(storeId,entry);
    // Bound the presentation cache without abandoning active consumers.
    while(entries.size>limit) entries.delete(entries.keys().next().value);
    return entry.promise;
  };
}
