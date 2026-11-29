'use client';

import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { useAutoVitrina } from '@/lib/store';
import { siteConfig } from '@/config/site';
import {
  ShieldCheck,
  Printer,
  KeyRound,
  FileText,
  Users,
  Wallet,
  Gauge,
  Power,
  CheckCircle2,
} from 'lucide-react';

/* ----------------------------- Tipos ----------------------------- */
interface Contract {
  id: string;
  vehicleId: string;
  vehicleTitle: string;
  vehiclePlate: string;
  totalPriceUsd: number;
  downPaymentUsd: number;
  financedBalanceUsd: number;
  months: number;
  monthlyInstallmentUsd: number;
  buyerName: string;
  buyerCedula: string;
  buyerPhone: string;
  buyerIncomeUsd: number;
  guarantorName: string;
  guarantorCedula: string;
  guarantorPhone: string;
  aiRiskVerdict: string;
  gpsDeviceId: string;
  bodySerial: string;
  engineSerial: string;
  fullPlate: string;
  gpsImei: string;
  guarantorIncomeUsd: number;
  gpsStatus: 'activo' | 'inmovilizado';
  vaultKeyStored: boolean;
  vaultTitleStored: boolean;
  paidInstallments: number;
  investorName: string;
  investorCapitalUsd: number;
  investorSharePct: number;
  status: string;
  createdAt: string;
}

interface Payment {
  id: string;
  contractId: string;
  installmentNumber: number;
  amountUsd: number;
  paymentMethod: string;
  referenceCode: string;
  proofUrl: string;
  status: string;
  createdAt: string;
}

interface OutboxItem {
  action: string;
  payload: Record<string, unknown>;
}

type InnerTab = 'evaluador' | 'legal' | 'torre' | 'inversores';

/* ------------------------- Persistencia local ------------------------- */
const API = '/api/financiauto';
const CACHE_KEY = 'financiauto_cache_v1';
const OUTBOX_KEY = 'financiauto_outbox_v1';
const PAY_METHODS = ['Zelle', 'Binance Pay', 'Efectivo USD', 'Transferencia'];

const readOutbox = (): OutboxItem[] => {
  try {
    return JSON.parse(localStorage.getItem(OUTBOX_KEY) || '[]');
  } catch {
    return [];
  }
};
const writeOutbox = (items: OutboxItem[]) => {
  try {
    localStorage.setItem(OUTBOX_KEY, JSON.stringify(items));
  } catch {
    /* almacenamiento lleno */
  }
};

