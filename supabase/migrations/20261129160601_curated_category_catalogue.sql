-- Product-focused groups and leaf categories, informed by GS1 GPC and UN CPC.
-- Names are localized for the marketplace rather than imported as classification codes.
create temporary table kg_category_presets (
  slug text primary key,
  name text not null,
  catalogue_group text not null,
  variant_axis text
);

insert into kg_category_presets values
  ('ovos','Ovos','Alimentação e bebidas','pack'),
  ('queijos','Queijos','Alimentação e bebidas','weight'),
  ('iogurtes-e-leites-fermentados','Iogurtes e leites fermentados','Alimentação e bebidas','volume'),
  ('manteiga-e-margarina','Manteiga e margarina','Alimentação e bebidas','weight'),
  ('natas-e-cremes','Natas e cremes','Alimentação e bebidas','volume'),
  ('carnes-frias-e-charcutaria','Carnes frias e charcutaria','Alimentação e bebidas','weight'),
  ('molhos-e-condimentos','Molhos e condimentos','Alimentação e bebidas','weight'),
  ('frutos-secos-e-sementes','Frutos secos e sementes','Alimentação e bebidas','weight'),
  ('mel-e-compotas','Mel e compotas','Alimentação e bebidas','weight'),
  ('chocolates-e-doces','Chocolates e doces','Alimentação e bebidas','weight'),
  ('gelados','Gelados','Alimentação e bebidas','weight'),
  ('produtos-congelados','Produtos congelados','Alimentação e bebidas','weight'),
  ('refeicoes-prontas','Refeições prontas','Alimentação e bebidas','pack'),
  ('bebidas-energeticas-e-isotonicas','Bebidas energéticas e isotónicas','Alimentação e bebidas','volume'),
  ('cervejas-e-sidras','Cervejas e sidras','Alimentação e bebidas','volume'),
  ('vinhos','Vinhos','Alimentação e bebidas','volume'),
  ('comida-para-bebe','Comida para bebé','Alimentação e bebidas','weight'),
  ('snacks-salgados','Snacks salgados','Alimentação e bebidas','weight'),

  ('fatos-e-blazers','Fatos e blazers','Moda e calçado','apparel_size'),
  ('camisolas-e-puloveres','Camisolas e pulôveres','Moda e calçado','apparel_size'),
  ('roupa-de-trabalho','Roupa de trabalho','Moda e calçado','apparel_size'),
  ('uniformes','Uniformes','Moda e calçado','apparel_size'),
  ('meias','Meias','Moda e calçado','apparel_size'),
  ('cintos','Cintos','Moda e calçado','size'),
  ('chapeus-e-bones','Chapéus e bonés','Moda e calçado','size'),
  ('lencos-e-cachecois','Lenços e cachecóis','Moda e calçado','color'),
  ('gravatas-e-lacos','Gravatas e laços','Moda e calçado','color'),
  ('brincos','Brincos','Moda e calçado','color'),
  ('colares-e-pulseiras','Colares e pulseiras','Moda e calçado','color'),
  ('bijuteria','Bijuteria','Moda e calçado','color'),
  ('joias','Joias','Moda e calçado','color'),
  ('acessorios-para-cabelo','Acessórios para cabelo','Moda e calçado','color'),
  ('malas-de-viagem','Malas de viagem','Moda e calçado','dimensions'),
  ('roupa-de-maternidade','Roupa de maternidade','Moda e calçado','apparel_size'),

  ('alimentacao-infantil','Alimentação infantil','Bebés e crianças','weight'),
  ('biberons-e-amamentacao','Biberões e amamentação','Bebés e crianças','volume'),
  ('banho-e-higiene-infantil','Banho e higiene infantil','Bebés e crianças','volume'),
  ('mobiliario-infantil','Mobiliário infantil','Bebés e crianças','dimensions'),
  ('roupa-de-cama-infantil','Roupa de cama infantil','Bebés e crianças','bed_size'),
  ('brinquedos-educativos','Brinquedos educativos','Bebés e crianças',null),
  ('cadeiras-de-alimentacao','Cadeiras de alimentação','Bebés e crianças',null),
  ('porta-bebes-e-mochilas','Porta-bebés e mochilas','Bebés e crianças',null),
  ('chupetas-e-mordedores','Chupetas e mordedores','Bebés e crianças','pack'),
  ('protecao-e-seguranca-infantil','Proteção e segurança infantil','Bebés e crianças',null),

  ('frigorificos','Frigoríficos','Casa e jardim','capacity'),
  ('congeladores','Congeladores','Casa e jardim','capacity'),
  ('maquinas-de-lavar-e-secar','Máquinas de lavar e secar','Casa e jardim','capacity'),
  ('fogoes-e-fornos','Fogões e fornos','Casa e jardim','power'),
  ('pequenos-eletrodomesticos','Pequenos eletrodomésticos','Casa e jardim','power'),
  ('ventoinhas-e-climatizacao','Ventoinhas e climatização','Casa e jardim','power'),
  ('arrumacao-e-organizacao','Arrumação e organização','Casa e jardim','dimensions'),
  ('acessorios-de-casa-de-banho','Acessórios de casa de banho','Casa e jardim',null),
  ('acessorios-de-lavandaria','Acessórios de lavandaria','Casa e jardim',null),
  ('organizadores-de-cozinha','Organizadores de cozinha','Casa e jardim','dimensions'),
  ('caixas-e-cestos-de-arrumacao','Caixas e cestos de arrumação','Casa e jardim','dimensions'),
  ('protetores-de-colchao','Protetores de colchão','Casa e jardim','bed_size'),

  ('impressoras-e-digitalizadores','Impressoras e digitalizadores','Tecnologia','power'),
  ('tinteiros-e-toners','Tinteiros e toners','Tecnologia','pack'),
  ('colunas-e-altifalantes','Colunas e altifalantes','Tecnologia','power'),
  ('microfones','Microfones','Tecnologia',null),
  ('smartwatches','Relógios inteligentes','Tecnologia','color'),
  ('baterias-externas','Baterias externas','Tecnologia','capacity'),
  ('cartoes-de-memoria','Cartões de memória','Tecnologia','capacity'),
  ('discos-externos','Discos externos','Tecnologia','capacity'),
  ('projetores','Projetores','Tecnologia','power'),
  ('cameras-de-seguranca','Câmaras de segurança','Tecnologia',null),
  ('sistemas-de-alarme','Sistemas de alarme','Tecnologia',null),
  ('acessorios-para-consolas','Acessórios para consolas','Tecnologia','color'),
  ('cabos-de-dados','Cabos de dados','Tecnologia','length'),
  ('adaptadores-e-conversores','Adaptadores e conversores','Tecnologia',null),

  ('cuidados-da-pele','Cuidados da pele','Cuidados pessoais','volume'),
  ('protetor-solar','Protetor solar','Cuidados pessoais','volume'),
  ('higiene-intima','Higiene íntima','Cuidados pessoais','pack'),
  ('pensos-e-protecao-menstrual','Pensos e proteção menstrual','Cuidados pessoais','pack'),
  ('extensoes-e-perucas','Extensões e perucas','Cuidados pessoais','color'),
  ('secadores-e-modeladores-de-cabelo','Secadores e modeladores de cabelo','Cuidados pessoais','power'),
  ('escovas-e-pentes','Escovas e pentes','Cuidados pessoais',null),
  ('acessorios-de-maquilhagem','Acessórios de maquilhagem','Cuidados pessoais',null),
  ('produtos-de-pedicure','Produtos de pedicure','Cuidados pessoais','pack'),
  ('kits-de-barbear','Kits de barbear','Cuidados pessoais','pack'),

  ('equipamento-de-fitness','Equipamento de fitness','Desporto e lazer','size'),
  ('equipamento-de-natacao','Equipamento de natação','Desporto e lazer','size'),
  ('equipamento-de-ciclismo','Equipamento de ciclismo','Desporto e lazer','size'),
  ('equipamento-de-futebol','Equipamento de futebol','Desporto e lazer','size'),
  ('equipamento-de-basquetebol','Equipamento de basquetebol','Desporto e lazer','size'),
  ('protecao-desportiva','Proteção desportiva','Desporto e lazer','size'),
  ('mochilas-desportivas','Mochilas desportivas','Desporto e lazer','dimensions'),
  ('equipamento-de-pesca','Equipamento de pesca','Desporto e lazer',null),
  ('tendas-e-sacos-de-dormir','Tendas e sacos de dormir','Desporto e lazer','size'),
  ('lanternas-de-campismo','Lanternas de campismo','Desporto e lazer','power'),
  ('equipamento-de-treino','Equipamento de treino','Desporto e lazer','size'),

  ('mochilas-e-lancheiras','Mochilas e lancheiras','Papelaria e estudo','dimensions'),
  ('material-de-desenho-e-pintura','Material de desenho e pintura','Papelaria e estudo','pack'),
  ('material-de-artesanato','Material de artesanato','Papelaria e estudo','pack'),
  ('tesouras-e-colas','Tesouras e colas','Papelaria e estudo','pack'),
  ('calculadoras','Calculadoras','Papelaria e estudo',null),
  ('agendas-e-planeadores','Agendas e planeadores','Papelaria e estudo','dimensions'),
  ('envelopes-e-correspondencia','Envelopes e material de correspondência','Papelaria e estudo','pack'),
  ('pastas-e-arquivo','Pastas e arquivo','Papelaria e estudo','dimensions'),
  ('material-de-costura','Material de costura','Papelaria e estudo','pack'),
  ('livros-infantis','Livros infantis','Papelaria e estudo',null),
  ('livros-escolares','Livros escolares','Papelaria e estudo',null),

  ('pneus-e-camaras-de-ar','Pneus e câmaras de ar','Automóvel e moto','size'),
  ('baterias-automoveis','Baterias para automóveis','Automóvel e moto','capacity'),
  ('filtros-automoveis','Filtros para automóveis','Automóvel e moto',null),
  ('iluminacao-automovel','Iluminação automóvel','Automóvel e moto','power'),
  ('limpeza-e-cuidados-automoveis','Limpeza e cuidados automóveis','Automóvel e moto','volume'),
  ('ferramentas-automoveis','Ferramentas para automóveis','Automóvel e moto',null),
  ('pecas-para-motociclos','Peças para motociclos','Automóvel e moto',null),
  ('acessorios-para-motociclos','Acessórios para motociclos','Automóvel e moto',null),
  ('capacetes-para-motociclos','Capacetes para motociclos','Automóvel e moto','size'),
  ('acessorios-de-viagem-automovel','Acessórios de viagem para automóvel','Automóvel e moto',null),

  ('alimento-para-caes','Alimento para cães','Animais','weight'),
  ('alimento-para-gatos','Alimento para gatos','Animais','weight'),
  ('alimento-para-aves','Alimento para aves','Animais','weight'),
  ('snacks-para-animais','Snacks para animais','Animais','weight'),
  ('coleiras-e-trelas','Coleiras e trelas','Animais','size'),
  ('camas-e-transportadoras-animais','Camas e transportadoras para animais','Animais','dimensions'),
  ('brinquedos-para-animais','Brinquedos para animais','Animais',null),
  ('aquarios-e-acessorios','Aquários e acessórios','Animais','capacity'),
  ('areia-e-higiene-de-gatos','Areia e higiene de gatos','Animais','weight'),

  ('cimento-e-argamassa','Cimento e argamassa','Construção e bricolage','weight'),
  ('tintas-e-vernizes','Tintas e vernizes','Construção e bricolage','volume'),
  ('ferramentas-manuais','Ferramentas manuais','Construção e bricolage',null),
  ('ferramentas-eletricas','Ferramentas elétricas','Construção e bricolage','power'),
  ('ferragens-e-fixacoes','Ferragens e fixações','Construção e bricolage','pack'),
  ('material-eletrico','Material elétrico','Construção e bricolage',null),
  ('cabos-eletricos','Cabos elétricos','Construção e bricolage','length'),
  ('iluminacao-tecnica','Iluminação técnica','Construção e bricolage','power'),
  ('tubos-e-conexoes','Tubos e conexões','Construção e bricolage','length'),
  ('torneiras-e-acessorios-hidraulicos','Torneiras e acessórios hidráulicos','Construção e bricolage',null),
  ('sanitarios-e-lavatorios','Sanitários e lavatórios','Construção e bricolage','dimensions'),
  ('telhas-e-coberturas','Telhas e coberturas','Construção e bricolage','dimensions'),
  ('portas-e-janelas','Portas e janelas','Construção e bricolage','dimensions'),
  ('ceramica-e-revestimentos','Cerâmica e revestimentos','Construção e bricolage','dimensions'),
  ('madeira-e-derivados','Madeira e derivados','Construção e bricolage','dimensions'),
  ('equipamento-de-protecao','Equipamento de proteção','Construção e bricolage','size'),
  ('escadas-e-andaimes','Escadas e andaimes','Construção e bricolage','size'),

  ('sementes-agricolas','Sementes agrícolas','Agricultura e agropecuária','weight'),
  ('ferramentas-agricolas','Ferramentas agrícolas','Agricultura e agropecuária',null),
  ('equipamento-de-irrigacao','Equipamento de irrigação','Agricultura e agropecuária',null),
  ('mangueiras-e-bombas','Mangueiras e bombas','Agricultura e agropecuária','length'),
  ('fertilizantes-e-substratos','Fertilizantes e substratos','Agricultura e agropecuária','weight'),
  ('redes-e-protecao-agricola','Redes e proteção agrícola','Agricultura e agropecuária','dimensions'),
  ('alimentacao-para-aves-de-capoeira','Alimentação para aves de capoeira','Agricultura e agropecuária','weight'),
  ('alimentacao-para-gado','Alimentação para gado','Agricultura e agropecuária','weight'),

  ('paineis-solares','Painéis solares','Energia e eletricidade','power'),
  ('inversores-solares','Inversores solares','Energia e eletricidade','power'),
  ('baterias-solares','Baterias solares','Energia e eletricidade','capacity'),
  ('geradores','Geradores','Energia e eletricidade','power'),
  ('lanternas-e-lampioes','Lanternas e lampiões','Energia e eletricidade','power'),
  ('lampadas-solares','Lâmpadas solares','Energia e eletricidade','power'),
  ('cabos-e-conectores-eletricos','Cabos e conectores elétricos','Energia e eletricidade','length'),
  ('estabilizadores-e-protetores','Estabilizadores e protetores elétricos','Energia e eletricidade','power');

