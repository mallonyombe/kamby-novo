begin;

insert into auth.users(id, email) values
  ('97100000-0000-4000-8000-000000000001', 'store-artwork-owner@example.invalid'),
  ('97100000-0000-4000-8000-000000000004', 'store-artwork-draft@example.invalid');

insert into public.kg_stores(
  id, owner_id, name, slug, whatsapp_e164, location, status, logo_path, banner_path
) values
  (
    '97100000-0000-4000-8000-000000000002',
    '97100000-0000-4000-8000-000000000001',
    'Approved artwork fixture', 'approved-artwork-fixture', '+258841234567', 'Chongoene',
    'draft',
    '97100000-0000-4000-8000-000000000001/97100000-0000-4000-8000-000000000002/97100000-0000-4000-8000-000000000002/logo.webp',
    '97100000-0000-4000-8000-000000000001/97100000-0000-4000-8000-000000000002/97100000-0000-4000-8000-000000000002/banner.webp'
  ),
  (
    '97100000-0000-4000-8000-000000000003',
    '97100000-0000-4000-8000-000000000004',
    'Draft artwork fixture', 'draft-artwork-fixture', '+258851234567', 'Chongoene',
    'draft',
    '97100000-0000-4000-8000-000000000004/97100000-0000-4000-8000-000000000003/97100000-0000-4000-8000-000000000003/logo.webp',
    null
  );

insert into kg_private.store_merchants(store_id, user_id, active)
values (
  '97100000-0000-4000-8000-000000000002',
  '97100000-0000-4000-8000-000000000001',
  true
);
update public.kg_stores
set status = 'approved'
where id = '97100000-0000-4000-8000-000000000002';

insert into storage.objects(bucket_id, name) values
  ('kg-product-images', '97100000-0000-4000-8000-000000000001/97100000-0000-4000-8000-000000000002/97100000-0000-4000-8000-000000000002/logo.webp'),
  ('kg-product-images', '97100000-0000-4000-8000-000000000001/97100000-0000-4000-8000-000000000002/97100000-0000-4000-8000-000000000002/banner.webp'),
  ('kg-product-images', '97100000-0000-4000-8000-000000000004/97100000-0000-4000-8000-000000000003/97100000-0000-4000-8000-000000000003/logo.webp'),
  ('kg-product-images', '97100000-0000-4000-8000-000000000001/97100000-0000-4000-8000-000000000002/97100000-0000-4000-8000-000000000002/unlinked.webp');

set local role anon;
select set_config('request.jwt.claim.sub', '', true);

do $$
begin
  if (select count(*) from storage.objects where bucket_id = 'kg-product-images') <> 2 then
    raise exception 'Anonymous users must only read approved store logo and banner';
  end if;

  if (
    select count(*)
    from storage.objects
    where bucket_id = 'kg-product-images'
      and name in (
        '97100000-0000-4000-8000-000000000001/97100000-0000-4000-8000-000000000002/97100000-0000-4000-8000-000000000002/logo.webp',
        '97100000-0000-4000-8000-000000000001/97100000-0000-4000-8000-000000000002/97100000-0000-4000-8000-000000000002/banner.webp'
      )
  ) <> 2 then
    raise exception 'Approved store logo and banner must be readable anonymously';
  end if;
end;
$$;

rollback;
