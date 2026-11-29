/**
 * Motor de cálculo de financiamiento compartido (catálogo + suite Financiauto).
 * - Meses: la tasa es MENSUAL (interés simple = saldo × tasa × meses).
 * - Días: la tasa es un RECARGO TOTAL único sobre el saldo.
 */
export type TermUnit = 'months' | 'days';
export type DayPayMode = 'single' | 'biweekly';

export const MONTH_PRESETS = [1, 2, 3, 4, 6, 12];
export const DAY_PRESETS = [15, 20, 30, 45];

export interface FinancingInput {
  vehiclePriceUsd: number;
  downPaymentUsd: number;
  termUnit: TermUnit;
  termValue: number;
  dayPayMode?: DayPayMode;
  ratePercent: number;
  startDate?: Date;
}

export interface FinancingResult {
  principalUsd: number;
  downPaymentUsd: number;
  downPaymentPercent: number;
  interestUsd: number;
  totalToPayUsd: number;
  installments: number;
  installmentUsd: number;
  dueDate: Date;
  /** 'monthly' | 'biweekly' | 'single' */
  schedule: 'monthly' | 'biweekly' | 'single';
  termLabel: string;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export const fmtDate = (d: Date) =>
  `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;

/** Inicial bidireccional: de USD a % */
export function pctFromUsd(price: number, usd: number): number {
  if (price <= 0) return 0;
  return round2((Math.min(Math.max(usd, 0), price) / price) * 100);
}
/** Inicial bidireccional: de % a USD */
export function usdFromPct(price: number, pct: number): number {
  return round2((price * Math.min(Math.max(pct, 0), 100)) / 100);
}

export function calculateFinancing(input: FinancingInput): FinancingResult {
  const price = Math.max(0, input.vehiclePriceUsd || 0);
  const down = Math.min(Math.max(input.downPaymentUsd || 0, 0), price);
  const principal = round2(price - down);
  const rate = Math.max(0, input.ratePercent || 0);
  const term = Math.max(1, Math.floor(input.termValue || 1));
  const start = input.startDate ? new Date(input.startDate) : new Date();
  const due = new Date(start);

  let interest: number;
  let installments: number;
  let schedule: FinancingResult['schedule'];
  let termLabel: string;

  if (input.termUnit === 'months') {
    interest = round2(principal * (rate / 100) * term);
    installments = term;
    schedule = 'monthly';
    due.setMonth(due.getMonth() + term);
    termLabel =
      term === 1
        ? '1 cuota mensual'
        : `${term} cuotas mensuales`;
  } else {
    interest = round2(principal * (rate / 100));
    due.setDate(due.getDate() + term);
    if (input.dayPayMode === 'biweekly' && term > 15) {
      installments = Math.max(1, Math.ceil(term / 15));
      schedule = 'biweekly';
      termLabel = `${term} días · ${installments} cuotas quincenales`;
    } else {
      installments = 1;
      schedule = 'single';
      termLabel = `${term} días · Pago único el ${fmtDate(due)}`;
    }
  }

  const total = round2(principal + interest);
  return {
    principalUsd: principal,
    downPaymentUsd: down,
    downPaymentPercent: pctFromUsd(price, down),
    interestUsd: interest,
    totalToPayUsd: total,
    installments,
    installmentUsd: round2(total / installments),
    dueDate: due,
    schedule,
    termLabel,
  };
}

/** Texto legible del plan, p. ej. "20 días · Pago único el 18/12/2026" o "6 cuotas mensuales de $X". */
export function describePlan(r: FinancingResult): string {
  if (r.schedule === 'monthly') return `${r.termLabel} de $${r.installmentUsd.toLocaleString('en-US')}`;
  if (r.schedule === 'biweekly') return `${r.termLabel} de $${r.installmentUsd.toLocaleString('en-US')}`;
  return r.termLabel;
}

/** Texto para WhatsApp. */
export function whatsappBreakdown(r: FinancingResult, unit: TermUnit, term: number): string {
  const plazo = unit === 'days' ? `${term} días` : `${term} ${term === 1 ? 'mes' : 'meses'}`;
  const pay =
    r.schedule === 'single'
      ? `Pago único $${r.installmentUsd.toLocaleString('en-US')} el ${fmtDate(r.dueDate)}`
      : `${r.installments} cuotas de $${r.installmentUsd.toLocaleString('en-US')}`;
  return `Inicial: $${r.downPaymentUsd.toLocaleString('en-US')} (${r.downPaymentPercent}%) · Plazo: ${plazo} · Saldo: $${r.principalUsd.toLocaleString('en-US')} · ${pay}`;
}

/** Controles compartidos: estado → resultado (para componentes). */
export const TERM_SEP = ' | ';
