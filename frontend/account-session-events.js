// Repeated SIGNED_IN and TOKEN_REFRESHED for the same identity are not a logout.
// Keep an in-flight account/terms check valid unless the identity actually changes.
export function createAccountSessionEvents() {
  let known = false;
  let lastUserId = null;
  return function observe(event, session, renderedUserId = null) {
    const userId = session?.user?.id || null;
    const previous = known ? lastUserId : renderedUserId;
    known = true;
    lastUserId = userId;
    if (event === 'INITIAL_SESSION') return {initial:true, invalidate:false, reset:false};
    const invalidate = event === 'SIGNED_OUT' || previous !== userId;
    return {initial:false, invalidate, reset:event === 'SIGNED_OUT' || Boolean(renderedUserId && renderedUserId !== userId)};
  };
}

// A read from an obsolete identity must never hold up or clear a newer read.
// accountRequest is also the controller's guard against committing stale data.
export function createAccountRequests(state, perform) {
  let active = null, verified = null;
  const pending = () => active?.generation === state.accountRequest ? active.promise : null;
  function load() {
    const current = pending();
    if (current) return current;
    const entry = {generation: ++state.accountRequest, promise: null};
    // The read is async; retain its own generation even after another read starts.
    entry.promise = Promise.resolve(perform(entry.generation)).then(result => {
      if (entry.generation === state.accountRequest && state.phase === 'ready' && state.user?.id) {
        verified = {generation:entry.generation, userId:state.user.id, at:Date.now()};
      }
      return result;
    }).finally(() => {
      if (active === entry) active = null;
    });
    active = entry;
    return entry.promise;
  }
  // Only passive triggers use the short freshness window. Explicit verification
  // and identity changes still run the full server-side account checks.
  function refreshIfStale(maxAge = 30000) {
    const current = pending();
    if (current) return current;
    const age = verified ? Date.now() - verified.at : Infinity;
    if (state.phase === 'ready' && state.user?.id && verified?.userId === state.user.id &&
        verified.generation === state.accountRequest && age >= 0 && age < maxAge) return Promise.resolve();
    return load();
  }
  return {load, pending, refreshIfStale};
}

// Independent of profile, merchant roles and editor availability. getSession is
// only a hint; getUser must verify the same identity before account hydration.
export async function verifiedAccountIdentity(client) {
  const {data, error} = await client.auth.getSession();
  if (error) throw error;
  const session = data?.session;
  if (!session) return null;
  const verified = await client.auth.getUser();
  if (verified.error) throw verified.error;
  const user = verified.data?.user;
  if (!user?.id || user.id !== session.user?.id) {
    throw Object.assign(new Error('Não foi possível verificar a sessão.'), {code:'ACCOUNT_IDENTITY_CHANGED'});
  }
  return user;
}
