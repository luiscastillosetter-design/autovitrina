import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { getSession, unauthorized, serverError } from '@/lib/serverAuth';

function getAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

const PAYMENT_METHODS = ['Zelle', 'Binance Pay', 'Efectivo USD', 'Transferencia'];

const num = (v: unknown) => (v == null ? 0 : Number(v));

const mapContract = (r: Row) => ({
  id: r.id,
  vehicleId: r.vehicle_id,
  vehicleTitle: r.vehicle_title,
  vehiclePlate: r.vehicle_plate ?? '',
  totalPriceUsd: num(r.total_price_usd),
  downPaymentUsd: num(r.down_payment_usd),
  financedBalanceUsd: num(r.financed_balance_usd),
  months: r.months,
  monthlyInstallmentUsd: num(r.monthly_installment_usd),
  buyerName: r.buyer_name,
  buyerCedula: r.buyer_cedula ?? '',
  buyerPhone: r.buyer_phone ?? '',
  buyerIncomeUsd: num(r.buyer_income_usd),
  guarantorName: r.guarantor_name ?? '',
  guarantorCedula: r.guarantor_cedula ?? '',
  guarantorPhone: r.guarantor_phone ?? '',
  aiRiskVerdict: r.ai_risk_verdict ?? '',
  gpsDeviceId: r.gps_device_id ?? '',
  bodySerial: r.body_serial ?? '',
  engineSerial: r.engine_serial ?? '',
  fullPlate: r.full_plate ?? '',
  gpsImei: r.gps_imei ?? '',
  guarantorIncomeUsd: num(r.guarantor_income_usd),
  gpsStatus: r.gps_status,
  vaultKeyStored: !!r.vault_key_stored,
  vaultTitleStored: !!r.vault_title_stored,
  paidInstallments: r.paid_installments ?? 0,
  investorName: r.investor_name ?? '',
  investorCapitalUsd: num(r.investor_capital_usd),
  investorSharePct: num(r.investor_share_pct),
  status: r.status,
  createdAt: r.created_at,
});

const mapPayment = (r: Row) => ({
  id: r.id,
  contractId: r.contract_id,
  installmentNumber: r.installment_number,
  amountUsd: num(r.amount_usd),
  paymentMethod: r.payment_method ?? '',
  referenceCode: r.reference_code ?? '',
  proofUrl: r.proof_url ?? '',
  status: r.status,
  createdAt: r.created_at,
});

export async function GET(req: Request) {
  if (!getSession(req)) return unauthorized();
  try {
    return await handleGet();
  } catch (e) {
    return serverError('financiauto GET', e);
  }
}

async function handleGet() {
  const db = getAdmin();
  if (!db) {
    return NextResponse.json({ ok: false, error: 'Supabase no configurado.' }, { status: 503 });
  }
  const [c, p] = await Promise.all([
    db.from('financiauto_contracts').select('*').order('created_at', { ascending: false }),
    db.from('financiauto_payments').select('*').order('created_at', { ascending: false }),
  ]);
  if (c.error || p.error) {
    return serverError('financiauto GET', c.error ?? p.error);
  }
  return NextResponse.json({
    ok: true,
    contracts: (c.data ?? []).map(mapContract),
    payments: (p.data ?? []).map(mapPayment),
  });
}

export async function POST(req: Request) {
  if (!getSession(req)) return unauthorized();
  try {
    return await handlePost(req);
  } catch (e) {
    return serverError('financiauto POST', e);
  }
}

