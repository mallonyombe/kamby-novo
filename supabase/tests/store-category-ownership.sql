begin;
select set_config('request.jwt.claim.aal','aal2',true);
insert into auth.users(id,email) values
 ('96000000-0000-4000-8000-000000000081','category-owner-admin@example.invalid'),
 ('96000000-0000-4000-8000-000000000082','category-owner-a@example.invalid'),
 ('96000000-0000-4000-8000-000000000083','category-owner-b@example.invalid');
insert into public.kg_profiles(id,display_name) values
 ('96000000-0000-4000-8000-000000000081','Gestor de ensaio'),
 ('96000000-0000-4000-8000-000000000082','Lojista A'),
 ('96000000-0000-4000-8000-000000000083','Lojista B');
insert into kg_private.admins(user_id) values('96000000-0000-4000-8000-000000000081');
insert into public.kg_stores(id,owner_id,name,slug,whatsapp_e164,location,status) values
 ('96000000-0000-4000-8000-000000000085','96000000-0000-4000-8000-000000000081','Category Shop A','category-shop-a-qa','+258841234567','Chongoene','draft'),
 ('96000000-0000-4000-8000-000000000086','96000000-0000-4000-8000-000000000081','Category Shop B','category-shop-b-qa','+258851234567','Chongoene','draft');
insert into kg_private.store_merchants(store_id,user_id,active) values
 ('96000000-0000-4000-8000-000000000085','96000000-0000-4000-8000-000000000081',true),
 ('96000000-0000-4000-8000-000000000085','96000000-0000-4000-8000-000000000082',true),
 ('96000000-0000-4000-8000-000000000086','96000000-0000-4000-8000-000000000081',true),
 ('96000000-0000-4000-8000-000000000086','96000000-0000-4000-8000-000000000083',true);
update public.kg_stores set status='approved',is_open=true
where id in ('96000000-0000-4000-8000-000000000085','96000000-0000-4000-8000-000000000086');
select set_config('test.category_store_a','96000000-0000-4000-8000-000000000085',true);
select set_config('test.category_store_b','96000000-0000-4000-8000-000000000086',true);
select set_config('test.category_water',(select id::text from public.kg_categories where slug='alimentacao-e-bebidas'),true);
select set_config('test.category_home',(select id::text from public.kg_categories where slug='casa-e-decoracao'),true);
select set_config('test.category_unassigned',(select id::text from public.kg_categories where slug='moda-e-acessorios'),true);

set local role authenticated;
select set_config('request.jwt.claim.sub','96000000-0000-4000-8000-000000000082',true);
do $$
declare selected uuid[];
begin
  if exists(select 1 from public.kg_store_categories where store_id=current_setting('test.category_store_a')::uuid) then
    raise exception 'A new store received categories without its owner choosing them';
  end if;
  selected:=public.kg_set_store_categories(
    current_setting('test.category_store_a')::uuid,
    '{}'::uuid[],
    array[current_setting('test.category_water')::uuid,current_setting('test.category_home')::uuid]
  );
  if cardinality(selected)<>2 or not (current_setting('test.category_water')::uuid=any(selected))
     or not (current_setting('test.category_home')::uuid=any(selected)) then
    raise exception 'Store category selection was not returned';
  end if;
  begin
    perform public.kg_set_store_categories(
      current_setting('test.category_store_a')::uuid,'{}'::uuid[],
      array[current_setting('test.category_water')::uuid]
    );
    raise exception 'Stale store categories were accepted';
  exception when serialization_failure then null;
  end;
  begin
    perform public.kg_set_store_categories(
      current_setting('test.category_store_b')::uuid,'{}'::uuid[],
      array[current_setting('test.category_water')::uuid]
    );
    raise exception 'A merchant edited another store category list';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.kg_store_categories(store_id,category_id)
    values(current_setting('test.category_store_a')::uuid,current_setting('test.category_unassigned')::uuid);
    raise exception 'A merchant directly changed store categories';
  exception when insufficient_privilege then null;
  end;
end;
$$;

reset role;
select set_config('request.jwt.claim.sub','',true);
insert into public.kg_products(id,store_id,category_id,title,price_minor,status)
values(
 '96000000-0000-4000-8000-000000000084',
 current_setting('test.category_store_a')::uuid,
 current_setting('test.category_water')::uuid,
 'Água de ensaio',500,'published'
);
do $$
begin
  begin
    insert into public.kg_products(store_id,category_id,title,price_minor,status)
    values(
      current_setting('test.category_store_b')::uuid,
      current_setting('test.category_water')::uuid,
      'Categoria não atribuída',500,'published'
    );
    raise exception 'Product creation ignored the store category assignment';
  exception when invalid_parameter_value then null;
  end;
end;
$$;

set local role authenticated;
select set_config('request.jwt.claim.sub','96000000-0000-4000-8000-000000000082',true);
do $$
begin
  begin
    perform public.kg_set_store_categories(
      current_setting('test.category_store_a')::uuid,
      array[current_setting('test.category_water')::uuid,current_setting('test.category_home')::uuid],
      array[current_setting('test.category_home')::uuid]
    );
    raise exception 'A category with an active product was removed';
  exception when foreign_key_violation then null;
  end;
end;
$$;
reset role;
select set_config('request.jwt.claim.sub','',true);
update public.kg_products set status='archived' where id='96000000-0000-4000-8000-000000000084';
set local role authenticated;
select set_config('request.jwt.claim.sub','96000000-0000-4000-8000-000000000082',true);
select public.kg_set_store_categories(
 current_setting('test.category_store_a')::uuid,
 array[current_setting('test.category_water')::uuid,current_setting('test.category_home')::uuid],
 array[current_setting('test.category_home')::uuid]
);
rollback;
