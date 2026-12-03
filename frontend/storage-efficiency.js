// Validate signed links before the SDK or the UI constructs an image URL.
// No token is stored here, and the server still enforces Storage RLS.
export function signedRelative(payload, base, bucket, path) {
  if (!payload || payload.error) return '';
  const candidate = payload.signedURL ?? payload.signedUrl;
  if (typeof candidate !== 'string' || !candidate.trim()) return '';
  try {
    const origin = new URL(base).origin;
    const url = new URL(candidate.startsWith('/object/sign/') ? '/storage/v1' + candidate : candidate, origin);
    const prefix = '/storage/v1/object/sign/' + encodeURIComponent(bucket) + '/';
    if (url.origin !== origin || url.username || url.password || url.hash || !url.pathname.startsWith(prefix) ||
      decodeURIComponent(url.pathname.slice(prefix.length)) !== path || !url.searchParams.get('token')) return '';
    return url.pathname.slice('/storage/v1'.length) + url.search;
  } catch { return ''; }
}

// The installed SDK concatenates data.signedURL even when it is undefined.
export async function guardStorageSigningResponse(input, init, response, base) {
  const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url);
  const method = String(init?.method || input?.method || 'GET').toUpperCase();
  const match = url.pathname.match(/^\/storage\/v1\/object\/sign\/([^/]+)\/(.+)$/);
  if (!response.ok || method !== 'POST' || url.origin !== new URL(base).origin || !match) return response;
  let body, signedURL;
  try {
    body = await response.clone().json();
    signedURL = signedRelative(body, base, decodeURIComponent(match[1]), decodeURIComponent(match[2]));
  } catch { signedURL = ''; }
  if (!signedURL) return new Response(JSON.stringify({statusCode:'502',message:'Invalid Storage signing response'}), {status:502,headers:{'Content-Type':'application/json'}});
  if (body.signedURL === signedURL) return response;
  return new Response(JSON.stringify({...body,signedURL}), {status:response.status,headers:{'Content-Type':'application/json'}});
}

// Batch only public catalogue signatures. Never batch private account images,
// or share across authenticated identities. Existing in-memory URL TTL remains.
export function createCatalogueSigningBatch({request, base, bucket, delay = 8, limit = 24}) {
  let waiting = new Map(), timer = null, running = false;
  function schedule() {
    if (timer !== null || running || !waiting.size) return;
    timer = setTimeout(() => { timer = null; void flush(); }, delay);
  }
  async function flush() {
    if (running) return;
    running = true;
    try {
      while (waiting.size) {
        const entries = [...waiting.entries()].slice(0, limit);
        for (const [path] of entries) waiting.delete(path);
        try {
          const rows = await request('/storage/v1/object/sign/' + encodeURIComponent(bucket), {
            method:'POST', headers:{'Content-Type':'application/json'},
            body:JSON.stringify({expiresIn:3600,paths:entries.map(([path])=>path)})
          });
          if (!Array.isArray(rows)) throw Error('Resposta inválida do Storage');
          const byPath = new Map(rows.filter(row=>typeof row?.path==='string').map(row=>[row.path,row]));
          for (const [path, consumers] of entries) {
            const signedURL = signedRelative(byPath.get(path),base,bucket,path);
            for (const {resolve} of consumers) resolve({signedURL});
          }
        } catch (error) {
          for (const [,consumers] of entries) for (const {reject} of consumers) reject(error);
        }
      }
    } finally { running = false; schedule(); }
  }
  return path => new Promise((resolve,reject)=>{
    if (!waiting.has(path)) waiting.set(path,[]);
    waiting.get(path).push({resolve,reject});
    schedule();
  });
}
