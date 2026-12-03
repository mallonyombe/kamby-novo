import test from 'node:test';
import assert from 'node:assert/strict';
import {hostedBuildConfig,fixtureBuildConfig} from '../scripts/hosted-build-config.mjs';
import {localBuildConfig} from '../scripts/local-build-config.mjs';
const ref='abcdefghijklmnopqrst', key='sb_publishable_'+ 'x'.repeat(32);
const good={KAMBY_EXPECTED_PROJECT_REF:ref,KAMBY_SUPABASE_URL:`https://${ref}.supabase.co`,KAMBY_SUPABASE_PUBLISHABLE_KEY:key};
test('hosted build requires an explicitly matching project and public key',()=>{assert.equal(hostedBuildConfig(good).supabaseUrl,good.KAMBY_SUPABASE_URL);assert.throws(()=>hostedBuildConfig({}));assert.throws(()=>hostedBuildConfig({...good,KAMBY_EXPECTED_PROJECT_REF:'zzzzzzzzzzzzzzzzzzzz'}));});
test('retired project, service keys, fixture keys and preview are rejected',()=>{const old='wbjhhkjriqeloiinvbii';assert.throws(()=>hostedBuildConfig({...good,KAMBY_EXPECTED_PROJECT_REF:old,KAMBY_SUPABASE_URL:`https://${old}.supabase.co`}));for(const k of ['sb_secret_'+key,'sb_publishable_fixture',fixtureBuildConfig.publishableKey])assert.throws(()=>hostedBuildConfig({...good,KAMBY_SUPABASE_PUBLISHABLE_KEY:k}));assert.throws(()=>hostedBuildConfig({...good,VERCEL_ENV:'preview'}));});
test('local build rejects hosted API and privileged keys',()=>{assert.throws(()=>localBuildConfig({...good,KAMBY_BUILD_TARGET:'local'}));assert.throws(()=>localBuildConfig({KAMBY_BUILD_TARGET:'local',KAMBY_SUPABASE_PUBLISHABLE_KEY:'sb_secret_test'}));assert.equal(localBuildConfig({KAMBY_BUILD_TARGET:'local',KAMBY_SUPABASE_PUBLISHABLE_KEY:'sb_publishable_fixture'}).supabaseUrl,'http://127.0.0.1:54321');});
