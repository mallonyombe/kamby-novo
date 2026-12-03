const publicRead = /^\/rest\/v1\/(?:kg_products|kg_stores)\?/;
const publicCategories = '/rest/v1/rpc/kg_feed_categories';

export function catalogueCacheMode(path, method = 'GET') {
  if (String(method).toUpperCase() !== 'GET') return 'no-store';
  return publicRead.test(path) || path === publicCategories ? 'no-cache' : 'no-store';
}
