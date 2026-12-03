begin;
select set_config('request.jwt.claim.aal','aal2',true);
insert into auth.users(id,email) values
 ('20000000-0000-0000-0000-000000000001','analytics-admin@example.invalid'),
 ('20000000-0000-0000-0000-000000000002','analytics-merchant@example.invalid');
insert into public.kg_profiles(id,display_name) values
 ('20000000-0000-0000-0000-000000000001','Gestor de ensaio'),
 ('20000000-0000-0000-0000-000000000002','Lojista de ensaio');
insert into kg_private.admins(user_id) values('20000000-0000-0000-0000-000000000001');
insert into public.kg_stores(id,owner_id,name,slug,whatsapp_e164,status)
values('20000000-0000-0000-0000-000000000003','20000000-0000-0000-0000-000000000001','Analytics','analytics-qa','+258841234567','draft');
insert into kg_private.store_merchants(store_id,user_id,active)
values('20000000-0000-0000-0000-000000000003','20000000-0000-0000-0000-000000000001',true),
 ('20000000-0000-0000-0000-000000000003','20000000-0000-0000-0000-000000000002',true);
update public.kg_stores set status='approved',is_open=true where id='20000000-0000-0000-0000-000000000003';
select set_config('test.analytics_store','20000000-0000-0000-0000-000000000003',true);
set local role authenticated;
select set_config('request.jwt.claim.sub','20000000-0000-0000-0000-000000000001',true);
reset role;
insert into public.kg_store_categories(store_id,category_id)
select current_setting('test.analytics_store')::uuid,id from public.kg_categories where slug='alimentacao-e-bebidas';
set local role authenticated;
with p as (
 insert into public.kg_products(store_id,title,price_minor,status)
 values(current_setting('test.analytics_store')::uuid,'Analytics product',12000,'published')
 returning id
)
select set_config('test.analytics_product',id::text,true) from p;
with p as (
 insert into public.kg_products(store_id,title,price_minor,status)
 values(current_setting('test.analytics_store')::uuid,'Analytics draft',12000,'draft')
 returning id
)
select set_config('test.analytics_draft',id::text,true) from p;

set local role anon;
select set_config('request.jwt.claim.sub','',true);
insert into public.kg_store_events(id,store_id,kind)
 values(gen_random_uuid(),current_setting('test.analytics_store')::uuid,'store_view');
insert into public.kg_store_events(id,store_id,kind,product_id) values
 (gen_random_uuid(),current_setting('test.analytics_store')::uuid,'product_view',current_setting('test.analytics_product')::uuid),
 (gen_random_uuid(),current_setting('test.analytics_store')::uuid,'whatsapp_click',current_setting('test.analytics_product')::uuid),
 (gen_random_uuid(),current_setting('test.analytics_store')::uuid,'whatsapp_intent',current_setting('test.analytics_product')::uuid);
do $$begin
 begin
  insert into public.kg_store_events(id,store_id,kind,product_id)
  values(gen_random_uuid(),current_setting('test.analytics_store')::uuid,'product_view',current_setting('test.analytics_draft')::uuid);
  raise exception 'FAIL: draft product analytics accepted';
 exception when insufficient_privilege then null;
 end;
 begin
  insert into public.kg_store_events(id,store_id,kind)
  values(gen_random_uuid(),current_setting('test.analytics_store')::uuid,'product_view');
  raise exception 'FAIL: product view without product accepted';
 exception when check_violation or insufficient_privilege then null;
 end;
end$$;

set local role authenticated;
select set_config('request.jwt.claim.sub','20000000-0000-0000-0000-000000000002',true);
do $$declare
 v_store uuid:=current_setting('test.analytics_store')::uuid;
 v_product uuid:=current_setting('test.analytics_product')::uuid;
 v_result jsonb;
 v_product_row jsonb;
begin
 v_result:=public.kg_merchant_activity_period(v_store,7);
 if jsonb_array_length(v_result->'days')<>7 then raise exception 'FAIL: store period shape';end if;
 if ( select sum((item->>'views')::int) from jsonb_array_elements(v_result->'days') as days(item))<>1 then
  raise exception 'FAIL: store views count';
 end if;
 if ( select sum((item->>'contacts')::int) from jsonb_array_elements(v_result->'days') as days(item))<>1 then
  raise exception 'FAIL: store clicks exclude intents';
 end if;
 select item into v_product_row
 from jsonb_array_elements(v_result->'products') as products(item)
 where item->>'id'=v_product::text;
 if v_product_row is null or (v_product_row->>'views')::int<>1 or (v_product_row->>'contacts')::int<>1 then
  raise exception 'FAIL: product totals';
 end if;
 v_result:=public.kg_merchant_product_activity(v_store,v_product,7);
 if jsonb_array_length(v_result->'days')<>7 then raise exception 'FAIL: product period shape';end if;
 if (select sum((item->>'views')::int) from jsonb_array_elements(v_result->'days') as days(item))<>1 then
  raise exception 'FAIL: product view detail';
 end if;
 if (select sum((item->>'contacts')::int) from jsonb_array_elements(v_result->'days') as days(item))<>1 then
  raise exception 'FAIL: product click detail';
 end if;
 begin
  perform public.kg_merchant_product_activity(v_store,current_setting('test.analytics_draft')::uuid,7);
  raise exception 'FAIL: unpublished product detail exposed';
 exception when sqlstate '22023' then null;
 end;
 begin
  perform public.kg_merchant_activity_period(v_store,14);
  raise exception 'FAIL: unsupported period accepted';
 exception when sqlstate '22023' then null;
 end;
end$$;
rollback;