/* ------------------------------ Utilidades ------------------------------ */
const usd = (n: number) =>
  `$${(Number.isFinite(n) ? n : 0).toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const calcInstallment = (principal: number, months: number, monthlyRatePct: number) => {
  if (principal <= 0 || months <= 0) return 0;
  const r = monthlyRatePct / 100;
  const pmt = r > 0 ? (principal * r) / (1 - Math.pow(1 + r, -months)) : principal / months;
  return Math.round(pmt * 100) / 100;
};

type Verdict = { label: string; color: string; ratio: number; note: string };

const evaluateRisk = (installment: number, income: number, hasGuarantor: boolean): Verdict => {
  const ratio = income > 0 ? (installment / income) * 100 : 999;
  let label = 'ROJO Alto Riesgo';
  let color = 'rose';
  let note = 'La cuota supera el 45% del ingreso mensual declarado.';
  if (ratio <= 30) {
    label = 'VERDE Aprobado';
    color = 'emerald';
    note = 'Cuota ≤ 30% del ingreso: capacidad de pago sólida.';
    if (!hasGuarantor) {
      label = 'AMARILLO Condicionado';
      color = 'amber';
      note = 'Ratio sano, pero se exige Fiador Solidario para aprobar.';
    }
  } else if (ratio <= 45) {
    label = 'AMARILLO Condicionado';
    color = 'amber';
    note = 'Cuota entre 30% y 45% del ingreso: requiere Fiador Solidario y GPS activo.';
  }
  return { label, color, ratio, note };
};

const colorClasses: Record<string, string> = {
  emerald: 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300',
  amber: 'bg-amber-500/15 border-amber-500/40 text-amber-300',
  rose: 'bg-rose-500/15 border-rose-500/40 text-rose-300',
};

const inputCls =
  'w-full bg-slate-950 border border-slate-800 rounded-xl px-3 py-2.5 text-sm text-white outline-none focus:border-amber-400';
const labelCls = 'text-[11px] font-bold text-slate-400 mb-1 block';
const cardCls = 'bg-slate-900 border border-slate-800 rounded-2xl p-4';

/* ============================== COMPONENTE ============================== */
export default function FinanciautoSuite() {
  const { vehicles } = useAutoVitrina();
  const [tab, setTab] = useState<InnerTab>('evaluador');
  const [contracts, setContracts] = useState<Contract[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [online, setOnline] = useState<boolean | null>(null);
  const [selectedId, setSelectedId] = useState<string>('');

  /* ---- Sincronización Offline-First ---- */
  useEffect(() => {
    try {
      const saved = localStorage.getItem(CACHE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.contracts?.length) setContracts(parsed.contracts);
        if (parsed.payments) setPayments(parsed.payments);
      }
    } catch {
      /* caché corrupta: se ignora */
    } finally {
      setHydrated(true);
    }
  }, []);

  const flushing = useRef(false);
  const flushOutbox = useCallback(async () => {
    if (flushing.current) return;
    flushing.current = true;
    try {
      let queue = readOutbox();
      while (queue.length > 0) {
        try {
          const res = await fetch(API, {
            method: 'POST',
            credentials: 'include',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(queue[0]),
          });
          if (res.status >= 500) break; // se reintenta luego
        } catch {
          break;
        }
        queue = queue.slice(1);
        writeOutbox(queue);
      }
    } finally {
      flushing.current = false;
    }
  }, []);

  const send = useCallback(
    (action: string, payload: Record<string, unknown>) => {
      writeOutbox([...readOutbox(), { action, payload }]);
      void flushOutbox();
    },
    [flushOutbox]
  );

  const refresh = useCallback(async () => {
    await flushOutbox();
    if (readOutbox().length > 0) return;
    try {
      const res = await fetch(API, { cache: 'no-store', credentials: 'include' });
      if (!res.ok) {
        setOnline(false);
        return;
      }
      const data = await res.json();
      setOnline(true);
      if (!data?.ok) return;
      setContracts(data.contracts ?? []);
      setPayments(data.payments ?? []);
    } catch {
      setOnline(false);
    }
  }, [flushOutbox]);

  useEffect(() => {
    if (!hydrated) return;
    void refresh();
    const timer = setInterval(() => void refresh(), 30000);
    const onOnline = () => void refresh();
    window.addEventListener('online', onOnline);
    return () => {
      clearInterval(timer);
      window.removeEventListener('online', onOnline);
    };
  }, [hydrated, refresh]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ contracts, payments }));
    } catch {
      /* ignorar */
    }
  }, [contracts, payments, hydrated]);

  /* ---- Acciones ---- */
  const createContract = (c: Contract) => {
    setContracts((prev) => [c, ...prev.filter((x) => x.id !== c.id)]);
    setSelectedId(c.id);
    send('create_contract', { ...c });
  };

  const toggleGps = (c: Contract) => {
    const next = c.gpsStatus === 'activo' ? 'inmovilizado' : 'activo';
    setContracts((prev) => prev.map((x) => (x.id === c.id ? { ...x, gpsStatus: next } : x)));
    send('toggle_gps', { id: c.id, gpsStatus: next });
  };

  const setVault = (c: Contract, patch: Partial<Contract>) => {
    const merged = { ...c, ...patch };
    setContracts((prev) => prev.map((x) => (x.id === c.id ? merged : x)));
    send('set_vault', {
      id: c.id,
      vaultKeyStored: merged.vaultKeyStored,
      vaultTitleStored: merged.vaultTitleStored,
      gpsDeviceId: merged.gpsDeviceId,
    });
  };

  const setInvestor = (c: Contract, name: string, capital: number, pct: number) => {
    setContracts((prev) =>
      prev.map((x) =>
        x.id === c.id
          ? { ...x, investorName: name, investorCapitalUsd: capital, investorSharePct: pct }
          : x
      )
    );
    send('set_investor', {
      id: c.id,
      investorName: name,
      investorCapitalUsd: capital,
      investorSharePct: pct,
    });
  };

  const addPayment = async (p: Payment): Promise<{ ok: boolean; error?: string }> => {
    const refKey = p.referenceCode.trim().toLowerCase();
    if (!refKey) return { ok: false, error: 'El número de referencia es obligatorio.' };
    if (payments.some((x) => x.referenceCode.trim().toLowerCase() === refKey)) {
      return { ok: false, error: `La referencia ${p.referenceCode} ya fue registrada en otra cuota.` };
    }
    // Validación contra el servidor antes de confirmar el abono
    let queued = false;
    try {
      const res = await fetch(API, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'add_payment', payload: { ...p } }),
      });
      if (res.status === 409 || res.status === 400) {
        const data = await res.json().catch(() => null);
        return { ok: false, error: data?.error ?? 'Pago rechazado por el servidor.' };
      }
      if (!res.ok) queued = true;
    } catch {
      queued = true; // sin señal: se encola y se valida al sincronizar
    }
    if (queued) send('add_payment', { ...p });
    setPayments((prev) => [p, ...prev]);
    setContracts((prev) =>
      prev.map((x) =>
        x.id === p.contractId
          ? {
              ...x,
              paidInstallments: p.installmentNumber,
              status: p.installmentNumber >= x.months ? 'liquidado' : x.status,
            }
          : x
      )
    );
    return { ok: true };
  };

  const selected = contracts.find((c) => c.id === selectedId) ?? contracts[0];

  const tabs: { id: InnerTab; label: string; icon: React.ReactNode }[] = [
    { id: 'evaluador', label: '1) Evaluador IA + Fiador', icon: <ShieldCheck className="w-4 h-4" /> },
    { id: 'legal', label: '2) Legal Triple Blindaje', icon: <FileText className="w-4 h-4" /> },
    { id: 'torre', label: '3) Torre GPS y Cobranza', icon: <Gauge className="w-4 h-4" /> },
    { id: 'inversores', label: '4) Inversores', icon: <Users className="w-4 h-4" /> },
  ];

  return (
    <section className="w-full max-w-[1600px] mx-auto px-4 md:px-12 lg:px-16 py-5 pb-28 md:pb-10 space-y-4 text-white">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <div>
          <h1 className="text-xl md:text-2xl font-black">
            Financi<span className="text-amber-400">auto</span> • FinanciaCars
          </h1>
          <p className="text-xs text-slate-400">
            Reserva de dominio, GPS cortacorriente, bóveda y cobranza.
          </p>
        </div>
        <span
          className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${
            online
              ? 'text-emerald-300 border-emerald-500/40 bg-emerald-500/10'
              : 'text-slate-300 border-slate-700 bg-slate-900'
          }`}
        >
          {online ? 'Sincronizado con servidor' : 'Modo Offline (caché local)'}
        </span>
      </div>

      <div className="flex gap-1.5 overflow-x-auto bg-slate-900 p-1.5 rounded-2xl border border-slate-800 print:hidden">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer transition ${
              tab === t.id ? 'bg-amber-400 text-slate-950' : 'text-slate-300 hover:text-white'
            }`}
          >
            {t.icon}
            {t.label}
          </button>
        ))}
      </div>

      {tab !== 'evaluador' && contracts.length > 0 && (
        <div className="print:hidden max-w-xl">
          <label className={labelCls}>Contrato seleccionado</label>
          <select
            value={selected?.id ?? ''}
            onChange={(e) => setSelectedId(e.target.value)}
            className={inputCls}
          >
            {contracts.map((c) => (
              <option key={c.id} value={c.id}>
                {c.buyerName} — {c.vehicleTitle}
              </option>
            ))}
          </select>
        </div>
      )}

      {tab === 'evaluador' && (
        <Evaluador vehicles={vehicles} onCreate={createContract} onCreated={() => setTab('legal')} />
      )}
      {tab === 'legal' && selected && <LegalDocs c={selected} />}
      {tab === 'torre' && (
        <Torre
          contracts={contracts}
          payments={payments}
          onToggleGps={toggleGps}
          onVault={setVault}
          onPay={addPayment}
        />
      )}
      {tab === 'inversores' && selected && <Inversores c={selected} onSave={setInvestor} />}
      {tab !== 'evaluador' && !selected && (
        <p className="text-sm text-slate-400">No hay expedientes activos registrados todavía</p>
      )}
    </section>
  );
}

/* ====================== 1) EVALUADOR IA + FIADOR ====================== */
function Evaluador({
  vehicles,
  onCreate,
  onCreated,
}: {
  vehicles: ReturnType<typeof useAutoVitrina>['vehicles'];
  onCreate: (c: Contract) => void;
  onCreated: () => void;
}) {
  const candidates = vehicles.filter((v) => v.status !== 'vendido');
  const [vehicleId, setVehicleId] = useState('');
  const [downPct, setDownPct] = useState(50);
  const [months, setMonths] = useState(12);
  const [buyer, setBuyer] = useState({ name: '', cedula: '', phone: '', income: '' });
  const [guar, setGuar] = useState({ name: '', cedula: '', phone: '' });
  const [msg, setMsg] = useState('');
  const [guarIncome, setGuarIncome] = useState('');
  const [legal, setLegal] = useState({ bodySerial: '', engineSerial: '', fullPlate: '', gpsImei: '' });
  const [ai, setAi] = useState<{ sig: string; verdict: string; analysis: string; provider: string } | null>(null);
  const [analyzing, setAnalyzing] = useState(false);

  const vehicle = candidates.find((v) => v.id === vehicleId) ?? candidates[0];
  const price = vehicle?.priceUsd ?? 0;
  const down = Math.round(price * (downPct / 100) * 100) / 100;
  const financed = Math.round((price - down) * 100) / 100;
  const installment = calcInstallment(
    financed,
    months,
    siteConfig.defaultAgency.monthlyInterestRatePct ?? 0
  );
  const income = Number(buyer.income) || 0;
  const hasGuar = !!(guar.name.trim() && guar.cedula.trim() && guar.phone.trim());
  const gIncome = Number(guarIncome) || 0;
  const sig = `${installment}|${income}|${hasGuar}|${gIncome}|${financed}|${months}`;
  const localVerdict = useMemo(
    () => evaluateRisk(installment, income, hasGuar),
    [installment, income, hasGuar]
  );
  // Si hay dictamen de IA vigente para estos datos, prevalece sobre el cálculo local
  const verdict: Verdict = useMemo(() => {
    if (!ai || ai.sig !== sig) return localVerdict;
    const map: Record<string, { label: string; color: string }> = {
      VERDE: { label: 'VERDE Aprobado', color: 'emerald' },
      AMARILLO: { label: 'AMARILLO Condicionado', color: 'amber' },
      ROJO: { label: 'ROJO Alto Riesgo', color: 'rose' },
    };
    return { ...localVerdict, ...map[ai.verdict], note: ai.analysis };
  }, [ai, sig, localVerdict]);

  const analyze = async (): Promise<typeof ai> => {
    if (income <= 0 || installment <= 0) {
      setMsg('Indica el ingreso mensual para analizar con IA.');
      return null;
    }
    setAnalyzing(true);
    try {
      const res = await fetch('/api/ai', {
        credentials: 'include',
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'credit_scoring',
          income,
          monthlyInstallmentUsd: installment,
          financedUsd: financed,
          months,
          hasGuarantor: hasGuar,
          guarantorIncomeUsd: gIncome,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.ok) throw new Error('fail');
      const result = { sig, verdict: data.verdict, analysis: data.analysis, provider: data.provider };
      setAi(result);
      setMsg('');
      return result;
    } catch {
      setMsg('No se pudo contactar al analista IA; se usa el cálculo local.');
      return null;
    } finally {
      setAnalyzing(false);
    }
  };

  const approve = async () => {
    if (!vehicle) return setMsg('Selecciona un vehículo.');
    if (!buyer.name.trim() || !buyer.cedula.trim() || !buyer.phone.trim() || income <= 0) {
      return setMsg('Completa los datos del comprador (incluye ingreso mensual).');
    }
    if (
      !legal.bodySerial.trim() ||
      !legal.engineSerial.trim() ||
      !legal.fullPlate.trim() ||
      !legal.gpsImei.trim()
    ) {
      return setMsg('Completa Serial de Carrocería, Serial de Motor, Placa completa e IMEI del GPS.');
    }
    const fresh = ai && ai.sig === sig ? ai : await analyze();
    if (fresh?.verdict === 'ROJO' || (!fresh && verdict.color === 'rose')) {
      return setMsg('Dictamen ROJO: ajusta inicial/cuotas o ingreso antes de aprobar.');
    }
    if (!hasGuar) return setMsg('Se requiere Fiador Solidario completo para formalizar.');
    onCreate({
      id: `fin-${Date.now()}`,
      vehicleId: vehicle.id,
      vehicleTitle: `${vehicle.title} (${vehicle.year})`,
      vehiclePlate: vehicle.plateLast4,
      totalPriceUsd: price,
      downPaymentUsd: down,
      financedBalanceUsd: financed,
      months,
      monthlyInstallmentUsd: installment,
      buyerName: buyer.name.trim(),
      buyerCedula: buyer.cedula.trim(),
      buyerPhone: buyer.phone.trim(),
      buyerIncomeUsd: income,
      guarantorName: guar.name.trim(),
      guarantorCedula: guar.cedula.trim(),
      guarantorPhone: guar.phone.trim(),
      aiRiskVerdict: fresh
        ? { VERDE: 'VERDE Aprobado', AMARILLO: 'AMARILLO Condicionado', ROJO: 'ROJO Alto Riesgo' }[
            fresh.verdict
          ] ?? verdict.label
        : verdict.label,
      gpsDeviceId: legal.gpsImei.trim(),
      bodySerial: legal.bodySerial.trim().toUpperCase(),
      engineSerial: legal.engineSerial.trim().toUpperCase(),
      fullPlate: legal.fullPlate.trim().toUpperCase(),
      gpsImei: legal.gpsImei.trim(),
      guarantorIncomeUsd: gIncome,
      gpsStatus: 'activo',
      vaultKeyStored: false,
      vaultTitleStored: false,
      paidInstallments: 0,
      investorName: '',
      investorCapitalUsd: 0,
      investorSharePct: 0,
      status: 'activo',
      createdAt: new Date().toISOString(),
    });
    setMsg('');
    onCreated();
  };

  return (
    <div className="grid lg:grid-cols-2 gap-4">
      <div className={`${cardCls} space-y-3`}>
        <h2 className="font-extrabold text-sm text-amber-400">Vehículo y condiciones</h2>
        <div>
          <label className={labelCls}>Vehículo</label>
          <select
            className={inputCls}
            value={vehicle?.id ?? ''}
            onChange={(e) => setVehicleId(e.target.value)}
          >
            {candidates.map((v) => (
              <option key={v.id} value={v.id}>
                {v.title} ({v.year}) — {usd(v.priceUsd)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelCls}>
            Inicial: {downPct}% = {usd(down)}
          </label>
          <input
            type="range"
            min={40}
            max={70}
            step={5}
            value={downPct}
            onChange={(e) => setDownPct(Number(e.target.value))}
            className="w-full accent-amber-400"
          />
        </div>
        <div>
          <label className={labelCls}>Cuotas mensuales</label>
          <div className="grid grid-cols-4 gap-2">
            {[6, 9, 12, 18].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMonths(m)}
                className={`py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
                  months === m ? 'bg-amber-400 text-slate-950' : 'bg-slate-950 text-slate-300'
                }`}
              >
                {m} meses
              </button>
            ))}
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="bg-slate-950 rounded-xl p-2">
            <p className="text-[10px] text-slate-400">Saldo financiado</p>
            <p className="font-black text-sm">{usd(financed)}</p>
          </div>
          <div className="bg-slate-950 rounded-xl p-2">
            <p className="text-[10px] text-slate-400">Cuota mensual</p>
            <p className="font-black text-sm text-amber-400">{usd(installment)}</p>
          </div>
          <div className="bg-slate-950 rounded-xl p-2">
            <p className="text-[10px] text-slate-400">Precio total</p>
            <p className="font-black text-sm">{usd(price)}</p>
          </div>
        </div>
      </div>

      <div className={`${cardCls} space-y-3`}>
        <h2 className="font-extrabold text-sm text-amber-400">Comprador</h2>
        <div className="grid sm:grid-cols-2 gap-2">
          <input className={inputCls} placeholder="Nombre completo" value={buyer.name}
            onChange={(e) => setBuyer({ ...buyer, name: e.target.value })} />
          <input className={inputCls} placeholder="Cédula (V-00.000.000)" value={buyer.cedula}
            onChange={(e) => setBuyer({ ...buyer, cedula: e.target.value })} />
          <input className={inputCls} placeholder="Teléfono" value={buyer.phone}
            onChange={(e) => setBuyer({ ...buyer, phone: e.target.value })} />
          <input className={inputCls} placeholder="Ingreso mensual (USD)" inputMode="decimal"
            value={buyer.income}
            onChange={(e) => setBuyer({ ...buyer, income: e.target.value })} />
        </div>
        <h2 className="font-extrabold text-sm text-amber-400 pt-1">Fiador Solidario</h2>
        <div className="grid sm:grid-cols-3 gap-2">
          <input className={inputCls} placeholder="Nombre" value={guar.name}
            onChange={(e) => setGuar({ ...guar, name: e.target.value })} />
          <input className={inputCls} placeholder="Cédula" value={guar.cedula}
            onChange={(e) => setGuar({ ...guar, cedula: e.target.value })} />
          <input className={inputCls} placeholder="Teléfono" value={guar.phone}
            onChange={(e) => setGuar({ ...guar, phone: e.target.value })} />
        </div>

        <input className={inputCls} placeholder="Ingreso mensual del fiador (USD, opcional)" inputMode="decimal"
          value={guarIncome} onChange={(e) => setGuarIncome(e.target.value)} />

        <h2 className="font-extrabold text-sm text-amber-400 pt-1">Datos del bien (contrato notarial)</h2>
        <div className="grid sm:grid-cols-2 gap-2">
          <input className={inputCls} placeholder="Serial de Carrocería" value={legal.bodySerial}
            onChange={(e) => setLegal({ ...legal, bodySerial: e.target.value })} />
          <input className={inputCls} placeholder="Serial de Motor" value={legal.engineSerial}
            onChange={(e) => setLegal({ ...legal, engineSerial: e.target.value })} />
          <input className={inputCls} placeholder="Placa completa (AB123CD)" value={legal.fullPlate}
            onChange={(e) => setLegal({ ...legal, fullPlate: e.target.value })} />
          <input className={inputCls} placeholder="IMEI / Serial del GPS" value={legal.gpsImei}
            onChange={(e) => setLegal({ ...legal, gpsImei: e.target.value })} />
        </div>

        <div className={`border rounded-xl p-3 ${colorClasses[verdict.color]}`}>
          <p className="font-black text-sm">
            🚦 {verdict.label}
            {ai && ai.sig === sig && (
              <span className="ml-2 text-[10px] font-bold opacity-80">
                IA ({ai.provider})
              </span>
            )}
          </p>
          <p className="text-xs mt-0.5">
            Ratio cuota/ingreso: {income > 0 ? `${verdict.ratio.toFixed(1)}%` : 'sin ingreso declarado'}
          </p>
          <p className="text-[11px] mt-0.5 opacity-90">{verdict.note}</p>
        </div>
        <button
          type="button"
          onClick={() => void analyze()}
          disabled={analyzing}
          className="w-full bg-slate-800 hover:bg-slate-700 disabled:opacity-60 text-amber-300 font-extrabold text-xs py-2.5 rounded-xl cursor-pointer"
        >
          {analyzing ? 'Analizando riesgo...' : '🤖 Evaluar riesgo con IA'}
        </button>

        {msg && <p className="text-xs text-rose-400">{msg}</p>}
        <button
          type="button"
          onClick={() => void approve()}
          disabled={analyzing}
          className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm py-3 rounded-xl cursor-pointer"
        >
          Aprobar y crear Contrato Activo (1 clic)
        </button>
      </div>
    </div>
  );
}

/* ====================== 2) LEGAL TRIPLE BLINDAJE ====================== */
function LegalDocs({ c }: { c: Contract }) {
  const now = new Date();
  const fechaLarga = now.toLocaleDateString('es-VE', { day: 'numeric', month: 'long', year: 'numeric' });
  const [hora, setHora] = useState(
    now.toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' })
  );
  const { vehicles } = useAutoVitrina();
  const veh = vehicles.find((v) => v.id === c.vehicleId);
  const [km, setKm] = useState(String(veh?.mileageKm ?? ''));
  const agency = siteConfig.defaultAgency.name;
  const ciudad = veh?.location ?? 'Guanare, estado Portuguesa';
  const plate = c.fullPlate || `*${c.vehiclePlate}`;

  const docCls =
    'bg-white text-slate-900 rounded-xl p-6 md:p-10 text-[13px] leading-relaxed space-y-3 print:rounded-none print:p-0 print:break-after-page';
  const h = 'text-center font-black text-base uppercase';

  return (
    <div className="space-y-4">
      <style>{`@page{size:letter;margin:1.5cm}@media print{html,body{background:#fff!important;color:#000!important}body *{visibility:hidden!important}#fin-print,#fin-print *{visibility:visible!important;color:#000!important;background:#fff!important}#fin-print{position:absolute;left:0;top:0;width:100%}#fin-print article{font-size:11pt;line-height:1.45;box-shadow:none!important;border:0!important}#fin-print .sig-row{break-inside:avoid}}`}</style>
      <div className="print:hidden flex flex-wrap items-end gap-3">
        <div>
          <label className={labelCls}>Hora de entrega</label>
          <input className={inputCls} value={hora} onChange={(e) => setHora(e.target.value)} />
        </div>
        <div>
          <label className={labelCls}>Kilometraje de entrega</label>
          <input
            className={inputCls}
            value={km}
            onChange={(e) => setKm(e.target.value)}
            inputMode="numeric"
          />
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm px-4 py-2.5 rounded-xl flex items-center gap-2 cursor-pointer"
        >
          <Printer className="w-4 h-4" /> Imprimir / Guardar PDF Expediente
        </button>
      </div>

      <div id="fin-print" className="space-y-4">
        {/* A) CONTRATO */}
        <article className={docCls}>
          <h2 className={h}>A) Contrato de Venta con Reserva de Dominio</h2>
          <p>
            Entre <b>{agency}</b>, en lo adelante &quot;EL VENDEDOR&quot;, y el ciudadano{' '}
            <b>{c.buyerName}</b>, titular de la cédula de identidad <b>{c.buyerCedula}</b>, teléfono{' '}
            {c.buyerPhone}, en lo adelante &quot;EL COMPRADOR&quot;, con la intervención del Fiador
            Solidario <b>{c.guarantorName}</b>, C.I. <b>{c.guarantorCedula}</b>, teléfono{' '}
            {c.guarantorPhone}, se celebra el presente contrato en {ciudad}, a los {fechaLarga}:
          </p>
          <p>
            <b>PRIMERA (Objeto):</b> EL VENDEDOR vende a EL COMPRADOR el vehículo{' '}
            <b>{c.vehicleTitle}</b>, placa <b>{plate}</b>, serial de carrocería{' '}
            <b>{c.bodySerial || '________________'}</b>, serial de motor{' '}
            <b>{c.engineSerial || '________________'}</b>, por el precio total de{' '}
            <b>{usd(c.totalPriceUsd)}</b>.
          </p>
          <p>
            <b>SEGUNDA (Forma de pago):</b> Inicial de <b>{usd(c.downPaymentUsd)}</b> y saldo de{' '}
            <b>{usd(c.financedBalanceUsd)}</b> en <b>{c.months}</b> cuotas mensuales y consecutivas de{' '}
            <b>{usd(c.monthlyInstallmentUsd)}</b>.
          </p>
          <p>
            <b>TERCERA (Reserva de Dominio):</b> Conforme a la <b>Ley sobre Ventas con Reserva de
            Dominio</b> vigente en la República Bolivariana de Venezuela, la propiedad del vehículo
            permanece en cabeza de EL VENDEDOR hasta el pago total del precio. EL COMPRADOR recibe la
            posesión y uso en calidad de <b>depositario</b>, sin facultad de vender, gravar, ceder,
            arrendar, desvalijar ni trasladar fuera del territorio nacional el vehículo ni sus partes.
            La presente reserva será inscrita u opuesta a terceros conforme a dicha ley.
          </p>
          <p>
            <b>CUARTA (Apropiación Indebida Calificada):</b> EL COMPRADOR declara conocer, y así lo
            acepta, que si como depositario vende, enajena, grava, oculta o desvalija el vehículo, o
            dispone de sus partes, sin la <b>carta de liberación</b> escrita de la reserva de dominio,
            incurrirá en el delito de <b>Apropiación Indebida Calificada</b> previsto y sancionado en el{' '}
            <b>Artículo 468 del Código Penal</b> de Venezuela, por abuso de confianza sobre bien ajeno
            recibido en depósito, sin perjuicio de las acciones civiles de resolución, daños y
            perjuicios y recuperación inmediata del bien.
          </p>
          <p>
            <b>QUINTA (Mora y resolución):</b> El incumplimiento de una (1) cuota faculta a EL VENDEDOR a
            inmovilizar el vehículo mediante el dispositivo GPS autorizado y, vencido el plazo de gracia,
            a declarar resuelto el contrato, conservando las cuotas pagadas como indemnización por uso.
          </p>
          <p>
            <b>SEXTA (Fianza Solidaria):</b> EL FIADOR responde solidariamente, como principal pagador y
            con renuncia a los beneficios de excusión y división, por todas las obligaciones de EL
            COMPRADOR.
          </p>
          <p>
            <b>SÉPTIMA (Jurisdicción):</b> Para todos los efectos del presente contrato las partes
            eligen como domicilio especial la ciudad de {ciudad}, y se someten a la jurisdicción de los
            Tribunales con competencia en materia civil y mercantil de dicha circunscripción judicial,
            renunciando a cualquier otro fuero.
          </p>
          <SignatureBlock names={[agency, c.buyerName, c.guarantorName]} />
        </article>

        {/* B) ACTA DE ENTREGA */}
        <article className={docCls}>
          <h2 className={h}>B) Acta de Entrega Material Civil / Penal</h2>
          <p>
            En {ciudad}, el {fechaLarga}, siendo las <b>{hora}</b>, {agency} hace entrega material a{' '}
            <b>{c.buyerName}</b> (C.I. {c.buyerCedula}) del vehículo <b>{c.vehicleTitle}</b>, placa
            <b>{plate}</b>, serial de carrocería <b>{c.bodySerial || '________'}</b>, serial de motor{' '}
            <b>{c.engineSerial || '________'}</b>, con un kilometraje de <b>{km || '________'} km</b>, en
            buen estado de funcionamiento, con seriales de motor y chasis verificados, llave principal en
            su poder y llave duplicada en custodia de la agencia.
          </p>
          <p>
            EL COMPRADOR declara recibir el bien en calidad de <b>depositario civil y penal</b>, conoce
            que la propiedad permanece reservada a EL VENDEDOR y que cualquier disposición indebida
            configura responsabilidad civil y penal. Se deja constancia de que a partir de esta hora y
            kilometraje corren por su cuenta multas, infracciones, siniestros y daños a terceros.
          </p>
          <SignatureBlock names={[agency, c.buyerName, c.guarantorName]} />
        </article>

        {/* C) AUTORIZACIÓN GPS */}
        <article className={docCls}>
          <h2 className={h}>C) Autorización Expresa de GPS con Cortacorriente Remoto</h2>
          <p>
            Yo, <b>{c.buyerName}</b>, C.I. <b>{c.buyerCedula}</b>, autorizo de forma libre, expresa e
            irrevocable a {agency} a instalar y mantener en el vehículo <b>{c.vehicleTitle}</b> (placa {plate}, serial de carrocería {c.bodySerial || '________'}) el dispositivo de
            localización GPS con IMEI/Serial <b>{c.gpsImei || c.gpsDeviceId || 'por asignar'}</b>, con función de <b>cortacorriente remoto</b>.
          </p>
          <p>
            Acepto que, en caso de mora en el pago de cualquier cuota, sospecha de venta o
            desvalijamiento, o traslado no autorizado, la agencia podrá geolocalizar e inmovilizar el
            vehículo a distancia, sin que ello genere responsabilidad alguna, y renuncio a reclamar daños
            por dicha inmovilización. Me obligo a no manipular, desconectar ni retirar el dispositivo.
          </p>
          <SignatureBlock names={[c.buyerName, c.guarantorName, agency]} />
        </article>
      </div>
    </div>
  );
}

