lock table public.kg_products in share row exclusive mode;
lock table public.kg_store_categories in share row exclusive mode;
lock table public.kg_categories in access exclusive mode;

alter table public.kg_categories
  add column if not exists is_preconfigured boolean not null default false;

alter table public.kg_categories
  drop constraint if exists kg_categories_always_available,
  drop constraint if exists kg_categories_preconfigured_only,
  drop constraint if exists kg_categories_official_taxonomy,
  drop constraint if exists kg_categories_no_variant_classification;

drop trigger if exists kg_configured_category on public.kg_categories;

create temporary table kg_primary_categories (
  name text not null,
  slug text primary key
) on commit drop;

insert into kg_primary_categories(name,slug) values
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

create temporary table kg_category_rollup (
  source_category_id uuid primary key,
  target_slug text not null,
  mapping_rule text not null,
  source_category jsonb not null
) on commit drop;

insert into kg_category_rollup(source_category_id,target_slug,mapping_rule,source_category)
select c.id,
  case
    when c.slug in ('casa','moda','eletronicos','alimentos') then
      case c.slug
        when 'casa' then 'casa-e-decoracao'
        when 'moda' then 'moda-e-acessorios'
        when 'eletronicos' then 'electronica-e-informatica'
        else 'alimentacao-e-bebidas'
      end
    when c.slug in (
      'moda-e-calcado','casa-e-jardim','tecnologia','cuidados-pessoais',
      'papelaria-e-estudo','automovel-e-moto','animais',
      'construcao-e-bricolage','agricultura-e-agropecuaria','energia-e-eletricidade'
    ) then
      case c.slug
        when 'moda-e-calcado' then 'moda-e-acessorios'
        when 'casa-e-jardim' then 'casa-e-decoracao'
        when 'tecnologia' then 'electronica-e-informatica'
        when 'cuidados-pessoais' then 'beleza-e-cuidados-pessoais'
        when 'papelaria-e-estudo' then 'papelaria-e-escritorio'
        when 'automovel-e-moto' then 'automoveis-e-motociclos'
        when 'animais' then 'animais-de-estimacao'
        when 'construcao-e-bricolage' then 'construcao-e-ferramentas'
        when 'agricultura-e-agropecuaria' then 'agricultura-e-pecuaria'
        else 'industria-e-equipamentos'
      end
    when c.slug in (
      'calcado-feminino','calcado-masculino','calcado-infantil',
      'sandalias-e-chinelos','sapatilhas','sapatos'
    ) then 'calcado'
    when c.slug in (
      'congeladores','electrodomesticos','fogoes-e-fornos','frigorificos',
      'maquinas-de-lavar-e-secar','pequenos-eletrodomesticos','ventoinhas-e-climatizacao'
    ) then 'electrodomesticos'
    when c.slug in ('colchoes','mobilia','mobiliario-infantil') then 'moveis'
    when c.slug in ('livros','livros-escolares','livros-infantis') then 'livros-e-material-educativo'
    when c.slug in ('brinquedos','brinquedos-educativos') then 'brinquedos-e-jogos'
    when c.slug in ('higiene-intima','pensos-e-protecao-menstrual') then 'saude-e-bem-estar'
    when c.slug in (
      'comida-para-bebe','alimentacao-infantil','banho-e-higiene-infantil',
      'biberons-e-amamentacao','cadeiras-de-alimentacao','carrinhos-e-cadeiras-de-bebe',
      'chupetas-e-mordedores','fraldas','higiene-do-bebe','porta-bebes-e-mochilas',
      'protecao-e-seguranca-infantil','roupa-de-cama-infantil','roupa-para-bebe','roupa-infantil'
    ) then 'bebes-e-criancas'
    when c.slug in ('plantas-e-sementes','sementes-agricolas') then 'agricultura-e-pecuaria'
    when c.slug in (
      'material-de-artesanato','material-de-costura','material-de-desenho-e-pintura'
    ) then 'presentes-e-artesanato'
    when c.slug='acessorios-para-cabelo' then 'beleza-e-cuidados-pessoais'
    when c.slug in (
      'cabos-e-extensoes','cabos-eletricos','cabos-e-conectores-eletricos','ferramentas'
    ) then 'construcao-e-ferramentas'
    when c.slug in ('lampadas-solares','lanternas-e-lampioes') then 'casa-e-decoracao'
    when c.slug in (
      'baterias-solares','estabilizadores-e-protetores','geradores',
      'inversores-solares','paineis-solares'
    ) then 'industria-e-equipamentos'
    when c.catalogue_group='Alimentação e bebidas' then 'alimentacao-e-bebidas'
    when c.catalogue_group='Tecnologia' then 'electronica-e-informatica'
    when c.catalogue_group='Moda e calçado' then 'moda-e-acessorios'
    when c.catalogue_group='Cuidados pessoais' then 'beleza-e-cuidados-pessoais'
    when c.catalogue_group='Desporto e lazer' then 'desporto-e-lazer'
    when c.catalogue_group='Papelaria e estudo' then 'papelaria-e-escritorio'
    when c.catalogue_group='Automóvel e moto' then 'automoveis-e-motociclos'
    when c.catalogue_group='Animais' then 'animais-de-estimacao'
    when c.catalogue_group='Construção e bricolage' then 'construcao-e-ferramentas'
    when c.catalogue_group='Agricultura e agropecuária' then 'agricultura-e-pecuaria'
    when c.catalogue_group='Energia e eletricidade' then 'industria-e-equipamentos'
    when c.catalogue_group='Bebés e crianças' then 'bebes-e-criancas'
    when c.catalogue_group='Casa e jardim' then 'casa-e-decoracao'
    else 'outros'
  end,
  case
    when c.slug in ('casa','moda','eletronicos','alimentos') then 'legacy vertical: '||c.slug
    when c.slug in (
      'moda-e-calcado','casa-e-jardim','tecnologia','cuidados-pessoais',
      'papelaria-e-estudo','automovel-e-moto','animais',
      'construcao-e-bricolage','agricultura-e-agropecuaria','energia-e-eletricidade'
    ) then 'previous broad category: '||c.slug
    when c.slug in (
      'calcado-feminino','calcado-masculino','calcado-infantil',
      'sandalias-e-chinelos','sapatilhas','sapatos',
      'congeladores','electrodomesticos','fogoes-e-fornos','frigorificos',
      'maquinas-de-lavar-e-secar','pequenos-eletrodomesticos','ventoinhas-e-climatizacao',
      'colchoes','mobilia','mobiliario-infantil',
      'livros','livros-escolares','livros-infantis',
      'brinquedos','brinquedos-educativos',
      'higiene-intima','pensos-e-protecao-menstrual',
      'comida-para-bebe','alimentacao-infantil','banho-e-higiene-infantil',
      'biberons-e-amamentacao','cadeiras-de-alimentacao','carrinhos-e-cadeiras-de-bebe',
      'chupetas-e-mordedores','fraldas','higiene-do-bebe','porta-bebes-e-mochilas',
      'protecao-e-seguranca-infantil','roupa-de-cama-infantil','roupa-para-bebe','roupa-infantil',
      'plantas-e-sementes','sementes-agricolas',
      'material-de-artesanato','material-de-costura','material-de-desenho-e-pintura',
      'acessorios-para-cabelo',
      'cabos-e-extensoes','cabos-eletricos','cabos-e-conectores-eletricos','ferramentas',
      'lampadas-solares','lanternas-e-lampioes',
      'baterias-solares','estabilizadores-e-protetores','geradores',
      'inversores-solares','paineis-solares'
    ) then 'explicit category mapping: '||c.slug
    when c.catalogue_group is not null then 'legacy group: '||c.catalogue_group
    else 'unmapped legacy category -> Outros: '||c.slug
  end,
  to_jsonb(c)
