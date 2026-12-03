-- Run after applying the approved clean-install chain, before provisioning any accounts.
select (select count(*) from public.kg_categories where is_active) as active_categories,
       (select count(*) from public.kg_products) as products,
       (select count(*) from public.kg_stores) as stores,
       (select count(*) from auth.users) as users;
select public.kg_registration_documents() as registration_documents;
select id,public,file_size_limit,allowed_mime_types from storage.buckets order by id;
select c.relname,c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relkind='r' and c.relname like 'kg\_%' escape '\' order by c.relname;
select has_column_privilege('anon','public.kg_store_events','id','INSERT') as anon_tracking,
       has_column_privilege('authenticated','public.kg_store_events','product_id','INSERT') as authenticated_tracking,
       has_function_privilege('anon','public.kg_record_app_session(uuid,uuid)','EXECUTE') as audience,
       has_function_privilege('authenticated','public.kg_record_contact_activity(uuid,uuid,uuid)','EXECUTE') as contacts,
       has_function_privilege('authenticated','public.kg_email_marketing_choice(uuid,boolean)','EXECUTE') as marketing;
select version from supabase_migrations.schema_migrations order by version;
-- Expect 21 active categories, no users/stores/products, 2 private Kamby buckets, every kg_ table RLS true, no tracking permissions, both docs 2026-12-02.1 (or approved successor), 43 migration versions. Record sanitized output.
