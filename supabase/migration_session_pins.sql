-- Opcional: PIN de dueño por agencia y PIN alterno de vendedor (leídos solo en servidor).
alter table public.agencies add column if not exists owner_pin text;
alter table public.seller_profiles add column if not exists pin_code text;
