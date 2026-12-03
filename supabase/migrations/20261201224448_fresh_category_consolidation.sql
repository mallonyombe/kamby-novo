
begin;
lock table public.kg_categories, public.kg_store_categories, public.kg_products, public.kg_stores in share row exclusive mode;
do $$ begin
  if exists(select 1 from public.kg_products) or exists(select 1 from public.kg_stores) then
    raise exception 'Esta migração é exclusivamente para um projecto novo sem lojas ou produtos';
  end if;
  if (select count(*) from public.kg_categories) <> 260 or (select count(*) from public.kg_categories where is_active) <> 158 then
    raise exception 'A taxonomia mudou desde a auditoria';
  end if;
end $$;

-- Fresh project only; old production snapshot is preserved separately.
create table kg_private.category_consolidation_snapshot (
  created_at timestamptz not null default now(),
  categories jsonb not null,
  store_categories jsonb not null,
  mapping jsonb not null
);
alter table kg_private.category_consolidation_snapshot enable row level security;
revoke all on kg_private.category_consolidation_snapshot from public,anon,authenticated;

create temporary table kg_target_categories (name text not null, slug text primary key) on commit drop;
insert into kg_target_categories values
('Alimentação e bebidas','alimentacao-e-bebidas'),
('Electrónica e informática','electronica-e-informatica'),
('Moda e acessórios','moda-e-acessorios'),
('Calçado','calcado'),
('Beleza e cuidados pessoais','beleza-e-cuidados-pessoais'),
('Saúde e bem-estar','saude-e-bem-estar'),
('Casa e decoração','casa-e-decoracao'),
('Electrodomésticos','electrodomesticos'),
('Móveis','moveis'),
('Construção e ferramentas','construcao-e-ferramentas'),
('Agricultura e pecuária','agricultura-e-pecuaria'),
('Automóveis e motociclos','automoveis-e-motociclos'),
('Papelaria e escritório','papelaria-e-escritorio'),
('Livros e material educativo','livros-e-material-educativo'),
('Desporto e lazer','desporto-e-lazer'),
('Bebés e crianças','bebes-e-criancas'),
('Brinquedos e jogos','brinquedos-e-jogos'),
('Animais de estimação','animais-de-estimacao'),
('Indústria e equipamentos','industria-e-equipamentos'),
('Presentes e artesanato','presentes-e-artesanato'),
('Outros','outros');

create temporary table kg_category_map on commit drop as
select c.id as old_id, case
  when c.name in ('Acessórios para cabelo') then 'beleza-e-cuidados-pessoais'
  when c.name in ('Calçado feminino','Calçado masculino','Calçado infantil','Sandálias e chinelos','Sapatilhas','Sapatos') then 'calcado'
  when c.name in ('Brinquedos','Brinquedos educativos') then 'brinquedos-e-jogos'
  when c.name in ('Comida para bebé','Alimentação infantil') then 'bebes-e-criancas'
  when c.name in ('Mobília','Colchões','Mobiliário infantil') then 'moveis'
  when c.name in ('Electrodomésticos','Congeladores','Fogões e fornos','Frigoríficos','Máquinas de lavar e secar','Pequenos eletrodomésticos','Ventoinhas e climatização') then 'electrodomesticos'
  when c.name in ('Ferramentas','Cabos e extensões') then 'construcao-e-ferramentas'
  when c.name in ('Plantas e sementes') then 'agricultura-e-pecuaria'
  when c.name in ('Livros','Livros escolares','Livros infantis') then 'livros-e-material-educativo'
  when c.name in ('Material de artesanato','Material de costura','Material de desenho e pintura') then 'presentes-e-artesanato'
  when c.name in ('Geradores','Painéis solares','Inversores solares','Baterias solares') then 'industria-e-equipamentos'
  when c.catalogue_group='Agricultura e agropecuária' then 'agricultura-e-pecuaria'
  when c.catalogue_group='Alimentação e bebidas' then 'alimentacao-e-bebidas'
  when c.catalogue_group='Animais' then 'animais-de-estimacao'
  when c.catalogue_group='Automóvel e moto' then 'automoveis-e-motociclos'
  when c.catalogue_group='Bebés e crianças' then 'bebes-e-criancas'
  when c.catalogue_group='Casa e jardim' then 'casa-e-decoracao'
  when c.catalogue_group='Construção e bricolage' then 'construcao-e-ferramentas'
  when c.catalogue_group='Cuidados pessoais' then 'beleza-e-cuidados-pessoais'
  when c.catalogue_group='Desporto e lazer' then 'desporto-e-lazer'
  when c.catalogue_group='Energia e eletricidade' then 'construcao-e-ferramentas'
  when c.catalogue_group='Moda e calçado' then 'moda-e-acessorios'
  when c.catalogue_group='Papelaria e estudo' then 'papelaria-e-escritorio'
  when c.catalogue_group='Tecnologia' then 'electronica-e-informatica'
  else 'outros' end as target_slug
from public.kg_categories c;

insert into kg_private.category_consolidation_snapshot(categories,store_categories,mapping)
select (select jsonb_agg(to_jsonb(c)) from public.kg_categories c),
       (select coalesce(jsonb_agg(to_jsonb(s)),'[]'::jsonb) from public.kg_store_categories s),
       (select jsonb_agg(to_jsonb(m)) from kg_category_map m);

