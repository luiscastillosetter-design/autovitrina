-- ============================================================================
-- AUTOVITRINA (VITRINACARS) - ESQUEMA MAESTRO SUPABASE (GUIPORDI SOLUCIONES)
-- ============================================================================

create extension if not exists "uuid-ossp";

-- 1. Tabla de Agencias (Multi-Tenant SaaS)
create table if not exists public.agencies (
  id text primary key,
  name text not null,
  slug text unique not null,
  city text not null default 'Guanare',
  phone text not null,
  verified boolean not null default true,
  bcv_rate numeric(12,2) not null default 65.50,
  financiauto_enabled boolean not null default true,
  default_down_payment_pct integer not null default 50,
  max_installments_months integer not null default 12,
  monthly_interest_rate_pct numeric(5,2) not null default 3.50,
  created_at timestamptz not null default now()
);

-- 2. Tabla de Perfiles de Vendedores y Administradores
create table if not exists public.seller_profiles (
  id text primary key,
  agency_id text not null references public.agencies(id) on delete cascade,
  name text not null,
  slug text not null,
  whatsapp_phone text not null,
  role text not null check (role in ('superadmin', 'agency_admin', 'seller')),
  active boolean not null default true,
  leads_count integer not null default 0,
  created_at timestamptz not null default now()
);

-- 3. Tabla de Vehículos (Soporte Apaisado 16:9 y Vertical 9:16 + Sello Verificado)
create table if not exists public.vehicles (
  id text primary key,
  agency_id text not null references public.agencies(id) on delete cascade,
  title text not null,
  brand text not null,
  model text not null,
  year integer not null,
  price_usd numeric(12,2) not null,
  mileage_km integer not null default 0,
  transmission text not null check (transmission in ('Automatico', 'Sincronico')),
  fuel text not null check (fuel in ('Gasolina', 'Diesel', 'Hibrido', 'Electrico')),
  plate_last4 text not null,
  location text not null,
  description text not null,
  status text not null default 'disponible' check (status in ('disponible', 'en_prueba', 'reservado', 'vendido')),
  is_verified boolean not null default false,
  verification_checklist jsonb not null default '{}'::jsonb,
  accepts_financiauto boolean not null default true,
  min_down_payment_usd numeric(12,2),
  estimated_monthly_usd numeric(12,2),
  primary_orientation text not null default 'landscape' check (primary_orientation in ('landscape', 'portrait')),
  media jsonb not null default '[]'::jsonb,
  created_by_seller_id text not null,
  created_by_seller_name text not null,
  views_count integer not null default 0,
  whatsapp_clicks_count integer not null default 0,
  created_at timestamptz not null default now(),
  unique(agency_id, plate_last4)
);

-- 4. Tabla Testigo de Inventario (Control de Salidas a Test Drive)
create table if not exists public.test_drive_logs (
  id text primary key,
  vehicle_id text not null references public.vehicles(id) on delete cascade,
  vehicle_title text not null,
  seller_id text not null,
  seller_name text not null,
  client_name text not null,
  client_cedula text not null,
  client_phone text not null,
  departure_time timestamptz not null default now(),
  return_time timestamptz,
  status text not null default 'en_curso' check (status in ('en_curso', 'finalizado')),
  notes text
);

-- 5. Tabla de Leads Capturados por el Interceptor de WhatsApp
create table if not exists public.leads (
  id text primary key,
  vehicle_id text not null references public.vehicles(id) on delete cascade,
  vehicle_title text not null,
  vehicle_price_usd numeric(12,2) not null,
  buyer_name text not null,
  buyer_phone text not null,
  wants_financiauto boolean not null default false,
  assigned_seller_id text not null,
  assigned_seller_name text not null,
  ai_temperature text not null default 'caliente' check (ai_temperature in ('caliente', 'tibio', 'frio')),
  status text not null default 'nuevo' check (status in ('nuevo', 'en_seguimiento', 'cita_agendada', 'cerrado', 'descartado')),
  created_at timestamptz not null default now()
);

-- 6. Tabla de Recordatorios Push con IA para Vendedores
create table if not exists public.ai_reminders (
  id text primary key,
  seller_id text not null,
  lead_name text not null,
  vehicle_title text not null,
  note text not null,
  remind_at text not null,
  completed boolean not null default false,
  created_at timestamptz not null default now()
);

-- Habilitar RLS abierto para operación fluida del MVP Multi-Agencia
alter table public.agencies enable row level security;
alter table public.seller_profiles enable row level security;
alter table public.vehicles enable row level security;
alter table public.test_drive_logs enable row level security;
alter table public.leads enable row level security;
alter table public.ai_reminders enable row level security;

create policy "Acceso Publico Agencias" on public.agencies for all using (true) with check (true);
create policy "Acceso Publico Vendedores" on public.seller_profiles for all using (true) with check (true);
create policy "Acceso Publico Vehiculos" on public.vehicles for all using (true) with check (true);
create policy "Acceso Publico TestDrive" on public.test_drive_logs for all using (true) with check (true);
create policy "Acceso Publico Leads" on public.leads for all using (true) with check (true);
create policy "Acceso Publico Recordatorios" on public.ai_reminders for all using (true) with check (true);
