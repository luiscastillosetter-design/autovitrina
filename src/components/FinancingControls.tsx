'use client';

import React, { useMemo, useState } from 'react';
import {
  calculateFinancing,
  pctFromUsd,
  usdFromPct,
  MONTH_PRESETS,
  DAY_PRESETS,
  type TermUnit,
  type DayPayMode,
} from '@/lib/financingCalculator';

export interface FinancingState {
  downUsd: number;
  downPct: number;
  termUnit: TermUnit;
  termValue: number;
  dayPayMode: DayPayMode;
  ratePercent: number;
}

export function useFinancingState(price: number, init: { downPct: number; months: number; ratePercent: number }) {
  const [s, setS] = useState<FinancingState>(() => ({
    downUsd: usdFromPct(price, init.downPct),
    downPct: init.downPct,
    termUnit: 'months',
    termValue: init.months,
    dayPayMode: 'single',
    ratePercent: init.ratePercent,
  }));

  const api = useMemo(
    () => ({
      setDownUsd: (v: number) =>
        setS((p) => ({ ...p, downUsd: v, downPct: pctFromUsd(price, v) })),
      setDownPct: (v: number) =>
        setS((p) => ({ ...p, downPct: v, downUsd: usdFromPct(price, v) })),
      setUnit: (u: TermUnit) =>
        setS((p) => ({
          ...p,
          termUnit: u,
          termValue: u === 'days' ? 30 : init.months,
          // en días la tasa es recargo total; se conserva el valor editable
        })),
      setTerm: (v: number) => setS((p) => ({ ...p, termValue: v })),
      setMode: (m: DayPayMode) => setS((p) => ({ ...p, dayPayMode: m })),
      setRate: (v: number) => setS((p) => ({ ...p, ratePercent: v })),
      /** Re-sincroniza la inicial cuando cambia el precio del vehículo */
      resetForPrice: (newPrice: number) =>
        setS((p) => ({ ...p, downUsd: usdFromPct(newPrice, p.downPct) })),
    }),
    [price, init.months]
  );

  const result = useMemo(
    () =>
      calculateFinancing({
        vehiclePriceUsd: price,
        downPaymentUsd: s.downUsd,
        termUnit: s.termUnit,
        termValue: s.termValue,
        dayPayMode: s.dayPayMode,
        ratePercent: s.ratePercent,
      }),
    [price, s]
  );

  return { s, api, result };
}

type Api = ReturnType<typeof useFinancingState>['api'];

export function FinancingControls({
  state,
  api,
  accent = 'emerald',
}: {
  state: FinancingState;
  api: Api;
  accent?: 'emerald' | 'amber';
}) {
  const on = accent === 'amber' ? 'bg-amber-400 text-slate-950' : 'bg-emerald-500 text-slate-950';
  const ring = accent === 'amber' ? 'focus:border-amber-400' : 'focus:border-emerald-400';
  const off = 'bg-slate-800 text-slate-300';
  const btn = 'min-h-11 px-3 rounded-xl text-sm font-extrabold cursor-pointer';
  const inp = `w-full min-h-11 bg-slate-950 border border-slate-800 ${ring} rounded-xl px-3 text-sm text-white outline-none`;
  const lbl = 'block text-[11px] text-slate-400 mb-1';
  const presets = state.termUnit === 'months' ? MONTH_PRESETS : DAY_PRESETS;
  const suffix = state.termUnit === 'months' ? 'm' : 'd';

  const num = (v: string) => (v === '' ? 0 : Number(v));

  return (
    <div className="space-y-3 text-xs">
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={() => api.setUnit('months')}
          className={`${btn} ${state.termUnit === 'months' ? on : off}`}>
          Por Meses
        </button>
        <button type="button" onClick={() => api.setUnit('days')}
          className={`${btn} ${state.termUnit === 'days' ? on : off}`}>
          Por Días
        </button>
      </div>

      <div className="grid grid-cols-2 gap-2">
        <div>
          <label className={lbl}>Inicial ($ USD)</label>
          <input type="number" inputMode="decimal" min={0} step="any" className={inp}
            value={state.downUsd || ''} placeholder="0"
            onChange={(e) => api.setDownUsd(num(e.target.value))} />
        </div>
        <div>
          <label className={lbl}>Inicial (%)</label>
          <input type="number" inputMode="decimal" min={0} max={100} step="any" className={inp}
            value={state.downPct || ''} placeholder="0"
            onChange={(e) => api.setDownPct(num(e.target.value))} />
        </div>
      </div>

      <div>
        <label className={lbl}>
          Plazo en {state.termUnit === 'months' ? 'meses' : 'días'} (elige o escribe)
        </label>
        <div className="flex flex-wrap gap-1.5 mb-2">
          {presets.map((p) => (
            <button key={p} type="button" onClick={() => api.setTerm(p)}
              className={`${btn} min-w-12 ${state.termValue === p ? on : off}`}>
              {p}{suffix}
            </button>
          ))}
        </div>
        <input type="number" inputMode="numeric" min={1} step={1} className={inp}
          value={state.termValue || ''} placeholder="Plazo libre"
          onChange={(e) => api.setTerm(Math.floor(num(e.target.value)))} />
      </div>

      {state.termUnit === 'days' && (
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => api.setMode('single')}
            className={`${btn} ${state.dayPayMode === 'single' ? on : off}`}>
            Pago único
          </button>
          <button type="button" onClick={() => api.setMode('biweekly')}
            className={`${btn} ${state.dayPayMode === 'biweekly' ? on : off}`}>
            Cada 15 días
          </button>
        </div>
      )}

      <div>
        <label className={lbl}>
          {state.termUnit === 'months' ? 'Tasa mensual %' : 'Recargo total %'} (0 en adelante)
        </label>
        <input type="number" inputMode="decimal" min={0} step="any" className={inp}
          value={state.ratePercent}
          onChange={(e) => api.setRate(Math.max(0, num(e.target.value)))} />
      </div>
    </div>
  );
}