async function handlePost(req: Request) {
  const db = getAdmin();
  if (!db) {
    return NextResponse.json({ ok: false, error: 'Supabase no configurado.' }, { status: 503 });
  }
  const body = (await req.json().catch(() => null)) as { action?: string; payload?: Row } | null;
  if (!body?.action || !body.payload) {
    return NextResponse.json({ ok: false, error: 'Petición inválida.' }, { status: 400 });
  }
  const { action, payload: p } = body;
  let error: unknown = null;

  switch (action) {
    case 'create_contract':
      ({ error } = await db.from('financiauto_contracts').upsert({
        id: p.id,
        vehicle_id: p.vehicleId,
        vehicle_title: p.vehicleTitle,
        vehicle_plate: p.vehiclePlate,
        total_price_usd: p.totalPriceUsd,
        down_payment_usd: p.downPaymentUsd,
        financed_balance_usd: p.financedBalanceUsd,
        months: p.months,
        monthly_installment_usd: p.monthlyInstallmentUsd,
        buyer_name: p.buyerName,
        buyer_cedula: p.buyerCedula,
        buyer_phone: p.buyerPhone,
        buyer_income_usd: p.buyerIncomeUsd,
        guarantor_name: p.guarantorName,
        guarantor_cedula: p.guarantorCedula,
        guarantor_phone: p.guarantorPhone,
        ai_risk_verdict: p.aiRiskVerdict,
        gps_device_id: p.gpsDeviceId,
        body_serial: p.bodySerial ?? '',
        engine_serial: p.engineSerial ?? '',
        full_plate: p.fullPlate ?? '',
        gps_imei: p.gpsImei ?? '',
        guarantor_income_usd: p.guarantorIncomeUsd ?? 0,
        gps_status: p.gpsStatus ?? 'activo',
        vault_key_stored: !!p.vaultKeyStored,
        vault_title_stored: !!p.vaultTitleStored,
        paid_installments: p.paidInstallments ?? 0,
        investor_name: p.investorName ?? null,
        investor_capital_usd: p.investorCapitalUsd ?? 0,
        investor_share_pct: p.investorSharePct ?? 0,
        status: p.status ?? 'activo',
      }));
      break;
    case 'toggle_gps': {
      if (p.gpsStatus !== 'activo' && p.gpsStatus !== 'inmovilizado') {
        return NextResponse.json({ ok: false, error: 'Estado GPS inválido.' }, { status: 400 });
      }
      ({ error } = await db
        .from('financiauto_contracts')
        .update({ gps_status: p.gpsStatus })
        .eq('id', p.id));
      break;
    }
    case 'set_vault':
      ({ error } = await db
        .from('financiauto_contracts')
        .update({
          vault_key_stored: !!p.vaultKeyStored,
          vault_title_stored: !!p.vaultTitleStored,
          ...(p.gpsDeviceId !== undefined ? { gps_device_id: p.gpsDeviceId } : {}),
        })
        .eq('id', p.id));
      break;
    case 'set_investor':
      ({ error } = await db
        .from('financiauto_contracts')
        .update({
          investor_name: p.investorName,
          investor_capital_usd: p.investorCapitalUsd,
          investor_share_pct: p.investorSharePct,
        })
        .eq('id', p.id));
      break;
    case 'add_payment': {
      const ref = String(p.referenceCode ?? '').trim();
      if (!ref) {
        return NextResponse.json(
          { ok: false, error: 'El número de referencia es obligatorio.' },
          { status: 400 }
        );
      }
      if (!PAYMENT_METHODS.includes(p.paymentMethod)) {
        return NextResponse.json({ ok: false, error: 'Método de pago inválido.' }, { status: 400 });
      }
      const dup = await db
        .from('financiauto_payments')
        .select('id')
        .ilike('reference_code', ref.replace(/[\\%_]/g, '\\$&'))
        .neq('id', p.id)
        .limit(1);
      if (dup.error) {
        error = dup.error;
        break;
      }
      if ((dup.data ?? []).length > 0) {
        return NextResponse.json(
          { ok: false, error: `La referencia ${ref} ya fue registrada en otra cuota.` },
          { status: 409 }
        );
      }
      const ins = await db.from('financiauto_payments').upsert({
        id: p.id,
        contract_id: p.contractId,
        installment_number: p.installmentNumber,
        amount_usd: p.amountUsd,
        payment_method: p.paymentMethod,
        reference_code: ref,
        proof_url: p.proofUrl || null,
        status: 'confirmado',
      });
      if (ins.error) {
        error = ins.error;
        break;
      }
      ({ error } = await db
        .from('financiauto_contracts')
        .update({ paid_installments: p.installmentNumber })
        .eq('id', p.contractId));
      break;
    }
    default:
      return NextResponse.json({ ok: false, error: 'Acción desconocida.' }, { status: 400 });
  }

  if (error) return serverError('financiauto POST', error);
  return NextResponse.json({ ok: true });
}
