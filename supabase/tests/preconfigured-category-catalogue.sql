begin;
insert into auth.users(id,email) values
 ('96000000-0000-4000-8000-000000000071','preset-admin@example.invalid'),
 ('96000000-0000-4000-8000-000000000072','preset-seller@example.invalid');
insert into public.kg_profiles(id,display_name) select id,'Ensaios de catálogo' from auth.users where email like 'preset-%';
insert into kg_private.admins(user_id) values ('96000000-0000-4000-8000-000000000071');
select set_config('test.category_preset',(select id::text from public.kg_categories where slug='alimentacao-e-bebidas'),true);

set local role anon;
do $$
begin
  if not exists(select 1 from public.kg_categories where slug='alimentacao-e-bebidas' and is_active) then
    raise exception 'A configured category is not available in the public catalogue';
  end if;
end;
$$;

set local role authenticated;
select set_config('request.jwt.claim.sub','96000000-0000-4000-8000-000000000071',true);
select set_config('request.jwt.claim.aal','aal1',true);
do $$
begin
  begin
    perform public.kg_admin_read('categories','', '',0);
    raise exception 'Category administration bypassed MFA';
  exception when insufficient_privilege then null;
  end;
end;
$$;

select set_config('request.jwt.claim.aal','aal2',true);
do $$
declare result jsonb;
begin
  result:=public.kg_admin_read('categories','', '',0);
  if (result->>'total')::int<>21 or jsonb_array_length(result->'rows')<>21 then
    raise exception 'The catalogue must expose the 21 official categories';
  end if;
  if exists(
    select 1
    from (values
      ('alimentacao-e-bebidas','Alimentação e bebidas'),
      ('electronica-e-informatica','Electrónica e informática'),
      ('moda-e-acessorios','Moda e acessórios'),
      ('calcado','Calçado'),
      ('beleza-e-cuidados-pessoais','Beleza e cuidados pessoais'),
      ('saude-e-bem-estar','Saúde e bem-estar'),
      ('casa-e-decoracao','Casa e decoração'),
      ('electrodomesticos','Electrodomésticos'),
      ('moveis','Móveis'),
      ('construcao-e-ferramentas','Construção e ferramentas'),
      ('agricultura-e-pecuaria','Agricultura e pecuária'),
      ('automoveis-e-motociclos','Automóveis e motociclos'),
      ('papelaria-e-escritorio','Papelaria e escritório'),
      ('livros-e-material-educativo','Livros e material educativo'),
      ('desporto-e-lazer','Desporto e lazer'),
      ('bebes-e-criancas','Bebés e crianças'),
      ('brinquedos-e-jogos','Brinquedos e jogos'),
      ('animais-de-estimacao','Animais de estimação'),
      ('industria-e-equipamentos','Indústria e equipamentos'),
      ('presentes-e-artesanato','Presentes e artesanato'),
      ('outros','Outros')
    ) expected(slug,name)
    left join public.kg_categories c on c.slug=expected.slug and c.name=expected.name
    where c.id is null
  ) then
    raise exception 'The catalogue does not match the official taxonomy';
  end if;
  result:=public.kg_admin_read('categories','alimentacao','',0);
  if not (result->'rows' @> '[{"name":"Alimentação e bebidas","is_preconfigured":true}]'::jsonb) then
    raise exception 'Accent-insensitive search did not find a broad category';
  end if;
  if exists(select 1 from public.kg_categories where variant_axis is not null or catalogue_group is not null) then
    raise exception 'Broad categories must not encode product types or subgroups';
  end if;
  if to_regprocedure('public.kg_set_category_active(uuid,boolean,boolean)') is not null then
    raise exception 'Platform-wide category activation is still exposed';
  end if;
  begin
    update public.kg_categories set is_active=false where id=current_setting('test.category_preset')::uuid;
    raise exception 'Administrator could deactivate a global category';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.kg_categories set variant_axis='shoe_size' where id=current_setting('test.category_preset')::uuid;
    raise exception 'Authenticated administrator could update a category directly';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.kg_categories(name,slug) values ('Calculadoras','calculadoras-ensaio');
    raise exception 'A product type was added as a new category';
  exception when check_violation then null;
  end;
end;
$$;

select set_config('request.jwt.claim.sub','96000000-0000-4000-8000-000000000072',true);
do $$
begin
  begin
    perform public.kg_admin_read('categories');
    raise exception 'Seller could reach the private category catalogue';
  exception when insufficient_privilege then null;
  end;
end;
$$;
rollback;
