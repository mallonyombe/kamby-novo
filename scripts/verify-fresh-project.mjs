// Replays every active migration against a fresh PGlite database. No remote requests.
// The mock supplies Auth and Storage metadata only, not their network APIs.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
import assert from 'node:assert/strict';
const root=new URL('../',import.meta.url);
const read=f=>readFileSync(new URL(f,root),'utf8');
const db=new PGlite();
const pass=msg=>console.log('PASS: '+msg);
try {
 await db.exec(read('supabase/tests/mock-platform.sql'));
 const files=readdirSync(new URL('supabase/migrations/',root)).filter(f=>f.endsWith('.sql')).sort();
 assert(files.length>0);
 for(const file of files){try{await db.exec(read('supabase/migrations/'+file));pass(file);}catch(error){throw Error(file+': '+error.message,{cause:error});}}
 const row=async sql=>(await db.query(sql)).rows[0];
 const counts=await row(`select (select count(*)::int from public.kg_categories where is_active) categories, (select count(*)::int from public.kg_products) products,(select count(*)::int from public.kg_stores) stores,(select count(*)::int from auth.users) users`);
 assert.deepEqual(counts,{categories:21,products:0,stores:0,users:0});pass('21 official categories, no users, stores or products');
 const documents=await row(`select public.kg_registration_documents() as docs`);
 assert.deepEqual(documents.docs,{terms_version:'2026-12-02.1',privacy_version:'2026-12-02.1'});pass('current legal version matches registration');
 const security=await row(`select count(*)::int n from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and c.relname like 'kg_%' and not c.relrowsecurity`);
 assert.equal(security.n,0);pass('all public kg_ tables enable RLS');
 const bypass=await row(`select count(*)::int n from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','kg_private') and p.proname like 'kg_%' and p.prosecdef and not coalesce(p.proconfig::text like '%search_path=%',false)`);
 assert.equal(bypass.n,0);pass('public kg_ SECURITY DEFINER functions set search_path');
 const perms=await row(`select has_column_privilege('anon','public.kg_store_events','id','INSERT') anon_insert, has_column_privilege('authenticated','public.kg_store_events','product_id','INSERT') auth_insert, has_function_privilege('anon','public.kg_record_app_session(uuid,uuid)','EXECUTE') audience,has_function_privilege('authenticated','public.kg_record_contact_activity(uuid,uuid,uuid)','EXECUTE') contacts,has_function_privilege('authenticated','public.kg_email_marketing_choice(uuid,boolean)','EXECUTE') marketing`);
 assert(Object.values(perms).every(v=>v===false));pass('telemetry and marketing writes revoked for clients');
 const buckets=(await db.query(`select id,public,file_size_limit from storage.buckets order by id`)).rows;assert(buckets.some(b=>b.id==='kg-product-images'&&!b.public));assert(buckets.some(b=>b.id==='kg-profile-photos'&&!b.public));pass('required private Storage buckets exist');
 const base={kamby_registration:true,adult_declared:true,legal_accepted:true,terms_version:'2026-12-02.1',privacy_version:'2026-12-02.1',email_marketing:false};
 const hook=async (metadata,provider='email')=>(await db.query('select public.kg_before_user_created($1::jsonb) result',[JSON.stringify({user:{app_metadata:{provider},user_metadata:metadata}})])).rows[0].result;
 assert.deepEqual(await hook(base),{});for(const metadata of [{...base,email_marketing:true},{...base,adult_declared:false},{...base,privacy_version:'2026-11-28.1'},{...base,legal_accepted:false}])assert((await hook(metadata)).error);assert((await hook(base,'google')).error);pass('registration hook requires current documents, adult declaration and no marketing; blocks first OAuth signup');
 assert.equal((await row(`select count(*)::int n from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname in ('kamby_categories','kb_categories','kamby_products','kb_products')`)).n,0);pass('legacy production-only objects absent');
 console.log(`FRESH_REPLAY_OK migrations=${files.length}; hosted Auth/Storage HTTP NOT_RUN`);
}catch(error){console.error('FAIL:',error.message);process.exitCode=1;}
finally{await db.close();}
