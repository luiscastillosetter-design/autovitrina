import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import {
  getSession,
  setSessionCookie,
  clearSessionCookie,
  safeEqualStr,
  unauthorized,
  serverError,
  type SessionData,
} from '@/lib/serverAuth';

function getAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

const fmt = (iso?: string | null) =>
  iso
    ? new Date(iso).toLocaleString('es-VE', { dateStyle: 'short', timeStyle: 'short' })
    : undefined;

const mapVehicle = (r: Row) => ({
  id: r.id,
  agencyId: r.agency_id,
  title: r.title,
  brand: r.brand,
  model: r.model,
  year: r.year,
  priceUsd: Number(r.price_usd),
  mileageKm: r.mileage_km,
  transmission: r.transmission,
  fuel: r.fuel,
  plateLast4: r.plate_last4,
  location: r.location,
  description: r.description,
  status: r.status,
  isVerified: r.is_verified,
  verificationChecklist: r.verification_checklist ?? {},
  documents: r.documents ?? undefined,
  airConditioning: r.air_conditioning ?? undefined,
  acceptsFinanciauto: r.accepts_financiauto,
  minDownPaymentUsd: r.min_down_payment_usd != null ? Number(r.min_down_payment_usd) : undefined,
  estimatedMonthlyUsd: r.estimated_monthly_usd != null ? Number(r.estimated_monthly_usd) : undefined,
  primaryOrientation: r.primary_orientation,
  media: r.media ?? [],
  createdBySellerId: r.created_by_seller_id,
  createdBySellerName: r.created_by_seller_name,
  viewsCount: r.views_count,
  whatsappClicksCount: r.whatsapp_clicks_count,
  createdAt: r.created_at,
});

const mapSeller = (r: Row) => ({
  id: r.id,
  agencyId: r.agency_id,
  name: r.name,
  slug: r.slug,
  whatsappPhone: r.whatsapp_phone,
  role: r.role,
  active: r.active,
  leadsCount: r.leads_count,
});

const mapLead = (r: Row) => ({
  id: r.id,
  vehicleId: r.vehicle_id,
  vehicleTitle: r.vehicle_title,
  vehiclePriceUsd: Number(r.vehicle_price_usd),
  buyerName: r.buyer_name,
  buyerPhone: r.buyer_phone,
  wantsFinanciauto: r.wants_financiauto,
  assignedSellerId: r.assigned_seller_id,
  assignedSellerName: r.assigned_seller_name,
  aiTemperature: r.ai_temperature,
  status: r.status,
  createdAt: fmt(r.created_at) ?? '',
});

const mapTestDrive = (r: Row) => ({
  id: r.id,
  vehicleId: r.vehicle_id,
  vehicleTitle: r.vehicle_title,
  sellerId: r.seller_id,
  sellerName: r.seller_name,
  clientName: r.client_name,
  clientCedula: r.client_cedula,
  clientPhone: r.client_phone,
  departureTime: fmt(r.departure_time) ?? '',
  returnTime: fmt(r.return_time),
  status: r.status,
  notes: r.notes ?? undefined,
});

const mapReminder = (r: Row) => ({
  id: r.id,
  sellerId: r.seller_id,
  leadName: r.lead_name,
  vehicleTitle: r.vehicle_title,
  note: r.note,
  remindAt: r.remind_at,
  completed: r.completed,
});

const fail = (message: string, status = 400) =>
  NextResponse.json({ ok: false, error: message }, { status });

const mapAgency = (r: Row) => ({
  id: r.id,
  name: r.name,
  slug: r.slug,
  city: r.city,
  phone: r.phone,
  verified: r.verified,
  financiautoEnabled: r.financiauto_enabled,
  defaultDownPaymentPct: r.default_down_payment_pct,
  maxInstallmentsMonths: r.max_installments_months,
  monthlyInterestRatePct: r.monthly_interest_rate_pct != null ? Number(r.monthly_interest_rate_pct) : undefined,
});

