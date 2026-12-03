alter table public.kg_store_events
  add column product_id uuid references public.kg_products(id) on delete cascade;

alter table public.kg_store_events
  drop constraint kg_store_events_kind_check,
  add constraint kg_store_events_kind_check
    check (kind in ('store_view', 'whatsapp_intent', 'whatsapp_click', 'product_view')),
  add constraint kg_store_events_product_check
    check (
      (kind = 'store_view' and product_id is null)
      or (kind = 'product_view' and product_id is not null)
      or kind in ('whatsapp_intent', 'whatsapp_click')
    );

grant insert (id, store_id, kind, product_id)
  on public.kg_store_events to anon, authenticated;

drop policy kg_events_record on public.kg_store_events;
create policy kg_events_record on public.kg_store_events
  for insert to anon, authenticated
  with check (
    exists (
      select 1
      from public.kg_stores s
      where s.id = kg_store_events.store_id
        and s.status = 'approved'
    )
    and (
      (kind = 'store_view' and product_id is null)
      or (
        kind in ('whatsapp_intent', 'whatsapp_click')
        and (
          product_id is null
          or exists (
            select 1
            from public.kg_products p
            where p.id = kg_store_events.product_id
              and p.store_id = kg_store_events.store_id
              and p.status = 'published'
              and p.moderation_status = 'allowed'
          )
        )
      )
      or (
        kind = 'product_view'
        and exists (
          select 1
          from public.kg_products p
          where p.id = kg_store_events.product_id
            and p.store_id = kg_store_events.store_id
            and p.status = 'published'
            and p.moderation_status = 'allowed'
        )
      )
    )
  );

create index kg_store_events_product_time_idx
  on public.kg_store_events(store_id, product_id, created_at desc)
  include (kind);

create or replace function public.kg_merchant_activity_period(p_store_id uuid, p_days integer)
returns jsonb
language plpgsql stable security invoker
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Africa/Maputo')::date;
  v_first date;
begin
  if auth.uid() is null or not (
    kg_private.is_admin() or kg_private.can_manage_store(p_store_id, false)
  ) then
    raise exception 'Acesso à loja obrigatório' using errcode = '42501';
  end if;

  if p_days is null or p_days not in (7, 30, 90) then
    raise exception 'Período inválido' using errcode = '22023';
  end if;
  v_first := v_today - (p_days - 1);

  return (
    with daily_events as (
      select (created_at at time zone 'Africa/Maputo')::date as day,
        count(*) filter (where kind = 'store_view') as views,
        count(*) filter (where kind = 'whatsapp_click') as contacts
      from public.kg_store_events
      where store_id = p_store_id
        and created_at >= v_first::timestamp at time zone 'Africa/Maputo'
        and created_at < (v_today + 1)::timestamp at time zone 'Africa/Maputo'
        and kind in ('store_view', 'whatsapp_click')
      group by 1
    ), days as (
      select v_first + dates.day_offset as day,
        coalesce(events.views, 0) as views,
        coalesce(events.contacts, 0) as contacts
      from generate_series(0, p_days - 1) as dates(day_offset)
      left join daily_events as events on events.day = v_first + dates.day_offset
    ), product_totals as (
      select p.id, p.title,
        count(e.id) filter (where e.kind = 'product_view') as views,
        count(e.id) filter (where e.kind = 'whatsapp_click') as contacts
      from public.kg_products p
      left join public.kg_store_events e
        on e.store_id = p_store_id
        and e.product_id = p.id
        and e.created_at >= v_first::timestamp at time zone 'Africa/Maputo'
        and e.created_at < (v_today + 1)::timestamp at time zone 'Africa/Maputo'
        and e.kind in ('product_view', 'whatsapp_click')
      where p.store_id = p_store_id
        and p.status = 'published'
        and p.moderation_status = 'allowed'
      group by p.id, p.title
    )
    select jsonb_build_object(
      'days',
      (select jsonb_agg(
        jsonb_build_object('day', day, 'views', views, 'contacts', contacts)
        order by day
      ) from days),
      'products',
      (select coalesce(
        jsonb_agg(
          jsonb_build_object(
            'id', id, 'title', title, 'views', views, 'contacts', contacts
          ) order by views desc, contacts desc, title
        ),
        '[]'::jsonb
      ) from product_totals)
    )
  );
end;
$$;

create function public.kg_merchant_product_activity(
  p_store_id uuid,
  p_product_id uuid,
  p_days integer
)
returns jsonb
language plpgsql stable security invoker
set search_path = ''
as $$
declare
  v_today date := (now() at time zone 'Africa/Maputo')::date;
  v_first date;
begin
  if auth.uid() is null or not (
    kg_private.is_admin() or kg_private.can_manage_store(p_store_id, false)
  ) then
    raise exception 'Acesso à loja obrigatório' using errcode = '42501';
  end if;

  if p_days is null or p_days not in (7, 30, 90) then
    raise exception 'Período inválido' using errcode = '22023';
  end if;

  if not exists (
    select 1
    from public.kg_products p
    where p.id = p_product_id
      and p.store_id = p_store_id
      and p.status = 'published'
      and p.moderation_status = 'allowed'
  ) then
    raise exception 'Produto indisponível' using errcode = '22023';
  end if;

  v_first := v_today - (p_days - 1);
  return (
    with days as (
      select v_first + dates.day_offset as day,
        count(e.id) filter (where e.kind = 'product_view') as views,
        count(e.id) filter (where e.kind = 'whatsapp_click') as contacts
      from generate_series(0, p_days - 1) as dates(day_offset)
      left join public.kg_store_events e
        on e.store_id = p_store_id
        and e.product_id = p_product_id
        and e.created_at >= (v_first + dates.day_offset)::timestamp at time zone 'Africa/Maputo'
        and e.created_at < (v_first + dates.day_offset + 1)::timestamp at time zone 'Africa/Maputo'
        and e.kind in ('product_view', 'whatsapp_click')
      group by dates.day_offset
    )
    select jsonb_build_object(
      'days',
      jsonb_agg(
        jsonb_build_object('day', day, 'views', views, 'contacts', contacts)
        order by day
      )
    )
    from days
  );
end;
$$;

revoke all on function public.kg_merchant_product_activity(uuid, uuid, integer)
  from public, anon;
grant execute on function public.kg_merchant_product_activity(uuid, uuid, integer)
  to authenticated;

notify pgrst, 'reload schema';
