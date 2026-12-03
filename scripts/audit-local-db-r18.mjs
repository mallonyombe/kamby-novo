// Local-only audit: creates a fresh in-memory PGlite, never connects to Supabase.
import {PGlite} from '@electric-sql/pglite';
import {readFileSync,readdirSync} from 'node:fs';
import assert from 'node:assert/strict';
const read=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const db=new PGlite();
const skipped=['20261130094142_consolidate_kamby_categories_and_store_selection.sql','20261130095617_archive_legacy_category_tables.sql'];
const archived=['20261130120000_store_category_ownership.sql','20261130130000_simplified_category_catalogue.sql'];
const files=[...readdirSync(new URL('../supabase/migrations/',import.meta.url)).filter(f=>f.endsWith('.sql')&&!skipped.includes(f)&&!f.includes('_fresh_category_consolidation')&&!f.includes('_pilot_privacy')).map(f=>'supabase/migrations/'+f),...archived.map(f=>'supabase/migration-archive/'+f)].sort((a,b)=>a.split('/').at(-1).localeCompare(b.split('/').at(-1)));
const query=async sql=>(await db.query(sql)).rows;
const publicTables=()=>query(`select c.relname,c.relrowsecurity,has_table_privilege('anon',c.oid,'SELECT') as anon_read,has_table_privilege('authenticated',c.oid,'SELECT') as auth_read,has_table_privilege('anon',c.oid,'INSERT,UPDATE,DELETE') as anon_write from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind in ('r','p') order by 1`);
const definerFunctions=()=>query(`select n.nspname,p.proname,pg_get_function_identity_arguments(p.oid) args,p.proconfig,has_function_privilege('anon',p.oid,'EXECUTE') anon_exec,has_function_privilege('authenticated',p.oid,'EXECUTE') auth_exec from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','kg_private') and p.prosecdef order by 1,2,3`);
function assertRls(tables){assert.ok(tables.length>0);assert.deepEqual(tables.filter(t=>!t.relrowsecurity).map(t=>t.relname),[]);}
function assertDefiners(functions){assert.ok(functions.length>0);assert.deepEqual(functions.filter(f=>!f.proconfig?.includes('search_path=""')).map(f=>f.proname),[]);}
function assertAnon(functions){assert.deepEqual(functions.filter(f=>f.nspname==='public'&&f.anon_exec).map(f=>f.proname).sort(),['kg_current_account_terms','kg_read_terms_version','kg_registration_documents']);}
try {
 await db.exec(read('supabase/tests/mock-platform.sql'));
 for(const f of files)await db.exec(read(f));
 console.log('REPLAY',JSON.stringify({migrations:files.length,skipped,archived}));
 const tables=await publicTables(),functions=await definerFunctions();
 console.log('TABLES',JSON.stringify(tables));console.log('DEFINERS',JSON.stringify(functions));
 assertRls(tables);console.log('PASS: RLS enabled on all '+tables.length+' public tables');
 assertDefiners(functions);console.log('PASS: empty search_path on all '+functions.length+' SECURITY DEFINER functions in audited schemas');
 assertAnon(functions);console.log('PASS: only three public SECURITY DEFINER legal/registration functions executable by anon');
 assert.deepEqual(tables.filter(t=>t.anon_write).map(t=>t.relname),[]);console.log('PASS: no anon INSERT/UPDATE/DELETE table privileges in public');
 const views=await query(`select c.relname,c.reloptions,has_table_privilege('anon',c.oid,'SELECT') anon_read,has_table_privilege('authenticated',c.oid,'SELECT') auth_read from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind in ('v','m')`);
 assert.deepEqual(views.filter(v=>(v.anon_read||v.auth_read)&&!v.reloptions?.includes('security_invoker=true')),[]);console.log('PASS: no exposed owner-rights views in public ('+views.length+' views/materialized views)');
 // Catalogue foreign-key support: inventory only, not a performance finding.
 const indexes=await query(`select t.relname table_name,c.conname,pg_get_constraintdef(c.oid) definition,exists(select 1 from pg_index i where i.indrelid=t.oid and i.indisvalid and i.indpred is null and i.indnkeyatts>=cardinality(c.conkey) and (select array_agg(i.indkey[k] order by k) from generate_series(0,cardinality(c.conkey)-1) k)=c.conkey) leading_index from pg_constraint c join pg_class t on t.oid=c.conrelid join pg_namespace n on n.oid=t.relnamespace where n.nspname='public' and c.contype='f' order by 1,2`);
 console.log('FK_INDEX_INVENTORY',JSON.stringify(indexes));
 // Mutation controls: deliberately weaken this synthetic database, prove audit fails, rollback.
 await db.exec('begin; alter table public.kg_cart_items disable row level security;');
 assert.throws(()=>assertRls([]));const unsafeTables=await publicTables();assert.throws(()=>assertRls(unsafeTables));await db.exec('rollback');
 console.log('PASS: negative control detects disabled RLS and rolls back');
 await db.exec('begin; grant execute on function public.kg_submit_product_report(uuid,text,text) to anon;');
 const unsafeFunctions=await definerFunctions();assert.throws(()=>assertAnon(unsafeFunctions));await db.exec('rollback');
 console.log('PASS: negative control detects unexpected anonymous execution grant and rolls back');
 assertRls(await publicTables());assertAnon(await definerFunctions());console.log('PASS: baseline security assertions restored after both rollbacks');
} finally {await db.close();}