export async function GET(req: Request) {
  const session = getSession(req);
  const action = new URL(req.url).searchParams.get('action');
  if (action === 'session') {
    return NextResponse.json(
      session
        ? {
            ok: true,
            authenticated: true,
            role: session.role,
            seller: session.sellerId
              ? { id: session.sellerId, name: session.sellerName }
              : null,
          }
        : { ok: true, authenticated: false }
    );
  }

  const db = getAdmin();
  if (!db) return fail('Supabase no configurado en el servidor.', 503);

  try {
    const order = { ascending: false } as const;
    const [v, a] = await Promise.all([
      db.from('vehicles').select('*').order('created_at', order),
      db.from('agencies').select('*'),
    ]);
    const baseErr = v.error || a.error;
    if (baseErr) return serverError('GET base', baseErr);

    const out: Row = {
      ok: true,
      authenticated: !!session,
      vehicles: (v.data ?? []).map((row) => {
        const mv = mapVehicle(row);
        // La placa completa solo es visible para usuarios autenticados.
        if (!session && mv.documents?.plateFull) {
          const { plateFull: _pf, ...docs } = mv.documents;
          void _pf;
          mv.documents = docs;
        }
        return mv;
      }),
      agencies: (a.data ?? []).map(mapAgency), // sin owner_pin
    };

    if (session) {
      const [s, l, t, r] = await Promise.all([
        // Nunca se selecciona `pin` ni `pin_code`.
        db
          .from('seller_profiles')
          .select('id, agency_id, name, slug, whatsapp_phone, role, active, leads_count, created_at')
          .order('created_at', order),
        db.from('leads').select('*').order('created_at', order),
        db.from('test_drive_logs').select('*').order('departure_time', order),
        db.from('ai_reminders').select('*').order('created_at', order),
      ]);
      const err = s.error || l.error || t.error || r.error;
      if (err) return serverError('GET privado', err);
      out.sellers = (s.data ?? []).map(mapSeller);
      out.leads = (l.data ?? []).map(mapLead);
      out.testDrives = (t.data ?? []).map(mapTestDrive);
      out.reminders = (r.data ?? []).map(mapReminder);
    }
    return NextResponse.json(out);
  } catch (e) {
    return serverError('GET', e);
  }
}

const PUBLIC_ACTIONS = new Set(['verify_pin', 'increment_view', 'add_lead']);

async function verifyPin(db: ReturnType<typeof getAdmin>, pinRaw: unknown) {
  const pin = String(pinRaw ?? '').trim();
  if (!pin) return null;

  const master = String(process.env.AGENCY_MASTER_PIN || '2026').trim();
  if (safeEqualStr(pin, master)) {
    return { role: 'agency_admin', sellerId: null, sellerName: null } as SessionData;
  }

  // Sin Supabase configurado solo aplica el PIN maestro.
  if (!db) return null;
  try {
    return await verifyPinInDb(db, pin);
  } catch (e) {
    console.error('[api] verify_pin db:', e);
    return null;
  }
}

async function verifyPinInDb(db: NonNullable<ReturnType<typeof getAdmin>>, pin: string) {
  // Columnas opcionales (owner_pin / pin_code): se leen con select('*') y se ignoran si no existen.
  const ag = await db.from('agencies').select('*');
  if (!ag.error) {
    for (const row of ag.data ?? []) {
      if (row.owner_pin && safeEqualStr(pin, String(row.owner_pin))) {
        return { role: 'agency_admin', sellerId: null, sellerName: null } as SessionData;
      }
    }
  } else {
    console.error('[api] verify_pin agencies:', ag.error);
  }

  const sp = await db.from('seller_profiles').select('*').eq('active', true);
  if (sp.error) {
    console.error('[api] verify_pin sellers:', sp.error);
    return null;
  }
  for (const row of sp.data ?? []) {
    const candidates = [row.pin_code, row.pin].filter(Boolean).map(String);
    if (candidates.some((c) => safeEqualStr(pin, c))) {
      return {
        role: row.role === 'agency_admin' ? 'agency_admin' : 'seller',
        sellerId: row.id,
        sellerName: row.name,
      } as SessionData;
    }
  }
  return null;
}

export async function POST(req: Request) {
  const db = getAdmin();

  let body: Row;
  try {
    body = await req.json();
  } catch {
    return fail('JSON inválido.');
  }

  const { action, payload: p = {} } = body as { action?: string; payload?: Row };
  if (!action) return fail('Falta action.');

  if (action === 'logout') {
    const res = NextResponse.json({ ok: true });
    clearSessionCookie(res);
    return res;
  }

  if (action === 'verify_pin') {
    try {
      const found = await verifyPin(db, (p as Row).pin);
      if (!found) return NextResponse.json({ ok: false, error: 'PIN incorrecto' }, { status: 401 });
      const res = NextResponse.json({
        ok: true,
        role: found.role,
        seller: found.sellerId ? { id: found.sellerId, name: found.sellerName } : null,
      });
      setSessionCookie(res, found);
      return res;
    } catch (e) {
      return serverError('POST verify_pin', e);
    }
  }

  if (!PUBLIC_ACTIONS.has(action) && !getSession(req)) return unauthorized();
  if (!db) return fail('Supabase no configurado en el servidor.', 503);

  try {
    return await handleAction(db, action, p);
  } catch (e) {
    return serverError(`POST ${action}`, e);
  }
}