update public.kg_categories c
set name=p.name,slug=p.slug,catalogue_group=p.catalogue_group,variant_axis=p.variant_axis
from pg_temp.kg_category_presets p
where c.catalogue_group is null
  and (c.slug=p.slug or kg_private.search_text(c.name)=kg_private.search_text(p.name));

insert into public.kg_categories(name,slug,is_active,catalogue_group,variant_axis)
select p.name,p.slug,true,p.catalogue_group,p.variant_axis
from pg_temp.kg_category_presets p
where not exists (
  select 1
  from public.kg_categories c
  where c.slug=p.slug or kg_private.search_text(c.name)=kg_private.search_text(p.name)
);

do $$
begin
  if exists (
    select 1 from pg_temp.kg_category_presets p
    left join public.kg_categories c on c.slug=p.slug
    where c.id is null
      or c.name is distinct from p.name
      or c.catalogue_group is distinct from p.catalogue_group
      or c.variant_axis is distinct from p.variant_axis
  ) then
    raise exception 'O catálogo contém uma categoria com dados divergentes';
  end if;
end;
$$;

drop table pg_temp.kg_category_presets;

do $$
begin
  if (select count(*) from public.kg_categories)<200 then
    raise exception 'O catálogo de categorias não atingiu a cobertura mínima';
  end if;
end;
$$;
