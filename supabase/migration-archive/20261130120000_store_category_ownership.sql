drop trigger if exists kg_activate_existing_category on public.kg_categories;
drop trigger if exists kg_new_category on public.kg_categories;
drop trigger if exists kg_initial_categories on public.kg_stores;
drop function if exists kg_private.assign_new_category();
drop function if exists kg_private.assign_initial_categories();

revoke update on public.kg_categories from authenticated;
revoke update(is_active) on public.kg_categories from authenticated;

drop function if exists public.kg_set_category_active(uuid,boolean,boolean);

create or replace function kg_private.guard_category_configuration() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if tg_op='DELETE' then
    if old.catalogue_group is not null then
      raise exception 'Uma categoria do catálogo não pode ser eliminada' using errcode='23514';
    end if;
    if exists(select 1 from public.kg_store_categories sc where sc.category_id=old.id) then
      raise exception 'Retira primeiro esta categoria das lojas associadas' using errcode='23503';
    end if;
    return old;
  end if;
  if old.catalogue_group is not null and (
    new.name is distinct from old.name or new.slug is distinct from old.slug
    or new.variant_axis is distinct from old.variant_axis or new.catalogue_group is distinct from old.catalogue_group
  ) then
    raise exception 'A configuração desta categoria vem do catálogo' using errcode='23514';
  end if;
  return new;
end;
$$;
revoke all on function kg_private.guard_category_configuration() from public,anon,authenticated;

create function public.kg_set_store_categories(
  p_store_id uuid,
  p_expected_categories uuid[],
  p_categories uuid[]
) returns uuid[]
language plpgsql security definer set search_path='' as $$
declare
  v_current uuid[];
  v_expected uuid[];
  v_target uuid[];
  v_category_id uuid;
begin
  if auth.uid() is null or not kg_private.can_manage_store(p_store_id,false) then
    raise exception 'Só os responsáveis da loja podem gerir as categorias' using errcode='42501';
  end if;
  if p_store_id is null or p_expected_categories is null or p_categories is null
    or cardinality(p_expected_categories)>200 or cardinality(p_categories)>200
    or exists(select 1 from unnest(p_expected_categories) as x(id) where id is null)
    or exists(select 1 from unnest(p_categories) as x(id) where id is null)
    or exists(select 1 from unnest(p_expected_categories) as x(id) group by id having count(*)>1)
    or exists(select 1 from unnest(p_categories) as x(id) group by id having count(*)>1)
  then
    raise exception 'Lista de categorias inválida' using errcode='22023';
  end if;

  perform 1 from public.kg_stores where id=p_store_id for update;
  if not found then
    raise exception 'Loja indisponível' using errcode='P0002';
  end if;

  select coalesce(array_agg(category_id order by category_id),'{}'::uuid[])
  into v_current
  from public.kg_store_categories
  where store_id=p_store_id;
  select coalesce(array_agg(id order by id),'{}'::uuid[])
  into v_expected
  from unnest(p_expected_categories) as x(id);
  select coalesce(array_agg(id order by id),'{}'::uuid[])
  into v_target
  from unnest(p_categories) as x(id);

  if v_current is distinct from v_expected then
    raise exception 'As categorias da loja foram alteradas' using errcode='40001';
  end if;
  if exists(
    select 1 from unnest(v_target) as requested(id)
    left join public.kg_categories c on c.id=requested.id
    where c.id is null
  ) then
    raise exception 'Uma categoria seleccionada já não existe' using errcode='22023';
  end if;

  for v_category_id in
    select distinct requested.id
    from unnest(v_current||v_target) as requested(id)
    order by requested.id
  loop
    perform pg_advisory_xact_lock(hashtextextended(
      'kamby.store_category:'||p_store_id::text||':'||v_category_id::text,0
    ));
  end loop;

  if exists(
    select 1
    from unnest(v_current) as existing(id)
    where not (existing.id=any(v_target))
      and exists(
        select 1 from public.kg_products p
        where p.store_id=p_store_id and p.category_id=existing.id and p.status<>'archived'
      )
  ) then
    raise exception 'Arquiva ou muda de categoria os produtos antes de a remover' using errcode='23503';
  end if;

  delete from public.kg_store_categories
  where store_id=p_store_id and not (category_id=any(v_target));
  insert into public.kg_store_categories(store_id,category_id)
  select p_store_id,id from unnest(v_target) as requested(id)
  on conflict do nothing;
  return v_target;