function SignatureBlock({ names }: { names: string[] }) {
  const cell = (n: string) => (
    <div className="w-full">
      <div className="border-t border-black pt-1 font-bold">{n}</div>
      <div className="text-slate-600 print:text-black">Firma / Huella</div>
    </div>
  );
  return (
    <div className="sig-row pt-10 text-center text-[11px] space-y-8">
      <div className="grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 gap-x-10 gap-y-8">
        {cell(names[0])}
        {cell(names[1])}
      </div>
      <div className="mx-auto w-full sm:w-1/2">{cell(names[2])}</div>
    </div>
  );
}

/* ====================== 3) TORRE GPS, BÓVEDA, COBRANZA ====================== */
function Torre({
  contracts,
  payments,
  onToggleGps,
  onVault,
  onPay,
}: {
  contracts: Contract[];
  payments: Payment[];
  onToggleGps: (c: Contract) => void;
  onVault: (c: Contract, patch: Partial<Contract>) => void;
  onPay: (p: Payment) => Promise<{ ok: boolean; error?: string }>;
}) {
  const active = contracts.filter((c) => c.status === 'activo');
  const [contractId, setContractId] = useState('');
  const [method, setMethod] = useState(PAY_METHODS[0]);
  const [ref, setRef] = useState('');
  const [amount, setAmount] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const target = active.find((c) => c.id === contractId) ?? active[0];

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!target) return;
    if (!ref.trim()) return setMsg('El número de referencia es obligatorio.');
    if (!PAY_METHODS.includes(method)) return setMsg('Selecciona un método de pago válido.');
    setBusy(true);
    setMsg('');
    let proofUrl = '';
    let warn = '';
    if (file) {
      try {
        const fd = new FormData();
        fd.append('file', file);
        const res = await fetch('/api/upload', { method: 'POST', credentials: 'include', body: fd });
        if (res.ok) proofUrl = (await res.json()).url ?? '';
        else warn = 'No se pudo subir el comprobante; el pago se registró sin él.';
      } catch {
        warn = 'Sin señal para subir el comprobante; el pago se registró sin él.';
      }
    }
    const result = await onPay({
      id: `pay-${Date.now()}`,
      contractId: target.id,
      installmentNumber: target.paidInstallments + 1,
      amountUsd: Number(amount) || target.monthlyInstallmentUsd,
      paymentMethod: method,
      referenceCode: ref.trim(),
      proofUrl,
      status: 'confirmado',
      createdAt: new Date().toISOString(),
    });
    setBusy(false);
    if (!result.ok) return setMsg(result.error ?? 'No se pudo registrar el abono.');
    setMsg(warn);
    setRef('');
    setAmount('');
    setFile(null);
  };

  return (
    <div className="grid xl:grid-cols-3 gap-4">
      <div className="xl:col-span-2 grid md:grid-cols-2 gap-4 content-start">
        {active.length === 0 && <p className="text-sm text-slate-400">Sin contratos activos.</p>}
        {active.map((c) => {
          const pct = Math.min(100, Math.round((c.paidInstallments / c.months) * 100));
          const immobilized = c.gpsStatus === 'inmovilizado';
          return (
            <div key={c.id} className={`${cardCls} space-y-3`}>
              <div>
                <p className="font-extrabold text-sm">{c.vehicleTitle}</p>
                <p className="text-[11px] text-slate-400">
                  {c.buyerName} • Placa *{c.vehiclePlate} • {usd(c.monthlyInstallmentUsd)}/mes
                </p>
              </div>
              <div>
                <div className="flex justify-between text-[11px] text-slate-300 mb-1">
                  <span>Cuotas pagadas</span>
                  <span>
                    {c.paidInstallments}/{c.months} ({pct}%)
                  </span>
                </div>
                <div className="h-2.5 bg-slate-950 rounded-full overflow-hidden">
                  <div className="h-full bg-emerald-500" style={{ width: `${pct}%` }} />
                </div>
              </div>
              <div className="space-y-1.5 text-xs">
                <VaultCheck
                  icon={<KeyRound className="w-3.5 h-3.5" />}
                  label="Llave Duplicada"
                  ok={c.vaultKeyStored}
                  onClick={() => onVault(c, { vaultKeyStored: !c.vaultKeyStored })}
                />
                <VaultCheck
                  icon={<FileText className="w-3.5 h-3.5" />}
                  label="Título Original"
                  ok={c.vaultTitleStored}
                  onClick={() => onVault(c, { vaultTitleStored: !c.vaultTitleStored })}
                />
                <div className="flex items-center gap-2 bg-slate-950 rounded-lg px-2.5 py-1.5">
                  <Gauge className="w-3.5 h-3.5 text-slate-400" />
                  <span className="text-slate-300">ID GPS</span>
                  <input
                    defaultValue={c.gpsDeviceId}
                    onBlur={(e) =>
                      e.target.value.trim() !== c.gpsDeviceId &&
                      onVault(c, { gpsDeviceId: e.target.value.trim() })
                    }
                    className="ml-auto bg-transparent text-right text-white outline-none w-28"
                    placeholder="Sin asignar"
                  />
                </div>
              </div>
              <button
                type="button"
                onClick={() => onToggleGps(c)}
                className={`w-full py-2.5 rounded-xl font-extrabold text-xs flex items-center justify-center gap-2 cursor-pointer ${
                  immobilized ? 'bg-rose-600 text-white' : 'bg-emerald-500 text-slate-950'
                }`}
              >
                <Power className="w-4 h-4" />
                Cortacorriente GPS:{' '}
                {immobilized ? 'INMOVILIZADO (tocar para liberar)' : 'ACTIVO (tocar para inmovilizar)'}
              </button>
            </div>
          );
        })}
      </div>

      <div className="space-y-4">
        <form onSubmit={submit} className={`${cardCls} space-y-2.5`}>
          <h2 className="font-extrabold text-sm text-amber-400 flex items-center gap-1.5">
            <Wallet className="w-4 h-4" /> Registrar pago de cuota
          </h2>
          <select
            className={inputCls}
            value={target?.id ?? ''}
            onChange={(e) => setContractId(e.target.value)}
          >
            {active.map((c) => (
              <option key={c.id} value={c.id}>
                {c.buyerName} — cuota #{c.paidInstallments + 1}
              </option>
            ))}
          </select>
          <select className={inputCls} value={method} onChange={(e) => setMethod(e.target.value)}>
            {PAY_METHODS.map((m) => (
              <option key={m}>{m}</option>
            ))}
          </select>
          <input className={inputCls} placeholder="Referencia / N° de operación (obligatorio)" required value={ref}
            onChange={(e) => setRef(e.target.value)} />
          <input
            className={inputCls}
            placeholder={`Monto USD (por defecto ${target ? usd(target.monthlyInstallmentUsd) : ''})`}
            inputMode="decimal"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
          <input
            type="file"
            accept="image/*"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="text-[11px] text-slate-400 w-full"
          />
          {msg && <p className="text-xs text-amber-300">{msg}</p>}
          <button
            type="submit"
            disabled={busy || !target}
            className="w-full bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-slate-950 font-extrabold text-sm py-2.5 rounded-xl cursor-pointer"
          >
            {busy ? 'Registrando...' : 'Registrar abono'}
          </button>
        </form>

        <div className={`${cardCls} space-y-1.5`}>
          <h3 className="font-extrabold text-xs text-slate-300">Últimos pagos</h3>
          {payments.length === 0 && (
            <p className="text-[11px] text-slate-500">Sin pagos registrados.</p>
          )}
          {payments.slice(0, 6).map((p) => {
            const c = contracts.find((x) => x.id === p.contractId);
            return (
              <div
                key={p.id}
                className="flex justify-between text-[11px] bg-slate-950 rounded-lg px-2.5 py-1.5"
              >
                <span>
                  #{p.installmentNumber} {c?.buyerName ?? ''} • {p.paymentMethod}
                </span>
                <span className="text-emerald-400 font-bold">{usd(p.amountUsd)}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function VaultCheck({
  icon,
  label,
  ok,
  onClick,
}: {
  icon: React.ReactNode;
  label: string;
  ok: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full flex items-center gap-2 bg-slate-950 rounded-lg px-2.5 py-1.5 cursor-pointer text-left"
    >
      <span className="text-slate-400">{icon}</span>
      <span className="text-slate-300">{label}</span>
      <span
        className={`ml-auto flex items-center gap-1 font-bold ${
          ok ? 'text-emerald-400' : 'text-rose-400'
        }`}
      >
        <CheckCircle2 className="w-3.5 h-3.5" /> {ok ? 'En bóveda' : 'Pendiente'}
      </span>
    </button>
  );
}

/* ====================== 4) INVERSORES PRIVADOS ====================== */
function Inversores({
  c,
  onSave,
}: {
  c: Contract;
  onSave: (c: Contract, name: string, capital: number, pct: number) => void;
}) {
  const [name, setName] = useState(c.investorName);
  const [capital, setCapital] = useState(String(c.investorCapitalUsd || c.financedBalanceUsd));
  const [pct, setPct] = useState(String(c.investorSharePct || 60));
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setName(c.investorName);
    setCapital(String(c.investorCapitalUsd || c.financedBalanceUsd));
    setPct(String(c.investorSharePct || 60));
    setSaved(false);
  }, [c.id, c.investorName, c.investorCapitalUsd, c.investorSharePct, c.financedBalanceUsd]);

  const cap = Number(capital) || 0;
  const share = Math.min(100, Math.max(0, Number(pct) || 0));
  const perInstallmentInvestor = Math.round(c.monthlyInstallmentUsd * (share / 100) * 100) / 100;
  const perInstallmentAgency =
    Math.round((c.monthlyInstallmentUsd - perInstallmentInvestor) * 100) / 100;
  const investorTotal = perInstallmentInvestor * c.months;
  const investorProfit = investorTotal - cap;
  const agencyTotal = perInstallmentAgency * c.months;
  const roiPct = cap > 0 ? (investorProfit / cap) * 100 : 0;

  return (
    <div className="grid lg:grid-cols-2 gap-4">
      <div className={`${cardCls} space-y-3`}>
        <h2 className="font-extrabold text-sm text-amber-400">
          Inversor de liquidez (consignación)
        </h2>
        <p className="text-[11px] text-slate-400">
          El inversor aporta de contado el saldo restante para pagarle al dueño del carro en
          consignación y cobra un porcentaje de cada cuota del comprador.
        </p>
        <div>
          <label className={labelCls}>Nombre del inversor</label>
          <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className={labelCls}>Capital aportado (USD)</label>
            <input className={inputCls} inputMode="decimal" value={capital}
              onChange={(e) => setCapital(e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>% de cada cuota al inversor</label>
            <input className={inputCls} inputMode="decimal" value={pct}
              onChange={(e) => setPct(e.target.value)} />
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            onSave(c, name.trim(), cap, share);
            setSaved(true);
          }}
          className="w-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm py-2.5 rounded-xl cursor-pointer"
        >
          Asignar inversor al contrato
        </button>
        {saved && <p className="text-xs text-emerald-400">Inversor guardado en el contrato.</p>}
      </div>

      <div className={`${cardCls} space-y-2`}>
        <h2 className="font-extrabold text-sm text-amber-400">Reparto exacto por cuota</h2>
        <p className="text-[11px] text-slate-400">
          {c.vehicleTitle} • {c.months} cuotas de {usd(c.monthlyInstallmentUsd)}
        </p>
        <Row label="Cobra el inversor por cuota" value={usd(perInstallmentInvestor)} tone="text-emerald-400" />
        <Row label="Gana la agencia por cuota" value={usd(perInstallmentAgency)} tone="text-amber-400" />
        <hr className="border-slate-800" />
        <Row label="Total recuperado por el inversor" value={usd(investorTotal)} />
        <Row
          label={`Ganancia neta inversor (${roiPct.toFixed(1)}%)`}
          value={usd(investorProfit)}
          tone={investorProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'}
        />
        <Row label="Ingreso total de la agencia" value={usd(agencyTotal)} tone="text-amber-400" />
        {investorProfit < 0 && (
          <p className="text-[11px] text-rose-400">
            El inversor no recupera su capital con este porcentaje: súbelo o reduce el capital.
          </p>
        )}
      </div>
    </div>
  );
}

function Row({ label, value, tone = 'text-white' }: { label: string; value: string; tone?: string }) {
  return (
    <div className="flex justify-between text-xs bg-slate-950 rounded-lg px-3 py-2">
      <span className="text-slate-300">{label}</span>
      <span className={`font-black ${tone}`}>{value}</span>
    </div>
  );
}
