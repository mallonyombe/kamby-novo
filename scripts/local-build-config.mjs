// Only a local Supabase may be used in a development build. Never silently
// fall back to the hosted project, and never accept a privileged key.
export function localBuildConfig(env) {
  if (env.KAMBY_BUILD_TARGET !== 'local') throw Error('Specify KAMBY_BUILD_TARGET=local');
  const url = new URL(env.KAMBY_SUPABASE_URL || 'http://127.0.0.1:54321');
  if (url.protocol !== 'http:' || !['127.0.0.1','localhost','[::1]'].includes(url.hostname) || url.username || url.password || url.pathname !== '/' || url.search || url.hash) throw Error('Local build requires a loopback Supabase URL');
  const key = env.KAMBY_SUPABASE_PUBLISHABLE_KEY || '';
  let anon = false;
  if (/^[\w-]+\.[\w-]+\.[\w-]+$/.test(key)) {
    try { anon = JSON.parse(Buffer.from(key.split('.')[1],'base64url').toString()).role === 'anon'; } catch {}
  }
  if (!/^sb_publishable_[A-Za-z0-9_-]+$/.test(key) && !anon) throw Error('Provide the local publishable/anon key, never a service_role or secret key');
  return {supabaseUrl:url.origin,publishableKey:key,imageBucket:'kg-product-images',pageSize:60};
}
