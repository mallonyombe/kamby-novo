-- Run only after independently verifying the new project reference in Dashboard.
-- Read-only. Do not run DDL or delete anything if a check is nonempty.
select current_database() as database_name, current_user as database_role, version() as postgres_version;
select table_schema,table_name from information_schema.tables where table_schema in ('kg_private','kamby_legacy_archive','kamby_market_private','kb_private') or (table_schema='public' and (table_name like 'kg\_%' escape '\' or table_name like 'kb\_%' escape '\' or table_name like 'kamby\_%' escape '\')) order by 1,2;
select count(*) as auth_users from auth.users;
select id,public,file_size_limit from storage.buckets order by id;
select to_regclass('supabase_migrations.schema_migrations') as migration_history;
-- Expected BEFORE migration: no Kamby tables, no users or buckets; migration history absent or confirmed empty.
-- A matching database name is NOT proof of a matching Supabase project reference.