from public.kg_categories c
where not c.is_preconfigured
   or not exists(select 1 from pg_temp.kg_primary_categories official where official.slug=c.slug);

do $$
begin
  if exists (
    select 1
    from public.kg_products p
    left join public.kg_categories c on c.id=p.category_id
    where p.category_id is null or c.id is null
  ) then
    raise exception 'Há produtos sem categoria válida; a migração foi cancelada';
  end if;

  if exists (
    select 1
    from pg_constraint fk
    where fk.contype='f'
      and fk.confrelid='public.kg_categories'::regclass
      and fk.conrelid not in (
        'public.kg_products'::regclass::oid,
        'public.kg_store_categories'::regclass::oid
      )
  ) then
    raise exception 'Existe uma dependência de categoria não mapeada; a migração foi cancelada';
  end if;

  if exists (
    select 1
    from pg_temp.kg_category_rollup m
    left join pg_temp.kg_primary_categories official on official.slug=m.target_slug
    where official.slug is null
  ) then
    raise exception 'Uma categoria antiga não tem destino na taxonomia oficial';
  end if;
end;
$$;

insert into public.kg_categories(name,slug,is_active,catalogue_group,variant_axis,is_preconfigured)
select name,slug,true,null,null,true from pg_temp.kg_primary_categories
on conflict (slug) do update
set name=excluded.name,
    is_active=true,
    catalogue_group=null,
    variant_axis=null,
    is_preconfigured=true;

