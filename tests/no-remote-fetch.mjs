// Tests use fixtures. A real external fetch must never spend hosted quota.
// This protects global fetch; it is not an OS-level network sandbox.
const realFetch = globalThis.fetch;
globalThis.fetch = function(input, init) {
  const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url);
  if (!['127.0.0.1','localhost','[::1]'].includes(url.hostname)) {
    return Promise.reject(new Error('Remote fetch blocked in local tests'));
  }
  return realFetch(input, {...init,redirect:'error'});
};
