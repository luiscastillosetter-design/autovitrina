-- Financiauto grado notaría: seriales completos + ingreso del fiador + unicidad de referencias
alter table financiauto_contracts
  add column if not exists body_serial text default '',
  add column if not exists engine_serial text default '',
  add column if not exists full_plate text default '',
  add column if not exists gps_imei text default '',
  add column if not exists guarantor_income_usd numeric default 0;

-- Evita referencias de pago duplicadas (insensible a mayúsculas)
create unique index if not exists financiauto_payments_reference_uidx
  on financiauto_payments (lower(trim(reference_code)));