create table if not exists kg_private.category_taxonomy_archive (
  migration_version text not null,
  source_category_id uuid not null,
  target_category_id uuid not null,
  source_category jsonb not null,
  target_slug text not null,
  mapping_rule text not null,
  archived_at timestamptz not null default now(),
  primary key (migration_version,source_category_id)
);

create table if not exists kg_private.category_taxonomy_product_archive (
  migration_version text not null,
  product_id uuid not null,
  source_category_id uuid not null,
  target_category_id uuid not null,
  archived_at timestamptz not null default now(),
  primary key (migration_version,product_id)
);

create table if not exists kg_private.category_taxonomy_store_archive (
  migration_version text not null,
  store_id uuid not null,
  source_category_id uuid not null,
  target_category_id uuid not null,
  archived_at timestamptz not null default now(),
  primary key (migration_version,store_id,source_category_id)
);

alter table kg_private.category_taxonomy_archive enable row level security;
alter table kg_private.category_taxonomy_product_archive enable row level security;
alter table kg_private.category_taxonomy_store_archive enable row level security;
revoke all on table kg_private.category_taxonomy_archive from public,anon,authenticated;
revoke all on table kg_private.category_taxonomy_product_archive from public,anon,authenticated;
revoke all on table kg_private.category_taxonomy_store_archive from public,anon,authenticated;

insert into kg_private.category_taxonomy_archive(
  migration_version,source_category_id,target_category_id,source_category,target_slug,mapping_rule
)
select '20261130130000',m.source_category_id,target.id,m.source_category,m.target_slug,m.mapping_rule
from pg_temp.kg_category_rollup m
join public.kg_categories target on target.slug=m.target_slug
on conflict (migration_version,source_category_id) do nothing;

insert into kg_private.category_taxonomy_product_archive(
  migration_version,product_id,source_category_id,target_category_id
)
select '20261130130000',p.id,p.category_id,target.id
from public.kg_products p
join pg_temp.kg_category_rollup m on m.source_category_id=p.category_id
join public.kg_categories target on target.slug=m.target_slug
on conflict (migration_version,product_id) do nothing;

insert into kg_private.category_taxonomy_store_archive(
  migration_version,store_id,source_category_id,target_category_id
)
select '20261130130000',sc.store_id,sc.category_id,target.id
from public.kg_store_categories sc
join pg_temp.kg_category_rollup m on m.source_category_id=sc.category_id
join public.kg_categories target on target.slug=m.target_slug
on conflict (migration_version,store_id,source_category_id) do nothing;

insert into public.kg_store_categories(store_id,category_id)
select mapped.store_id,mapped.target_category_id
from (
  select sc.store_id,target.id as target_category_id
  from public.kg_store_categories sc
  join pg_temp.kg_category_rollup m on m.source_category_id=sc.category_id
  join public.kg_categories target on target.slug=m.target_slug
  union
  select p.store_id,target.id
  from public.kg_products p
  join pg_temp.kg_category_rollup m on m.source_category_id=p.category_id
  join public.kg_categories target on target.slug=m.target_slug
) mapped
on conflict do nothing;

update public.kg_products p
set category_id=target.id
from pg_temp.kg_category_rollup m
join public.kg_categories target on target.slug=m.target_slug
where p.category_id=m.source_category_id
  and p.category_id is distinct from target.id;

do $$
begin
  if exists (
    select 1 from public.kg_products p
    left join public.kg_categories c on c.id=p.category_id
    where p.category_id is null or c.id is null
  ) then
    raise exception 'A migração deixou um produto sem categoria';
  end if;

  if exists (
    select 1
    from public.kg_products p
    where not exists(
      select 1 from public.kg_store_categories sc
      where sc.store_id=p.store_id and sc.category_id=p.category_id
    )
  ) then
    raise exception 'A migração deixou um produto fora das categorias da loja';
  end if;