create temporary table kg_new_assignments on commit drop as
select distinct sc.store_id,m.target_slug
from public.kg_store_categories sc join kg_category_map m on m.old_id=sc.category_id;

-- Store categories must reflect seller selections rather than automatic assignment.
drop trigger kg_activate_existing_category on public.kg_categories;
drop trigger kg_new_category on public.kg_categories;
drop trigger kg_initial_categories on public.kg_stores;

insert into public.kg_categories(name,slug,is_active,variant_axis,catalogue_group)
select name,slug,true,null,name from kg_target_categories
on conflict (slug) do update set is_active=true;

update public.kg_categories c set is_active=false
where c.is_active and not exists(select 1 from kg_target_categories t where t.slug=c.slug);

delete from public.kg_store_categories sc using public.kg_categories c
where sc.category_id=c.id and not c.is_active;

insert into public.kg_store_categories(store_id,category_id)
select a.store_id,c.id from kg_new_assignments a
join public.kg_categories c on c.slug=a.target_slug
on conflict do nothing;

create function public.kg_set_store_categories(
  p_store_id uuid,p_expected_categories uuid[],p_categories uuid[]
) returns uuid[]
language plpgsql security definer set search_path='' as $$
declare v_current uuid[]; v_expected uuid[]; v_target uuid[]; v_category_id uuid;
begin
  if auth.uid() is null or not kg_private.can_manage_store(p_store_id,false) then
    raise exception 'Só os responsáveis da loja podem gerir as categorias' using errcode='42501';
  end if;
  if p_store_id is null or p_expected_categories is null or p_categories is null
    or cardinality(p_expected_categories)>200 or cardinality(p_categories)>200
    or exists(select 1 from unnest(p_expected_categories) x(id) where id is null)
    or exists(select 1 from unnest(p_categories) x(id) where id is null)
    or exists(select 1 from unnest(p_expected_categories) x(id) group by id having count(*)>1)
    or exists(select 1 from unnest(p_categories) x(id) group by id having count(*)>1) then
    raise exception 'Lista de categorias inválida' using errcode='22023';
  end if;
  perform 1 from public.kg_stores where id=p_store_id for update;
  if not found then raise exception 'Loja indisponível' using errcode='P0002'; end if;
  select coalesce(array_agg(category_id order by category_id),'{}'::uuid[]) into v_current
  from public.kg_store_categories where store_id=p_store_id;
  select coalesce(array_agg(id order by id),'{}'::uuid[]) into v_expected from unnest(p_expected_categories) x(id);
  select coalesce(array_agg(id order by id),'{}'::uuid[]) into v_target from unnest(p_categories) x(id);
  if v_current is distinct from v_expected then raise exception 'As categorias da loja foram alteradas' using errcode='40001'; end if;
  for v_category_id in select distinct x.id from unnest(v_current||v_target) x(id) order by x.id loop
    perform pg_advisory_xact_lock(hashtextextended('kamby.store_category:'||p_store_id::text||':'||v_category_id::text,0));
  end loop;
  if exists(select 1 from unnest(v_target) x(id) left join public.kg_categories c on c.id=x.id and c.is_active where c.id is null) then
    raise exception 'Uma categoria seleccionada já não está disponível' using errcode='22023';
  end if;
  if exists(select 1 from public.kg_products p where p.store_id=p_store_id and p.status<>'archived'
    and p.category_id=any(v_current) and not(p.category_id=any(v_target))) then
    raise exception 'Arquiva ou muda de categoria os produtos antes de a remover' using errcode='23503';
  end if;
  delete from public.kg_store_categories where store_id=p_store_id and not(category_id=any(v_target));
  insert into public.kg_store_categories(store_id,category_id) select p_store_id,id from unnest(v_target) x(id) on conflict do nothing;
  return v_target;
end;
$$;
revoke all on function public.kg_set_store_categories(uuid,uuid[],uuid[]) from public,anon,authenticated;
grant execute on function public.kg_set_store_categories(uuid,uuid[],uuid[]) to authenticated;

create or replace function kg_private.require_active_product_category() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.category_id is null or new.status='archived' then return new; end if;
  if tg_op='UPDATE' and old.category_id is not distinct from new.category_id and old.status<>'archived' then return new; end if;
  perform pg_advisory_xact_lock(hashtextextended('kamby.store_category:'||new.store_id::text||':'||new.category_id::text,0));
  perform 1 from public.kg_categories c where c.id=new.category_id and c.is_active for share;
  if not found then raise exception 'Selecciona uma categoria disponível' using errcode='22023'; end if;
  if not exists(select 1 from public.kg_store_categories sc where sc.store_id=new.store_id and sc.category_id=new.category_id) then
    raise exception 'Escolhe uma categoria atribuída à tua loja' using errcode='22023';
  end if;
  return new;
end; $$;

do $$ begin
  if (select count(*) from public.kg_categories where is_active)<>21 then raise exception 'Taxonomia final inválida'; end if;
  if exists(select 1 from public.kg_store_categories sc join public.kg_categories c on c.id=sc.category_id where not c.is_active) then raise exception 'Associação inactiva'; end if;
  if exists(select 1 from kg_new_assignments a join public.kg_categories c on c.slug=a.target_slug where not exists(select 1 from public.kg_store_categories sc where sc.store_id=a.store_id and sc.category_id=c.id)) then raise exception 'Associação não migrada'; end if;
end $$;
notify pgrst,'reload schema';
commit;
