begin;
lock table public.kamby_categories, public.kb_categories, public.kamby_products, public.kamby_category_audit, public.kb_products, public.kb_stores in access exclusive mode;
create schema kamby_legacy_archive;
revoke all on schema kamby_legacy_archive from public,anon,authenticated,service_role;
alter table public.kamby_categories set schema kamby_legacy_archive;
alter table public.kb_categories set schema kamby_legacy_archive;
-- Preserve existing foreign keys and historical product data. Update only explicit references in legacy routines.
do $migration$
declare f record; v_definition text; n integer:=0;
begin
 for f in
  select p.oid from pg_proc p join pg_namespace s on s.oid=p.pronamespace
  where (s.nspname='kamby_market_private' and p.proname in ('guard_product_category','category_definitions','save_category'))
     or (s.nspname='kb_private' and p.proname='save_product')
 loop
  v_definition:=pg_get_functiondef(f.oid);
  v_definition:=replace(replace(v_definition,'public.kamby_categories','kamby_legacy_archive.kamby_categories'),'public.kb_categories','kamby_legacy_archive.kb_categories');
  execute v_definition;
  n:=n+1;
 end loop;
 if n<>4 then raise exception 'Legacy routine inventory changed: %',n; end if;
 if to_regclass('public.kamby_categories') is not null or to_regclass('public.kb_categories') is not null then raise exception 'Legacy categories remain in public'; end if;
 if (select count(*) from public.kg_categories where is_active)<>21 then raise exception 'Current taxonomy changed'; end if;
 if (select count(*) from public.kamby_products)<>135 then raise exception 'Legacy product count changed'; end if;
 if (select count(*) from pg_constraint where contype='f' and confrelid in ('kamby_legacy_archive.kamby_categories'::regclass,'kamby_legacy_archive.kb_categories'::regclass))<>4 then raise exception 'Legacy foreign keys changed'; end if;
end $migration$;
notify pgrst,'reload schema';
commit;
