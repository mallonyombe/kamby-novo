alter policy kg_store_artwork_read on storage.objects
using (
  bucket_id = 'kg-product-images'
  and exists (
    select 1
    from public.kg_stores s
    where (s.logo_path = storage.objects.name or s.banner_path = storage.objects.name)
      and (
        s.status = 'approved'
        or kg_private.can_manage_store(s.id, false)
        or kg_private.is_admin()
      )
  )
);
