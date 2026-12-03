import test from 'node:test';
import assert from 'node:assert/strict';
import {catalogueCacheMode} from '../frontend/catalogue-cache.js';

test('only anonymous public catalogue GETs can use HTTP revalidation', () => {
  for (const path of [
    '/rest/v1/kg_products?select=id',
    '/rest/v1/kg_stores?status=eq.approved',
    '/rest/v1/rpc/kg_feed_categories'
  ]) {
    assert.equal(catalogueCacheMode(path), 'no-cache', path);
  }
  for (const [path, method] of [
    ['/rest/v1/rpc/kg_search_catalogue', 'POST'],
    ['/rest/v1/rpc/kg_check_store_open', 'POST'],
    ['/storage/v1/object/sign/kg-product-images/item', 'POST'],
    ['/rest/v1/kg_products?select=id', 'PATCH'],
    ['/rest/v1/kg_admin_detail?p_kind=users', 'GET']
  ]) {
    assert.equal(catalogueCacheMode(path, method), 'no-store', path + ' ' + method);
  }
});
