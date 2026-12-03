import {analyticsAllowed} from './analytics.js';

const eventKinds = new Set(['store_view', 'product_view', 'whatsapp_click']);

export function trackStoreEvent(storeId, kind, productId = null) {
  if (!analyticsAllowed() || !storeId || !eventKinds.has(kind)) return;
  void import('./platform.js')
    .then(({trackStoreEvent: record}) => record(storeId, kind, productId))
    .catch(error => console.warn('Kamby: não foi possível registar a interação pública.', error));
}
