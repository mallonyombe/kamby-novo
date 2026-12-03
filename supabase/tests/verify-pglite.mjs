import { PGlite } from '@electric-sql/pglite';
import { readFileSync, readdirSync } from 'node:fs';
const read=(path)=>readFileSync(new URL(path,import.meta.url),'utf8');
const db=new PGlite();
try {
 await db.exec(read('./mock-platform.sql'));
 // These migrations were applied to a separately audited production snapshot,
 // not the synthetic schema and data used by this replay suite.
 const appliedProductionMigrations=new Set([
  '20261130094142_consolidate_kamby_categories_and_store_selection.sql',
  '20261130095617_archive_legacy_category_tables.sql'
 ]);
 // Keep the displaced drafts testable in isolated PGlite without exposing them
 // to Supabase's migration runner.
 const archivedLocalMigrations=new Set([
  '20261130120000_store_category_ownership.sql',
  '20261130130000_simplified_category_catalogue.sql'
 ]);
 const quarantinedMigrations=[...archivedLocalMigrations];
 const migrations=[
  ...readdirSync(new URL('../migrations/',import.meta.url))
   .filter(name=>name.endsWith('.sql')&&!appliedProductionMigrations.has(name)&&!name.includes('_fresh_category_consolidation')&&!name.includes('_pilot_privacy')),
  ...quarantinedMigrations
 ].sort();
 const readMigration=(name)=>read((archivedLocalMigrations.has(name)?'../migration-archive/':'../migrations/')+name);
 if(!migrations.length)throw new Error('No migration files found');
 const sellerOnboarding=migrations.find(name=>name.endsWith('_seller_onboarding.sql'));
 for(const migration of migrations.filter(name=>name<sellerOnboarding)){
  await db.exec(readMigration(migration));
  console.log(`PASS: migration compiles on PostgreSQL/PGlite (${migration})`);
  if(migration==='20261111070949_initial_greenfield.sql'){
   await db.exec(read('./initial-rls.sql'));
   console.log('PASS: initial migration historical contract unchanged');
  }
 }
 await db.exec(read('./rls.sql'));
 await db.exec(read('./merchant-rls.sql'));
 await db.exec(read('./product-creation.sql'));
 await db.exec(read('./settings-rls.sql'));
 await db.exec(read('./catalogue-editor.sql'));
 await db.exec(read('./platform-operations.sql'));
 await db.exec(read('./account-security.sql'));
 await db.exec(read('./legacy-invariants.sql'));
 console.log('PASS: legacy/direct activation requires responsible, final responsible protected, membership invalidates CAS, MFA and self-assignment blocked');
 await db.exec(read('./preparation-contact.sql'));
 console.log('PASS: private preparation, no self-registration, schedules/overnight, closed contacts and preserved carts');
 console.log('PASS: unified account context, forged roles, IDOR, revocation, MFA, management-only stores and guest browsing');
 console.log('PASS: MFA across legacy and admin APIs, operation permissions, atomic audit, idempotency, stale writes, lifecycle and last responsible protection');
 console.log('PASS: complete catalogue editor, drafts, exact retries, rollback, variant retirement, promotion validation, concurrency and store settings');
 console.log('PASS: account isolation, saved products, contact idempotency, request permissions, notifications and preferences');
 console.log('PASS: atomic product publication, upload paths, variants, cleanup, exact retries and isolated merchant access');
 console.log('PASS: assigned merchants, exact prices, variants, stale writes, private metrics, revocation and isolation');
 console.log('PASS: managed stores, variants, ordered media, variant carts, WhatsApp snapshots, audit and private storage');
 const curatedCatalogueMigration='20261129160601_curated_category_catalogue.sql';
 const catalogueSimplificationMigration='20261130130000_simplified_category_catalogue.sql';
 let expectedCategoryArchiveCount;
 // The previous suites include legacy administrative creation and assignment
 // as fixture setup. Exercise those contracts before the deliberate cutover.
 await db.exec(readMigration(sellerOnboarding));
 await db.exec(read('./seller-onboarding.sql'));
 console.log('PASS: historical seller activation and review migration');
 for(const migration of migrations.filter(name=>name>sellerOnboarding)){
  if(migration===curatedCatalogueMigration){
   await db.exec(`
    begin;
    insert into auth.users(id,email) values
      ('96000000-0000-4000-8000-000000000081','legacy-vertical-owner@example.invalid'),
      ('96000000-0000-4000-8000-000000000082','legacy-vertical-buyer@example.invalid');
    insert into public.kg_stores(id,owner_id,name,slug,whatsapp_e164,location,status)
    values('96000000-0000-4000-8000-000000000083','96000000-0000-4000-8000-000000000081',
      'Legacy vertical fixture','legacy-vertical-fixture','+258841234567','Chongoene','draft');
    insert into kg_private.store_merchants(store_id,user_id,active)
    values('96000000-0000-4000-8000-000000000083','96000000-0000-4000-8000-000000000081',true);
    update public.kg_stores set status='approved'
    where id='96000000-0000-4000-8000-000000000083';
    delete from public.kg_store_categories
    where store_id='96000000-0000-4000-8000-000000000083';
    insert into public.kg_store_categories(store_id,category_id)
    select '96000000-0000-4000-8000-000000000083',id
    from public.kg_categories where slug in ('casa','moda','eletronicos','alimentos');
    insert into public.kg_products(id,store_id,category_id,title,price_minor,status)
    select
      case c.slug
        when 'casa' then '96000000-0000-4000-8000-000000000084'::uuid
        when 'moda' then '96000000-0000-4000-8000-000000000085'::uuid
        when 'eletronicos' then '96000000-0000-4000-8000-000000000086'::uuid
        else '96000000-0000-4000-8000-000000000087'::uuid
      end,
      '96000000-0000-4000-8000-000000000083',c.id,'Legacy vertical '||c.slug,500,
      case when c.slug='alimentos' then 'published' else 'draft' end
    from public.kg_categories c
    where c.slug in ('casa','moda','eletronicos','alimentos');
    set local role authenticated;
    select set_config('request.jwt.claim.sub','96000000-0000-4000-8000-000000000082',true);
    select public.kg_set_cart_item(
      '96000000-0000-4000-8000-000000000087',null,1
    );
    reset role;
    select set_config('request.jwt.claim.sub','',true);
    commit;
   `);
   const fixture=await db.query(`
    select
      (select count(*)::int from public.kg_products where id in (
        '96000000-0000-4000-8000-000000000084','96000000-0000-4000-8000-000000000085',
        '96000000-0000-4000-8000-000000000086','96000000-0000-4000-8000-000000000087'
      )) as products,
      (select count(*)::int from public.kg_store_categories
        where store_id='96000000-0000-4000-8000-000000000083') as assignments,
      (select count(*)::int from public.kg_cart_items
        where product_id='96000000-0000-4000-8000-000000000087') as cart_items
   `);
   const row=fixture.rows[0];
   if(row.products!==4||row.assignments!==4||row.cart_items!==1){
    throw new Error('Legacy vertical fixture was not fully created before curated category migration');
   }
   console.log('PASS: legacy vertical products, store selections and cart item prepared before curated migration');
  }
  if(migration===catalogueSimplificationMigration){
   await db.exec(`
    insert into auth.users(id,email) values
      ('96000000-0000-4000-8000-000000000091','legacy-category-cleanup@example.invalid'),
      ('96000000-0000-4000-8000-000000000098','legacy-category-buyer@example.invalid');
    insert into public.kg_profiles(id,display_name)
    values('96000000-0000-4000-8000-000000000091','Cleanup fixture');
    insert into public.kg_stores(id,owner_id,name,slug,whatsapp_e164,location,status)
    values('96000000-0000-4000-8000-000000000092','96000000-0000-4000-8000-000000000091',
      'Legacy category fixture','legacy-category-simplification-fixture','+258841234567','Chongoene','draft');
    insert into public.kg_categories(id,name,slug)
    values('96000000-0000-4000-8000-000000000110','Calculadoras','calculadoras-legado');
    insert into public.kg_categories(name,slug,catalogue_group)
    values
      ('Legacy fashion category A','legacy-fashion-a','Moda e calçado'),
      ('Legacy fashion category B','legacy-fashion-b','Moda e calçado');
    insert into kg_private.store_merchants(store_id,user_id,active)
    values('96000000-0000-4000-8000-000000000092','96000000-0000-4000-8000-000000000091',true);
    update public.kg_stores set status='approved'
    where id='96000000-0000-4000-8000-000000000092';
    insert into public.kg_store_categories(store_id,category_id)
    select '96000000-0000-4000-8000-000000000092',id
    from public.kg_categories
    where slug in ('roupa-feminina','frigorificos','alimento-para-caes','paineis-solares','arroz-e-massas',
      'calculadoras-legado','legacy-fashion-a','legacy-fashion-b');
    insert into public.kg_products(id,store_id,category_id,title,price_minor,status)
    select
      case c.slug
        when 'roupa-feminina' then '96000000-0000-4000-8000-000000000093'::uuid
        when 'frigorificos' then '96000000-0000-4000-8000-000000000094'::uuid
        when 'alimento-para-caes' then '96000000-0000-4000-8000-000000000095'::uuid
        when 'paineis-solares' then '96000000-0000-4000-8000-000000000096'::uuid
        else '96000000-0000-4000-8000-000000000097'::uuid
      end,
      '96000000-0000-4000-8000-000000000092',c.id,'Cleanup fixture '||c.slug,500,
      case when c.slug='arroz-e-massas' then 'published' else 'draft' end
    from public.kg_categories c
    where c.slug in ('roupa-feminina','frigorificos','alimento-para-caes','paineis-solares','arroz-e-massas');
    insert into public.kg_products(id,store_id,category_id,title,price_minor,status)
    values(
      '96000000-0000-4000-8000-000000000101',
      '96000000-0000-4000-8000-000000000092',
      '96000000-0000-4000-8000-000000000110',
      'Legacy ungrouped calculator',500,'draft'
    );
    insert into public.kg_product_variants(id,product_id,sku,option_name,price_minor)
    values(
      '96000000-0000-4000-8000-000000000100',
      '96000000-0000-4000-8000-000000000097',
      'LEGACY-CLEANUP-VARIANT','Single',500
    );
    insert into public.kg_carts(id,buyer_id,store_id)
    values(
      '96000000-0000-4000-8000-000000000099',
      '96000000-0000-4000-8000-000000000098',
      '96000000-0000-4000-8000-000000000092'
    );
    select set_config('request.jwt.claim.sub','96000000-0000-4000-8000-000000000098',true);
    insert into public.kg_cart_items(cart_id,product_id,variant_id,quantity)
    values(
      '96000000-0000-4000-8000-000000000099',
      '96000000-0000-4000-8000-000000000097',
      '96000000-0000-4000-8000-000000000100',1
    );
    select set_config('request.jwt.claim.sub','',true);
   `);
   expectedCategoryArchiveCount=(await db.query(
    'select count(*)::int as count from public.kg_categories'
   )).rows[0].count;
   console.log('PASS: prepared legacy-category products and an unaffected product for catalogue cutover');
  }
  if(migration===catalogueSimplificationMigration)await db.exec('begin');
  await db.exec(readMigration(migration));
  if(migration===curatedCatalogueMigration){
   const preserved=await db.query(`
    select
      (select count(*)::int from public.kg_products where id in (
        '96000000-0000-4000-8000-000000000084','96000000-0000-4000-8000-000000000085',
        '96000000-0000-4000-8000-000000000086','96000000-0000-4000-8000-000000000087'
      )) as products,
      (select count(*)::int from public.kg_cart_items
        where product_id='96000000-0000-4000-8000-000000000087') as cart_items,
      (select count(*)::int from public.kg_store_categories sc
        join public.kg_categories c on c.id=sc.category_id
        where sc.store_id='96000000-0000-4000-8000-000000000083'
          and c.slug in ('casa','moda','eletronicos','alimentos')) as original_assignments
   `);
   const row=preserved.rows[0];
   if(row.products!==4||row.cart_items!==1||row.original_assignments!==4){
    throw new Error('Curated category migration did not preserve legacy products, cart items and selections');
   }
   console.log('PASS: curated category migration preserves legacy vertical products, cart items and selections');
  }
  if(migration===catalogueSimplificationMigration){
   const cleanup=await db.query(`
    select
      (select count(*)::int from public.kg_products where id in (
        '96000000-0000-4000-8000-000000000093','96000000-0000-4000-8000-000000000094',
        '96000000-0000-4000-8000-000000000095','96000000-0000-4000-8000-000000000096',
        '96000000-0000-4000-8000-000000000097','96000000-0000-4000-8000-000000000101'
      )) as preserved_products,
      (select count(*)::int from public.kg_cart_items where product_id in (
        '96000000-0000-4000-8000-000000000097'
      )) as preserved_cart_items,
      (select count(*)::int from public.kg_categories where not is_preconfigured) as leaf_categories,
      (select count(*)::int from public.kg_store_categories sc join public.kg_categories c on c.id=sc.category_id
        where sc.store_id='96000000-0000-4000-8000-000000000092') as preserved_assignments,
      (select count(*)::int from public.kg_categories) as catalogue_size,
      (select count(*)::int from kg_private.category_taxonomy_archive
        where migration_version='20261130130000') as archived_categories,
      (select count(*)::int from kg_private.category_taxonomy_product_archive
        where migration_version='20261130130000') as archived_products,
      (select count(*)::int from kg_private.category_taxonomy_store_archive
        where migration_version='20261130130000'
          and store_id='96000000-0000-4000-8000-000000000092') as archived_store_assignments,
      (select count(*)::int from public.kg_store_categories sc
        join public.kg_categories c on c.id=sc.category_id
        where sc.store_id='96000000-0000-4000-8000-000000000092'
          and c.slug='moda-e-acessorios') as consolidated_fashion_assignment,
      (select count(*)::int from public.kg_products p
        join public.kg_categories c on c.id=p.category_id
        where p.id in ('96000000-0000-4000-8000-000000000093','96000000-0000-4000-8000-000000000094',
          '96000000-0000-4000-8000-000000000095','96000000-0000-4000-8000-000000000096',
          '96000000-0000-4000-8000-000000000097','96000000-0000-4000-8000-000000000101')
          and c.is_preconfigured and c.catalogue_group is null and c.variant_axis is null) as broad_assignments
   `);
   const row=cleanup.rows[0];
   if(row.preserved_products!==6||row.preserved_cart_items!==1||row.leaf_categories!==0||
      row.preserved_assignments!==6||row.catalogue_size!==21||row.broad_assignments!==6||
      row.archived_categories!==expectedCategoryArchiveCount||row.archived_products!==10||
      row.archived_store_assignments!==8||row.consolidated_fashion_assignment!==1){
    throw new Error('Category simplification did not preserve or archive all source data');
   }
   const mappings=await db.query(`
    select p.title,c.name
    from public.kg_products p
    join public.kg_categories c on c.id=p.category_id
    where p.id in ('96000000-0000-4000-8000-000000000093','96000000-0000-4000-8000-000000000094',
      '96000000-0000-4000-8000-000000000095','96000000-0000-4000-8000-000000000096',
      '96000000-0000-4000-8000-000000000097','96000000-0000-4000-8000-000000000101')
   `);
   const expectedGroups={
    'Cleanup fixture roupa-feminina':'Moda e acessórios',
    'Cleanup fixture frigorificos':'Electrodomésticos',
    'Cleanup fixture alimento-para-caes':'Animais de estimação',
    'Cleanup fixture paineis-solares':'Indústria e equipamentos',
    'Cleanup fixture arroz-e-massas':'Alimentação e bebidas',
    'Legacy ungrouped calculator':'Outros'
   };
   if(mappings.rows.length!==6||mappings.rows.some(({title,name})=>expectedGroups[title]!==name)){
    throw new Error('Existing products were mapped to an incorrect broad category');
   }
   const verticalMappings=await db.query(`
    select p.title,c.name
    from public.kg_products p
    join public.kg_categories c on c.id=p.category_id
    where p.id in (
      '96000000-0000-4000-8000-000000000084','96000000-0000-4000-8000-000000000085',
      '96000000-0000-4000-8000-000000000086','96000000-0000-4000-8000-000000000087'
    )
   `);
   const expectedVerticals={
    'Legacy vertical casa':'Casa e decoração',
    'Legacy vertical moda':'Moda e acessórios',
    'Legacy vertical eletronicos':'Electrónica e informática',
    'Legacy vertical alimentos':'Alimentação e bebidas'
   };
   if(verticalMappings.rows.length!==4||verticalMappings.rows.some(({title,name})=>expectedVerticals[title]!==name)){
    throw new Error('Legacy vertical categories were not mapped to the intended official categories');
   }
   const officialCategories=await db.query(`
    select slug,name from public.kg_categories order by slug
   `);
   const expectedTaxonomy={
    'alimentacao-e-bebidas':'Alimentação e bebidas',
    'electronica-e-informatica':'Electrónica e informática',
    'moda-e-acessorios':'Moda e acessórios',
    'calcado':'Calçado',
    'beleza-e-cuidados-pessoais':'Beleza e cuidados pessoais',
    'saude-e-bem-estar':'Saúde e bem-estar',
    'casa-e-decoracao':'Casa e decoração',
    'electrodomesticos':'Electrodomésticos',
    'moveis':'Móveis',
    'construcao-e-ferramentas':'Construção e ferramentas',
    'agricultura-e-pecuaria':'Agricultura e pecuária',
    'automoveis-e-motociclos':'Automóveis e motociclos',
    'papelaria-e-escritorio':'Papelaria e escritório',
    'livros-e-material-educativo':'Livros e material educativo',
    'desporto-e-lazer':'Desporto e lazer',
    'bebes-e-criancas':'Bebés e crianças',
    'brinquedos-e-jogos':'Brinquedos e jogos',
    'animais-de-estimacao':'Animais de estimação',
    'industria-e-equipamentos':'Indústria e equipamentos',
    'presentes-e-artesanato':'Presentes e artesanato',
    'outros':'Outros'
   };
   if(officialCategories.rows.length!==21||officialCategories.rows.some(({slug,name})=>expectedTaxonomy[slug]!==name)){
    throw new Error('Final catalogue does not exactly match the official 21-category taxonomy');
   }
   const archiveBeforeRetry=await db.query(`
    select
      (select count(*)::int from kg_private.category_taxonomy_archive where migration_version='20261130130000') as categories,
      (select count(*)::int from kg_private.category_taxonomy_product_archive where migration_version='20261130130000') as products,
      (select count(*)::int from kg_private.category_taxonomy_store_archive where migration_version='20261130130000') as stores
   `);
   await db.exec('commit');
   await db.exec('begin');
   await db.exec(readMigration(migration));
   const archiveAfterRetry=await db.query(`
    select
      (select count(*)::int from kg_private.category_taxonomy_archive where migration_version='20261130130000') as categories,
      (select count(*)::int from kg_private.category_taxonomy_product_archive where migration_version='20261130130000') as products,
      (select count(*)::int from kg_private.category_taxonomy_store_archive where migration_version='20261130130000') as stores
   `);
   if(JSON.stringify(archiveBeforeRetry.rows[0])!==JSON.stringify(archiveAfterRetry.rows[0])){
    throw new Error('Category simplification migration is not idempotent');
   }
   await db.exec('commit');
   const preservedVerticals=await db.query(`
    select
      (select count(*)::int from public.kg_products where id in (
        '96000000-0000-4000-8000-000000000084','96000000-0000-4000-8000-000000000085',
        '96000000-0000-4000-8000-000000000086','96000000-0000-4000-8000-000000000087'
      )) as products,
      (select count(*)::int from public.kg_cart_items
        where product_id='96000000-0000-4000-8000-000000000087') as cart_items,
      (select count(*)::int from public.kg_store_categories
        where store_id='96000000-0000-4000-8000-000000000083') as assignments,
      (select count(distinct target_category_id)::int from kg_private.category_taxonomy_store_archive
        where migration_version='20261130130000'
          and store_id='96000000-0000-4000-8000-000000000083') as archived_targets
   `);
   if(preservedVerticals.rows[0].products!==4||preservedVerticals.rows[0].cart_items!==1||
      preservedVerticals.rows[0].assignments!==preservedVerticals.rows[0].archived_targets){
    throw new Error('Category migrations did not preserve legacy vertical data and mapped store selections: '+
      JSON.stringify(preservedVerticals.rows[0]));
   }
   console.log('PASS: exact 21-category taxonomy, audited mapping, duplicate consolidation, archived rollback data and idempotent migration');
   console.log('PASS: all legacy products, cart items and store selections remain intact across both category migrations');
   await db.exec(`
    delete from public.kg_products where id in (
      '96000000-0000-4000-8000-000000000093','96000000-0000-4000-8000-000000000094',
      '96000000-0000-4000-8000-000000000095','96000000-0000-4000-8000-000000000096',
      '96000000-0000-4000-8000-000000000097','96000000-0000-4000-8000-000000000101'
    );
    delete from public.kg_products where id in (
      '96000000-0000-4000-8000-000000000084','96000000-0000-4000-8000-000000000085',
      '96000000-0000-4000-8000-000000000086','96000000-0000-4000-8000-000000000087'
    );
    delete from public.kg_stores where id='96000000-0000-4000-8000-000000000092';
    delete from public.kg_stores where id='96000000-0000-4000-8000-000000000083';
    delete from public.kg_profiles where id='96000000-0000-4000-8000-000000000091';
    delete from auth.users where id in (
      '96000000-0000-4000-8000-000000000081','96000000-0000-4000-8000-000000000082',
      '96000000-0000-4000-8000-000000000091','96000000-0000-4000-8000-000000000098'
    );
   `);
  }
 }
 await db.exec(read('./seller-self-publication.sql'));
 await db.exec(read('./store-artwork-rls.sql'));
 console.log('PASS: anonymous storefront artwork is limited to approved-store logo and banner');
 await db.exec(read('./store-category-ownership.sql'));
 await db.exec(read('./catalogue-discovery.sql'));
 console.log('PASS: store-owned categories, assignment authorization, product category guards and safe removal');
 console.log('PASS: anonymous discovery, pagination past 60, scoped search and available variant prices');
 await db.exec(read('./archived-product-delete.sql'));
 await db.exec(read('./category-variant-axes.sql'));
 await db.exec(read('./preconfigured-category-catalogue.sql'));
 console.log('PASS: broad category catalogue, accent-insensitive search, global availability and role boundaries');
 console.log('PASS: fixed categories reject product types; product and category deletion protections hold');
 console.log('PASS: draft, archived and published product deletion, access, stale writes and retry');
 console.log('PASS: versioned consent, private drafts and seller self-publication');
 await db.exec(read('./account-terms.sql'));
 console.log('PASS: account terms are public to read, versioned and accepted per authenticated account');
 await db.exec(read('./admin-detail.sql'));
 console.log('PASS: administrator detail requires MFA, valid pagination and existing identity');
 await db.exec(read('./admin-profile-privacy.sql'));
 console.log('PASS: delegated user detail keeps operational data and withholds contacts, sign-in timestamp and profile photo');
 await db.exec(read('./scheduled-promotions.sql'));
 console.log('PASS: scheduled promotion boundaries, editor retries, public prices, cart and checkout');
 await db.exec(read('./merchant-product-analytics.sql'));
 console.log('PASS: product views, product-level WhatsApp clicks, analytics authorization and reporting periods');
 await db.exec(read('./registration-privacy.sql'));
 console.log('PASS: signup age and versions, immutable proof, export isolation, marketing choices and report validation');
 const tables=await db.query("select count(*)::int as rows from public.kg_stores");
 if(tables.rows[0].rows!==0) throw new Error('Test fixture rollback failed');
 const bucket=await db.query("select public,file_size_limit,allowed_mime_types from storage.buckets where id='kg-product-images'");
 if(bucket.rows[0].public!==false || Number(bucket.rows[0].file_size_limit)!==5242880 || bucket.rows[0].allowed_mime_types.includes('image/svg+xml')) throw new Error('Unsafe bucket config');
 console.log('PASS: fixtures rolled back; private bucket limited to 5 MiB JPEG/PNG/WebP');
} catch(error) {
 console.error('FAIL:',JSON.stringify({message:error.message,code:error.code,where:error.where}));
 process.exitCode=1;
} finally { await db.close(); }
