const cacheName = 'kamby-shell-' + BUILD_VERSION;
const base = new URL('./', self.registration.scope);
const shell = new URL('index.html', base);
const privatePath = /^(?:admin(?:[./-]|$)|(?:api|auth|rest|storage|functions|graphql|realtime)(?:\/|$))/i;
const staticPath = /^(?:[a-z0-9_.-]+\/)*[a-z0-9_.-]+\.(?:js|css|png|jpg|webp|svg|webmanifest)$/i;
const authParameters = ['code', 'access_token', 'refresh_token', 'token', 'token_hash', 'error', 'error_description'];

function isInScope(url) {
  return url.origin === base.origin && url.pathname.startsWith(base.pathname);
}

function isPublicAsset(url) {
  if (!isInScope(url) || url.search || url.hash) return false;
  const path = url.pathname.slice(base.pathname.length);
  return !privatePath.test(path) && (url.href === shell.href || staticPath.test(path));
}

const assets = new Set(BUILD_ASSETS.map(path => new URL(path, base)).filter(isPublicAsset).map(url => url.href));
const precache = new Set(BUILD_PRECACHE_ASSETS.map(path => new URL(path, base))
  .filter(url => isPublicAsset(url) && assets.has(url.href)).map(url => url.href));

function canCache(response) {
  const cacheControl = response.headers.get('Cache-Control') || '';
  const vary = (response.headers.get('Vary') || '').split(',').map(value => value.trim().toLowerCase());
  // Only complete, public representations may become an offline build asset.
  return response.status === 200 && !response.redirected &&
    !vary.some(value => ['*', 'cookie', 'authorization'].includes(value)) &&
    !/(?:^|,)\s*(?:private|no-store)\b/i.test(cacheControl);
}

async function prepareShell() {
  const urls = [...precache];
  const cache = await caches.open(cacheName);
  // Small batches bound concurrent transfers and retained response bodies.
  // Any rejected download/write still fails installation; activation is not forced.
  for (let offset = 0; offset < urls.length; offset += 4) {
    const downloads = await Promise.all(urls.slice(offset, offset + 4).map(async url => {
      const request = new Request(url, { cache: 'reload', credentials: 'omit', redirect: 'error' });
      const response = await fetch(request);
      if (!canCache(response)) {
        throw new Error('O ficheiro não pode integrar o acesso offline: ' + new URL(url).pathname);
      }
      return [request, response];
    }));
    await Promise.all(downloads.map(([request, response]) => cache.put(request, response)));
  }
}

self.addEventListener('install', event => {
  // Do not activate an incompatible build while existing app windows use the previous shell.
  event.waitUntil(prepareShell());
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(key => key.startsWith('kamby-shell-') && key !== cacheName)
      .map(key => caches.delete(key))
  )));
});

// A cache failure must not turn a successful public network response into an error.
async function openRuntimeCache() {
  try { return await caches.open(cacheName); }
  catch { return null; }
}
async function readRuntimeCache(cache, key) {
  if (!cache) return undefined;
  try { return await cache.match(key); }
  catch { return undefined; }
}
async function writeRuntimeCache(cache, key, response) {
  if (!cache || !canCache(response)) return;
  try { await cache.put(key, response.clone()); }
  catch { /* Quota or storage failure: keep the original network response usable. */ }
}
async function serveShell(request) {
  const cache = await openRuntimeCache();
  const cached = await readRuntimeCache(cache, shell.href);
  if (cached) return cached;
  try {
    const response = await fetch(request, { cache: 'reload' });
    await writeRuntimeCache(cache, shell.href, response);
    return response;
  } catch {
    return await readRuntimeCache(cache, shell.href) || Response.error();
  }
}

async function serveAsset(request) {
  const cache = await openRuntimeCache();
  const cached = await readRuntimeCache(cache, request);
  if (cached) return cached;
  const response = await fetch(request, { cache: 'reload' });
  await writeRuntimeCache(cache, request, response);
  return response;
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || request.cache === 'no-store' || request.headers.has('Authorization') ||
      request.headers.has('Range') || request.headers.has('If-Range')) return;
  const url = new URL(request.url);
  if (!isInScope(url) || privatePath.test(url.pathname.slice(base.pathname.length))) return;
  const appNavigation = request.mode === 'navigate' &&
    (url.pathname === base.pathname || url.pathname === shell.pathname) &&
    !url.search && !authParameters.some(parameter => url.searchParams.has(parameter));
  if (!appNavigation && !assets.has(url.href)) return;

  event.respondWith(appNavigation ? serveShell(request) : serveAsset(request));
});
