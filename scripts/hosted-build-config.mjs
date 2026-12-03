const retiredProject = 'wbjhhkjriqeloiinvbii';
export function hostedBuildConfig(env) {
  const ref = env.KAMBY_EXPECTED_PROJECT_REF || '';
  if (!/^[a-z0-9]{20}$/.test(ref) || ref === retiredProject) throw Error('Indica o project ref da nova conta autorizada; a conta anterior está bloqueada.');
  const url = new URL(env.KAMBY_SUPABASE_URL || '');
  if (url.href !== `https://${ref}.supabase.co/`) throw Error('URL deve corresponder exactamente ao project ref autorizado.');
  const key = env.KAMBY_SUPABASE_PUBLISHABLE_KEY || '';
  // Only modern public keys. Never embed a secret or service-role JWT.
  if (!/^sb_publishable_[A-Za-z0-9_-]{20,}$/.test(key) || /fixture|placeholder|example|replace|your_key/i.test(key)) throw Error('É necessária a publishable key real do projecto novo.');
  if (env.VERCEL_ENV && env.VERCEL_ENV !== 'production') throw Error('Build alojado bloqueado em Vercel Preview; usa um ambiente de teste separado.');
  return {supabaseUrl:url.origin,publishableKey:key,imageBucket:'kg-product-images',pageSize:60};
}
export const fixtureBuildConfig = Object.freeze({supabaseUrl:'https://kamby-fixture.invalid',publishableKey:'sb_publishable_offline_fixture',imageBucket:'kg-product-images',pageSize:60});
