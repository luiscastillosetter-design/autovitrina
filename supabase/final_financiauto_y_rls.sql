-- ============================================================
-- FINAL: Financiauto + blindaje RLS (ejecutar en Supabase SQL Editor)
-- ============================================================

-- Financiauto (FinanciaCars): contratos, pagos e inversores
create table if not exists financiauto_contracts (
  id text primary key,
  vehicle_id text,
  vehicle_title text not null,
  vehicle_plate text,
  total_price_usd numeric(12,2) not null,
  down_payment_usd numeric(12,2) not null,
  financed_balance_usd numeric(12,2) not null,
  months int not null,
  monthly_installment_usd numeric(12,2) not null,
  buyer_name text not null,
  buyer_cedula text,
  buyer_phone text,
  buyer_income_usd numeric(12,2) default 0,
  guarantor_name text,
  guarantor_cedula text,
  guarantor_phone text,
  ai_risk_verdict text,
  gps_device_id text,
  gps_status text not null default 'activo' check (gps_status in ('activo','inmovilizado')),
  vault_key_stored boolean not null default false,
  vault_title_stored boolean not null default false,
  paid_installments int not null default 0,
  investor_name text,
  investor_capital_usd numeric(12,2) default 0,
  investor_share_pct numeric(5,2) default 0,
  status text not null default 'activo',
  created_at timestamptz not null default now()
);

create table if not exists financiauto_payments (
  id text primary key,
  contract_id text not null references financiauto_contracts(id) on delete cascade,
  installment_number int not null,
  amount_usd numeric(12,2) not null,
  payment_method text,
  reference_code text,
  proof_url text,
  status text not null default 'confirmado',
  created_at timestamptz not null default now()
);

create index if not exists idx_fin_payments_contract on financiauto_payments(contract_id);

alter table financiauto_contracts enable row level security;
alter table financiauto_payments enable row level security;
-- Sin políticas públicas: solo accesible vía service role desde /api/financiauto.

-- Contrato activo de ejemplo (Corolla 2014: $11.800, inicial 50%, 12 cuotas)
insert into financiauto_contracts (
  id, vehicle_id, vehicle_title, vehicle_plate, total_price_usd, down_payment_usd,
  financed_balance_usd, months, monthly_installment_usd, buyer_name, buyer_cedula,
  buyer_phone, buyer_income_usd, guarantor_name, guarantor_cedula, guarantor_phone,
  ai_risk_verdict, gps_device_id, gps_status, vault_key_stored, vault_title_stored,
  paid_installments, investor_name, investor_capital_usd, investor_share_pct, status
) values (
  'fin-demo-001', 'veh-01', 'Toyota Corolla XEi 1.8 Automático (2014)', '482A', 11800, 5900,
  5900, 12, 540.00, 'Juan Pérez', 'V-18.245.331',
  '0412-8884422', 1800, 'María Pérez', 'V-9.870.221', '0424-5557788',
  'VERDE Aprobado', 'GPS-TRK-0042', 'activo', true, true,
  3, 'Inversionista Local Demo', 5900, 60, 'activo'
) on conflict (id) do nothing;

insert into financiauto_payments (id, contract_id, installment_number, amount_usd, payment_method, reference_code, status) values
  ('pay-demo-001', 'fin-demo-001', 1, 540, 'Pago Móvil', 'REF-100231', 'confirmado'),
  ('pay-demo-002', 'fin-demo-001', 2, 540, 'Zelle', 'REF-100877', 'confirmado'),
  ('pay-demo-003', 'fin-demo-001', 3, 540, 'Pago Móvil', 'REF-101450', 'confirmado')
on conflict (id) do nothing;

-- ============================================================
-- BLINDAJE RLS: todas las escrituras van por /api/* (service role)
-- ============================================================
alter table public.agencies enable row level security;
alter table public.seller_profiles enable row level security;
alter table public.vehicles enable row level security;
alter table public.test_drive_logs enable row level security;
alter table public.leads enable row level security;
alter table public.ai_reminders enable row level security;
alter table public.financiauto_contracts enable row level security;
alter table public.financiauto_payments enable row level security;

-- Eliminar políticas abiertas anteriores
drop policy if exists "Acceso Publico Agencias" on public.agencies;
drop policy if exists "Acceso Publico Vendedores" on public.seller_profiles;
drop policy if exists "Acceso Publico Vehiculos" on public.vehicles;
drop policy if exists "Acceso Publico TestDrive" on public.test_drive_logs;
drop policy if exists "Acceso Publico Recordatorios" on public.ai_reminders;
drop policy if exists "Acceso Publico Leads" on public.leads;

-- Solo lectura pública en agencies y vehicles
drop policy if exists "Lectura publica agencias" on public.agencies;
create policy "Lectura publica agencias" on public.agencies for select using (true);
drop policy if exists "Lectura publica vehiculos" on public.vehicles;
create policy "Lectura publica vehiculos" on public.vehicles for select using (true);

-- seller_profiles, test_drive_logs, leads, ai_reminders, financiauto_*:
-- sin políticas = denegado para anon/authenticated; service role las omite.