end;
$$;
revoke all on function public.kg_set_store_categories(uuid,uuid[],uuid[]) from public,anon;
grant execute on function public.kg_set_store_categories(uuid,uuid[],uuid[]) to authenticated;

create or replace function kg_private.require_store_category() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.category_id is null or new.status='archived' then return new; end if;
  if tg_op='UPDATE' and old.category_id is not distinct from new.category_id and old.status<>'archived' then
    return new;
  end if;
  perform pg_advisory_xact_lock(hashtextextended(
    'kamby.store_category:'||new.store_id::text||':'||new.category_id::text,0
  ));
  if not exists(
    select 1 from public.kg_store_categories sc
    where sc.store_id=new.store_id and sc.category_id=new.category_id
  ) then
    raise exception 'Escolhe uma categoria atribuída à tua loja' using errcode='22023';
  end if;
  return new;
end;
$$;
revoke all on function kg_private.require_store_category() from public,anon,authenticated;
drop trigger if exists kg_active_product_category on public.kg_products;
create trigger kg_store_category_required
  before insert or update of category_id,status on public.kg_products
  for each row execute function kg_private.require_store_category();

create or replace function kg_private.admin_category_rows(p_query text,p_state text,p_offset integer)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
  if not kg_private.has_operation('categories.read') then
    raise exception 'Sem autorização' using errcode='42501';
  end if;
  if p_state is not null and p_state<>'' or p_offset is null
    or p_offset not between 0 and 100000 or length(p_query)>160
  then
    raise exception 'Consulta inválida' using errcode='22023';
  end if;
  with matching as (
    select c.id,c.name,c.catalogue_group,c.variant_axis
    from public.kg_categories c
    where strpos(kg_private.search_text(concat_ws(' ',c.name,c.catalogue_group,c.slug)),
      kg_private.search_text(btrim(coalesce(p_query,''))))>0
  ), page as (
    select m.*,
      (select count(*) from public.kg_products p where p.category_id=m.id and p.status<>'archived') as products,
      (select count(*) from public.kg_store_categories sc where sc.category_id=m.id) as stores
    from matching m
    order by m.catalogue_group nulls first,m.name,m.id
    limit 30 offset p_offset
  )
  select jsonb_build_object(
    'total',(select count(*) from matching),
    'rows',coalesce((select jsonb_agg(to_jsonb(page) order by catalogue_group nulls first,name,id) from page),'[]'::jsonb)
  ) into result;
  return result;
end;
$$;
revoke all on function kg_private.admin_category_rows(text,text,integer) from public,anon;
grant execute on function kg_private.admin_category_rows(text,text,integer) to authenticated;

