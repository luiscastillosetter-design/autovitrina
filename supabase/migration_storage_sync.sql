-- Ejecutar en Supabase SQL Editor (después de schema.sql)

-- 1. Bucket público para fotos WebP y videos cortos
insert into storage.buckets (id, name, public)
values ('autovitrina-media', 'autovitrina-media', true)
on conflict (id) do update set public = true;

drop policy if exists "Lectura publica autovitrina-media" on storage.objects;
create policy "Lectura publica autovitrina-media" on storage.objects
  for select using (bucket_id = 'autovitrina-media');

-- 2. PIN de vendedor (verificado solo en servidor con service role)
alter table public.seller_profiles add column if not exists pin text;

-- 3. Agencia por defecto (requerida por la FK de vehicles / seller_profiles)
insert into public.agencies (id, name, slug, city, phone)
values ('agencia-principal-01', 'AutoVitrina Motors Venezuela', 'autovitrina-motors', 'Guanare / Nivel Nacional', '584120000000')
on conflict (id) do nothing;
