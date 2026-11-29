-- Editor completo de vehiculos: columnas opcionales
alter table vehicles add column if not exists documents jsonb default '{}'::jsonb;
alter table vehicles add column if not exists air_conditioning text;
