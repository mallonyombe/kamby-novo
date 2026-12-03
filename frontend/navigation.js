const mainRoutes = new Map([
  ['#inicio', 'inicio'],
  ['#lojas', 'lojas'],
  ['#carrinho', 'carrinho'],
  ['#perfil', 'perfil'],
  ['#definicoes', 'perfil']
]);

// Old links remain valid, but always open the original account form.
export function canonicalAccountHash(hash) {
  return hash === '#entrar' || hash === '#login-email' ? '#definicoes/entrar' : hash;
}

export function mainRouteDestination(hash) {
  return mainRoutes.get(hash) || null;
}

// Back/forward can change the path or query as well as the fragment.
// A fragment traversal raises both events for the same destination.
export function listenForNavigation(browser, navigate) {
  let traversedURL = '';
  browser.addEventListener('popstate', () => {
    traversedURL = browser.location.href;
    navigate();
  });
  browser.addEventListener('hashchange', event => {
    const handled = event.newURL === traversedURL;
    traversedURL = '';
    if (!handled) navigate();
  });
}

// Only encoded route segments are decoded here; query search stays URLSearchParams-owned.
export function decodeRouteSegment(value) {
  try { const decoded=decodeURIComponent(value);return decoded.trim() && !/[\u0000-\u001f\u007f]/.test(decoded) ? decoded : null; }
  catch { return null; }
}
export function hasInvalidRouteSegment(hash) {
  const prefixes=['#carrinho/loja/','#definicoes/','#lojista/','#produto/','#loja/'];
  const prefix=prefixes.find(value=>hash.startsWith(value));
  return Boolean(prefix && decodeRouteSegment(hash.slice(prefix.length))===null);
}
export function navigateMain(history, currentHash, destinationHash) {
  if (currentHash===destinationHash) return;
  history.pushState(null,'',destinationHash);
}
export function isAuthCallback(search,hash) {
  const query=new URLSearchParams(search);
  return query.has('code') || query.has('error') || query.get('account')==='recovery' || /(?:^#|&)access_token=/.test(hash);
}