create or replace function kg_private.stores_in_directory(p_query text,p_state text,p_offset integer)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare q text; result jsonb;
begin
  if not kg_private.has_operation('stores.read') then
    raise exception 'Sem autorização' using errcode='42501';
  end if;
  if p_offset is null or p_offset not between 0 and 100000 or length(p_query)>160 then
    raise exception 'Consulta inválida' using errcode='22023';
  end if;
  q='%'||replace(replace(replace(coalesce(btrim(p_query),''),'\','\\'),'%','\%'),'_','\_')||'%';
  with matches as materialized (
    select s.id,s.name,s.status,s.location,s.created_at,s.updated_at,s.deleted_at,s.logo_path,s.is_test
    from public.kg_stores s
    where (case when p_state='trash' then s.deleted_at is not null
      else s.deleted_at is null and (p_state='' or s.status=p_state) end)
      and (s.name ilike q or s.id::text=btrim(p_query))
  ), page as (
    select m.*,
      (select count(*) from public.kg_products p where p.store_id=m.id and p.status<>'archived') product_count,
      (select p.display_name from kg_private.store_merchants v
        join public.kg_profiles p on p.id=v.user_id
        where v.store_id=m.id and v.active order by v.created_at,v.user_id limit 1) merchant_name
    from matches m order by m.created_at desc,m.id limit 30 offset p_offset
  )
  select jsonb_build_object(
    'rows',coalesce((select jsonb_agg(to_jsonb(p) order by p.created_at desc,p.id) from page p),'[]'::jsonb),
    'total',(select count(*) from matches),'as_of',statement_timestamp()
  ) into result;
  return result;
end;
$$;
revoke all on function kg_private.stores_in_directory(text,text,integer) from public,anon;
grant execute on function kg_private.stores_in_directory(text,text,integer) to authenticated;

create or replace function public.kg_admin_read(
  p_area text,p_query text default '',p_state text default '',p_offset integer default 0,
  p_store_id uuid default null,p_days integer default 7
) returns jsonb language sql security invoker set search_path='' as $$
  select case
    when p_area='users' then kg_private.admin_seller_rows(kg_private.admin_read(p_area,p_query,p_state,p_offset,p_store_id,p_days))
    when p_area='stores' then kg_private.stores_in_directory(p_query,p_state,p_offset)
    when p_area='store' then jsonb_set(kg_private.admin_read(p_area,p_query,p_state,p_offset,p_store_id,p_days),'{members}',kg_private.store_members_for_card(p_store_id))
    when p_area='categories' then kg_private.admin_category_rows(p_query,p_state,p_offset)
    else kg_private.admin_read(p_area,p_query,p_state,p_offset,p_store_id,p_days)
  end;
$$;

create or replace function public.kg_admin_detail(p_kind text,p_id uuid,p_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb; show_private_profile boolean;
begin
  if p_kind not in ('users','categories') or not kg_private.has_operation(p_kind||'.read') then
    raise exception 'Sem autorização' using errcode='42501';
  end if;
  if p_offset is null or p_offset<0 or p_offset>100000 then
    raise exception 'Página inválida' using errcode='22023';
  end if;
  if p_kind='users' then
    show_private_profile:=kg_private.is_admin();
    select jsonb_build_object(
      'record',jsonb_build_object(
        'id',p.id,'display_name',p.display_name,'location',p.location,'created_at',p.created_at,
        'email',u.email,'phone',u.phone,'last_sign_in_at',u.last_sign_in_at,
        'has_photo',case when show_private_profile then exists(
          select 1 from storage.objects where bucket_id='kg-profile-photos' and name=p.id::text||'/avatar'
        ) else false end
      ),
      'seller_active',exists(select 1 from kg_private.seller_activations where user_id=p.id),
      'rows',case when kg_private.has_operation('stores.read') then
        (select coalesce(jsonb_agg(x),'[]') from (
          select s.id,s.name,s.status,s.logo_path,s.is_test,m.active
          from public.kg_stores s
          join kg_private.store_merchants m on m.store_id=s.id
          where m.user_id=p.id
          order by s.created_at desc,s.id limit 30 offset p_offset
        ) x)
        else '[]'::jsonb end,
      'total',case when kg_private.has_operation('stores.read')
        then (select count(*) from kg_private.store_merchants where user_id=p.id) else 0 end
    ) into result
    from public.kg_profiles p
    left join auth.users u on show_private_profile and u.id=p.id
    where p.id=p_id;
  else
    select jsonb_build_object(
      'record',to_jsonb(c)||jsonb_build_object(
        'store_count',(select count(*) from public.kg_store_categories sc where sc.category_id=c.id)
      ),
      'rows',case when kg_private.has_operation('products.read') then
        (select coalesce(jsonb_agg(x),'[]') from (
          select p.id,p.title,p.price_minor,p.status,p.moderation_status,p.image_url,s.name store_name
          from public.kg_products p
          join public.kg_stores s on s.id=p.store_id
          where p.category_id=c.id
          order by p.created_at desc,p.id limit 30 offset p_offset
        ) x)
        else '[]'::jsonb end,
      'total',case when kg_private.has_operation('products.read')
        then (select count(*) from public.kg_products where category_id=c.id) else 0 end
    ) into result
    from public.kg_categories c where c.id=p_id;
  end if;
  if result is null then
    raise exception 'Registo indisponível' using errcode='P0002';
  end if;
  return result;
end;
$$;
revoke all on function public.kg_admin_detail(text,uuid,integer) from public,anon;
grant execute on function public.kg_admin_detail(text,uuid,integer) to authenticated;

notify pgrst,'reload schema';