async function handleAction(
  db: NonNullable<ReturnType<typeof getAdmin>>,
  action: string,
  p: Row
): Promise<NextResponse> {
  const done = (error: unknown) =>
    error ? serverError(action, error) : NextResponse.json({ ok: true });

  switch (action) {
    case 'verify_pin': {
      const found = await verifyPin(db, p.pin);
      if (!found) return NextResponse.json({ ok: false, error: 'PIN incorrecto' }, { status: 401 });
      const res = NextResponse.json({
        ok: true,
        role: found.role,
        seller: found.sellerId ? { id: found.sellerId, name: found.sellerName } : null,
      });
      setSessionCookie(res, found);
      return res;
    }

    case 'add_vehicle': {
      const { error } = await db.from('vehicles').upsert({
        id: p.id,
        agency_id: p.agencyId,
        title: p.title,
        brand: p.brand,
        model: p.model,
        year: p.year,
        price_usd: p.priceUsd,
        mileage_km: p.mileageKm,
        transmission: p.transmission,
        fuel: p.fuel,
        plate_last4: p.plateLast4,
        location: p.location,
        description: p.description ?? '',
        status: p.status ?? 'disponible',
        is_verified: p.isVerified ?? false,
        verification_checklist: p.verificationChecklist ?? {},
        accepts_financiauto: p.acceptsFinanciauto ?? false,
        min_down_payment_usd: p.minDownPaymentUsd ?? null,
        estimated_monthly_usd: p.estimatedMonthlyUsd ?? null,
        primary_orientation: p.primaryOrientation ?? 'landscape',
        media: p.media ?? [],
        created_by_seller_id: p.createdBySellerId,
        created_by_seller_name: p.createdBySellerName,
        views_count: p.viewsCount ?? 0,
        whatsapp_clicks_count: p.whatsappClicksCount ?? 0,
      });
      return done(error);
    }

    case 'update_vehicle': {
      const m: Row = {};
      const f = p.fields ?? {};
      if (f.status !== undefined) m.status = f.status;
      if (f.priceUsd !== undefined) m.price_usd = f.priceUsd;
      if (f.title !== undefined) m.title = f.title;
      if (f.brand !== undefined) m.brand = f.brand;
      if (f.model !== undefined) m.model = f.model;
      if (f.year !== undefined) m.year = f.year;
      if (f.transmission !== undefined) m.transmission = f.transmission;
      if (f.fuel !== undefined) m.fuel = f.fuel;
      if (f.plateLast4 !== undefined) m.plate_last4 = f.plateLast4;
      if (f.description !== undefined) m.description = f.description;
      if (f.mileageKm !== undefined) m.mileage_km = f.mileageKm;
      if (f.isVerified !== undefined) m.is_verified = f.isVerified;
      if (f.verificationChecklist !== undefined) m.verification_checklist = f.verificationChecklist;
      if (f.media !== undefined) m.media = f.media;
      if (f.acceptsFinanciauto !== undefined) m.accepts_financiauto = Boolean(f.acceptsFinanciauto);
      if (f.minDownPaymentUsd !== undefined) m.min_down_payment_usd = f.minDownPaymentUsd;
      if (f.estimatedMonthlyUsd !== undefined) m.estimated_monthly_usd = f.estimatedMonthlyUsd;
      // Columnas opcionales: si aún no existen en Supabase, se reintenta sin ellas.
      const optional: Row = {};
      if (f.documents !== undefined) optional.documents = f.documents;
      if (f.airConditioning !== undefined) optional.air_conditioning = f.airConditioning;
      if (!p.id || Object.keys(m).length + Object.keys(optional).length === 0) {
        return fail('Datos de actualización inválidos.');
      }
      let { error } = await db
        .from('vehicles')
        .update({ ...m, ...optional })
        .eq('id', p.id);
      if (error && Object.keys(optional).length > 0 && Object.keys(m).length > 0) {
        console.error('[api] update_vehicle sin columnas opcionales:', error.message);
        ({ error } = await db.from('vehicles').update(m).eq('id', p.id));
      }
      return done(error);
    }

    case 'toggle_financiauto_agency': {
      const q = db.from('agencies').update({ financiauto_enabled: Boolean(p.enabled) });
      const { error } = p.agencyId ? await q.eq('id', p.agencyId) : await q.neq('id', '');
      return done(error);
    }

    case 'delete_vehicle': {
      if (!p.id) return fail('Falta id.');
      const { error } = await db.from('vehicles').delete().eq('id', p.id);
      return done(error);
    }

    case 'increment_view': {
      if (!p.id) return fail('Falta id.');
      const { data, error: e1 } = await db
        .from('vehicles')
        .select('views_count')
        .eq('id', p.id)
        .single();
      if (e1) return serverError(action, e1);
      const { error } = await db
        .from('vehicles')
        .update({ views_count: (data?.views_count ?? 0) + 1 })
        .eq('id', p.id);
      return done(error);
    }

    case 'add_lead': {
      const { error } = await db.from('leads').upsert({
        id: p.id,
        vehicle_id: p.vehicleId,
        vehicle_title: p.vehicleTitle,
        vehicle_price_usd: p.vehiclePriceUsd,
        buyer_name: p.buyerName,
        buyer_phone: p.buyerPhone,
        wants_financiauto: p.wantsFinanciauto ?? false,
        assigned_seller_id: p.assignedSellerId,
        assigned_seller_name: p.assignedSellerName,
        ai_temperature: p.aiTemperature ?? 'tibio',
        status: p.status ?? 'nuevo',
      });
      if (error) return serverError(action, error);
      // Contador de clics WhatsApp (mejor esfuerzo, no bloquea el lead).
      const { data: veh } = await db
        .from('vehicles')
        .select('whatsapp_clicks_count')
        .eq('id', p.vehicleId)
        .single();
      if (veh) {
        await db
          .from('vehicles')
          .update({ whatsapp_clicks_count: (veh.whatsapp_clicks_count ?? 0) + 1 })
          .eq('id', p.vehicleId);
      }
      return NextResponse.json({ ok: true });
    }

    case 'start_test_drive': {
      const { error } = await db.from('test_drive_logs').upsert({
        id: p.id,
        vehicle_id: p.vehicleId,
        vehicle_title: p.vehicleTitle,
        seller_id: p.sellerId,
        seller_name: p.sellerName,
        client_name: p.clientName,
        client_cedula: p.clientCedula,
        client_phone: p.clientPhone,
        status: 'en_curso',
        notes: p.notes ?? null,
      });
      if (error) return serverError(action, error);
      await db.from('vehicles').update({ status: 'en_prueba' }).eq('id', p.vehicleId);
      return NextResponse.json({ ok: true });
    }

    case 'finish_test_drive': {
      if (!p.id) return fail('Falta id.');
      const { data, error } = await db
        .from('test_drive_logs')
        .update({ status: 'finalizado', return_time: new Date().toISOString() })
        .eq('id', p.id)
        .select('vehicle_id')
        .single();
      if (error) return serverError(action, error);
      if (data?.vehicle_id) {
        await db.from('vehicles').update({ status: 'disponible' }).eq('id', data.vehicle_id);
      }
      return NextResponse.json({ ok: true });
    }

    case 'add_seller': {
      const { error } = await db.from('seller_profiles').upsert({
        id: p.id,
        agency_id: p.agencyId,
        name: p.name,
        slug: p.slug,
        whatsapp_phone: p.whatsappPhone,
        role: p.role ?? 'seller',
        active: p.active ?? true,
        leads_count: p.leadsCount ?? 0,
        ...(p.pin ? { pin: String(p.pin) } : {}),
      });
      return done(error);
    }

    case 'update_seller': {
      if (!p.id) return fail('Falta id.');
      const m: Row = {};
      if (p.name !== undefined) m.name = String(p.name);
      if (p.slug !== undefined) m.slug = String(p.slug);
      if (p.whatsappPhone !== undefined) m.whatsapp_phone = String(p.whatsappPhone);
      if (p.pin) m.pin = String(p.pin);
      if (Object.keys(m).length === 0) return fail('Datos de actualización inválidos.');
      const { error } = await db.from('seller_profiles').update(m).eq('id', p.id);
      return done(error);
    }

    case 'delete_seller': {
      if (!p.id) return fail('Falta id.');
      const { error } = await db.from('seller_profiles').delete().eq('id', p.id);
      return done(error);
    }

    case 'add_reminder': {
      const { error } = await db.from('ai_reminders').upsert({
        id: p.id,
        seller_id: p.sellerId,
        lead_name: p.leadName,
        vehicle_title: p.vehicleTitle,
        note: p.note,
        remind_at: p.remindAt,
        completed: p.completed ?? false,
      });
      return done(error);
    }

    case 'toggle_reminder': {
      if (!p.id) return fail('Falta id.');
      const { error } = await db
        .from('ai_reminders')
        .update({ completed: Boolean(p.completed) })
        .eq('id', p.id);
      return done(error);
    }

    default:
      return fail('Acción desconocida.');
  }
}