end;
$$;

delete from public.kg_categories c
where not exists(
  select 1 from pg_temp.kg_primary_categories official where official.slug=c.slug
);

alter table public.kg_categories
  add constraint kg_categories_always_available check (is_active),
  add constraint kg_categories_preconfigured_only check (is_preconfigured),
  add constraint kg_categories_official_taxonomy check (slug in (
    'alimentacao-e-bebidas','electronica-e-informatica','moda-e-acessorios','calcado',
    'beleza-e-cuidados-pessoais','saude-e-bem-estar','casa-e-decoracao',
    'electrodomesticos','moveis','construcao-e-ferramentas','agricultura-e-pecuaria',
    'automoveis-e-motociclos','papelaria-e-escritorio','livros-e-material-educativo',
    'desporto-e-lazer','bebes-e-criancas','brinquedos-e-jogos','animais-de-estimacao',
    'industria-e-equipamentos','presentes-e-artesanato','outros'
  )),
  add constraint kg_categories_no_variant_classification
    check (catalogue_group is null and variant_axis is null);

create or replace function kg_private.guard_category_configuration() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if tg_op='DELETE' then
    if old.is_preconfigured then
      raise exception 'Uma categoria oficial do catálogo não pode ser eliminada' using errcode='23514';
    end if;
    if exists(select 1 from public.kg_store_categories sc where sc.category_id=old.id) then
      raise exception 'Retira primeiro esta categoria das lojas associadas' using errcode='23503';
    end if;
    return old;
  end if;
  if old.is_preconfigured and (
    new.name is distinct from old.name
    or new.slug is distinct from old.slug
    or new.variant_axis is distinct from old.variant_axis
    or new.catalogue_group is distinct from old.catalogue_group
    or new.is_preconfigured is distinct from old.is_preconfigured
    or new.is_active is distinct from old.is_active
  ) then
    raise exception 'A configuração desta categoria vem da taxonomia oficial' using errcode='23514';
  end if;
  return new;
end;
$$;
revoke all on function kg_private.guard_category_configuration() from public,anon,authenticated;
create trigger kg_configured_category
  before update or delete on public.kg_categories for each row execute function kg_private.guard_category_configuration();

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
    select c.id,c.name,c.is_active,c.catalogue_group,c.is_preconfigured
    from public.kg_categories c
    where strpos(kg_private.search_text(concat_ws(' ',c.name,c.catalogue_group,c.slug)),
      kg_private.search_text(btrim(coalesce(p_query,''))))>0
  ), page as (
    select m.*,
      (select count(*) from public.kg_products p where p.category_id=m.id and p.status<>'archived') as products,
      (select count(*) from public.kg_store_categories sc where sc.category_id=m.id) as stores
    from matching m
    order by m.name,m.id
    limit 30 offset p_offset
  )
  select jsonb_build_object(
    'total',(select count(*) from matching),
    'rows',coalesce((select jsonb_agg(to_jsonb(page) order by name,id) from page),'[]'::jsonb)
  ) into result;
  return result;
end;
$$;
revoke all on function kg_private.admin_category_rows(text,text,integer) from public,anon;
grant execute on function kg_private.admin_category_rows(text,text,integer) to authenticated;

drop function if exists public.kg_set_category_active(uuid,boolean,boolean);

do $$
begin
  if (select count(*) from public.kg_categories)<>21
    or exists(
      select 1 from public.kg_categories
      where not is_preconfigured or not is_active
        or catalogue_group is not null or variant_axis is not null
    )
    or exists(
      select 1 from pg_temp.kg_primary_categories official
      left join public.kg_categories c on c.slug=official.slug and c.name=official.name
      where c.id is null
    )
  then
    raise exception 'O catálogo deve conter exactamente as 21 categorias oficiais';
  end if;

  if exists (
    select 1 from public.kg_products p
    join public.kg_categories c on c.id=p.category_id
    where not c.is_active or not c.is_preconfigured
  ) then
    raise exception 'Existe um produto fora da taxonomia oficial';
  end if;
end;
$$;

drop table pg_temp.kg_category_rollup;
drop table pg_temp.kg_primary_categories;

notify pgrst,'reload schema';
