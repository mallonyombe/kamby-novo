import {createRecoveryLatch} from './account-recovery.js';
import { createClient } from '@supabase/supabase-js';
import { catalogueConfig } from './catalogue-config.js';
import { guardStorageSigningResponse } from './storage-efficiency.js';
export { catalogueConfig };
export const accountStorageKey = `kamby:account:${new URL(catalogueConfig.supabaseUrl).host}`;
export const platform = createClient(catalogueConfig.supabaseUrl, catalogueConfig.publishableKey, {
  global: {
    fetch: async (input, init) => {
      const url = new URL(typeof input === 'string' || input instanceof URL ? input : input.url);
      // The SDK can add a user session to both reads and writes. Keep those
      // responses out of the browser's HTTP cache.
      const options = { ...init, cache: 'no-store' };
      if (url.origin !== new URL(catalogueConfig.supabaseUrl).origin) throw Error('Unexpected backend origin');
      const response = await fetch(input, options);
      return guardStorageSigningResponse(input, options, response, catalogueConfig.supabaseUrl);
    }
  },
  auth: { storageKey: accountStorageKey, persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: 'pkce' }
});
const recoveryLatch=createRecoveryLatch();
platform.auth.onAuthStateChange((event, session) => recoveryLatch.observe(event,session));
export const consumePasswordRecovery = () => recoveryLatch.consume();
// No telemetry or contact history is collected during the pilot.
export function trackStoreEvent() {}
