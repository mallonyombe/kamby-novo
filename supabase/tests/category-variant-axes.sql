begin;
insert into auth.users(id,email) values
 ('96000000-0000-4000-8000-000000000061','category-owner@example.invalid');
insert into public.kg_profiles(id,display_name) values
 ('96000000-0000-4000-8000-000000000061','Gestor de categorias');
insert into kg_private.admins(user_id) values
 ('96000000-0000-4000-8000-000000000061');
insert into public.kg_stores(id,owner_id,name,slug,whatsapp_e164)
values(
 '96000000-0000-4000-8000-000000000062',
 '96000000-0000-4000-8000-000000000061',
 'Loja de ensaio','loja-ensaio-categorias','+258841234567'
);

set local role authenticated;
select set_config('request.jwt.claim.sub','96000000-0000-4000-8000-000000000061',true);
select set_config('request.jwt.claim.aal','aal1',true);
do $$
begin
  begin
    insert into public.kg_categories(name,slug)
    values ('Calculadoras','calculadoras-ensaio');
    raise exception 'Category creation bypassed MFA';
  exception when insufficient_privilege then null;
  end;
end;
$$;

select set_config('request.jwt.claim.aal','aal2',true);
do $$
begin
  begin
    insert into public.kg_categories(name,slug)
    values ('Calculadoras','calculadoras-ensaio');
    raise exception 'A product type was added as a new category';
  exception when check_violation then null;
  end;
end;
$$;

reset role;
insert into public.kg_store_categories(store_id,category_id)
select '96000000-0000-4000-8000-000000000062',id
from public.kg_categories where slug='electronica-e-informatica';
insert into public.kg_products(id,store_id,category_id,title,price_minor)
select '96000000-0000-4000-8000-000000000063',
 '96000000-0000-4000-8000-000000000062',id,'Calculadora científica',5000
from public.kg_categories where slug='electronica-e-informatica';

set local role authenticated;
do $$
begin
  begin
    delete from public.kg_categories where slug='electronica-e-informatica';
    raise exception 'A primary category with products was deleted';
  exception when check_violation then null;
  end;
  if not exists(
    select 1 from public.kg_products p
    join public.kg_categories c on c.id=p.category_id
    where p.id='96000000-0000-4000-8000-000000000063'
      and c.slug='electronica-e-informatica' and c.name='Electrónica e informática'
  ) then
    raise exception 'The product was not kept under its broad category';
  end if;
end;
$$;
rollback;
