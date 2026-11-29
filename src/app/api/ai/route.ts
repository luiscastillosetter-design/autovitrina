import { NextResponse } from 'next/server';
import { calculateFinanciautoQuote } from '@/lib/mediaOptimizer';
import { getSession, unauthorized } from '@/lib/serverAuth';

interface VehicleInput {
  title?: string;
  year?: number;
  priceUsd?: number;
  location?: string;
  plateLast4?: string;
  isVerified?: boolean;
  acceptsFinanciauto?: boolean;
  minDownPaymentUsd?: number;
  estimatedMonthlyUsd?: number;
}

interface AiBody {
  mode?: 'sales_pitch' | 'parse_reminder' | 'credit_scoring';
  income?: number;
  monthlyInstallmentUsd?: number;
  guarantorIncomeUsd?: number;
  hasGuarantor?: boolean;
  financedUsd?: number;
  months?: number;
  termUnit?: 'months' | 'days';
  termDescription?: string;
  vehicle?: VehicleInput;
  question?: string;
  text?: string;
  vehicleTitles?: string[];
  nowIso?: string;
}

interface ParsedReminder {
  leadName: string;
  vehicleTitle: string;
  remindAt: string;
  note: string;
}

interface Provider {
  name: string;
  baseUrl: string;
  key: string | undefined;
  model: string;
}

type AiMode = NonNullable<AiBody['mode']>;

const getProviders = (mode: AiMode): Provider[] => [
  {
    name: 'mwapi',
    baseUrl: process.env.MWAPI_BASE_URL || 'https://api.mwapi.dev/v1',
    key: process.env.MWAPI_API_KEY,
    model: mode === 'credit_scoring' ? 'claude-sonnet-5' : 'claude-haiku-4-5-20251001',
  },
  {
    name: 'groq',
    baseUrl: 'https://api.groq.com/openai/v1',
    key: process.env.GROQ_API_KEY,
    model: 'llama-3.3-70b-versatile',
  },
];

async function callProvider(
  p: Provider,
  messages: { role: string; content: string }[],
  json: boolean
): Promise<string | null> {
  if (!p.key) return null;
  try {
    const res = await fetch(`${p.baseUrl.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${p.key}` },
      body: JSON.stringify({
        model: p.model,
        messages,
        temperature: json ? 0.1 : 0.7,
        max_tokens: 600,
      }),
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    return typeof content === 'string' && content.trim() ? content.trim() : null;
  } catch {
    return null;
  }
}

async function askAi(
  messages: { role: string; content: string }[],
  json: boolean,
  mode: AiMode
): Promise<{ text: string; provider: string } | null> {
  for (const p of getProviders(mode)) {
    const text = await callProvider(p, messages, json);
    if (text) return { text, provider: p.name };
  }
  return null;
}

// ---------- SALES PITCH ----------

function vehicleFacts(v: VehicleInput) {
  const price = v.priceUsd ?? 0;
  const quote = price > 0 ? calculateFinanciautoQuote(price) : null;
  const down = v.minDownPaymentUsd ?? quote?.downPaymentUsd;
  const monthly = v.estimatedMonthlyUsd ?? quote?.monthlyInstallmentUsd;
  return { price, down, monthly };
}

function localPitch(v: VehicleInput, question: string): string {
  const { price, down, monthly } = vehicleFacts(v);
  const title = `${v.title ?? 'este vehículo'}${v.year ? ` (${v.year})` : ''}`;
  const q = question.toLowerCase();
  const seal = v.isVerified
    ? 'cuenta con nuestro *Sello de Verificación Documental* (seriales e INTT auditados en agencia)'
    : 'está en proceso de verificación documental en nuestra agencia';
  const fin =
    v.acceptsFinanciauto !== false && down && monthly
      ? `Con *Financiauto* entras con una inicial de *$${down.toLocaleString()}* y cuotas de *$${monthly.toLocaleString()}* al mes.`
      : '';

  if (/(barat|m[ií]nimo|descuento|rebaja|precio|menos)/.test(q)) {
    return `¡Hola! Entiendo que busques la mejor inversión. El *${title}* ${seal}, así que no es un carro de calle sin historial. Si pasas hoy a verlo${v.location ? ` en ${v.location}` : ''}, sentamos a la gerencia para atenderte sobre los $${price.toLocaleString()}. ${fin} ¿Te queda mejor hoy a las 3:00 PM o mañana a las 10:00 AM?`;
  }
  if (/(financ|cuota|inicial|cr[eé]dito|credito|pagar)/.test(q)) {
    return `¡Claro que sí! El *${title}* ${seal} y aplica para entrega inmediata con Reserva de Dominio. ${fin || 'Te armamos un plan de cuotas a tu medida.'} ¿Quieres que te pre-aprobemos el expediente hoy mismo?`;
  }
  if (/(cambio|parte de pago|permuta|recib)/.test(q)) {
    return `¡Hola! Sí, el *${title}* está disponible. Podemos recibir tu vehículo como parte de pago previa revisión técnica y financiar la diferencia. ${fin} ¿A qué hora puedes acercarte hoy para la evaluación?`;
  }
  return `¡Hola! Gracias por escribir sobre el *${title}* (Placa *${v.plateLast4 ?? '----'}). ${v.isVerified ? 'Tiene Sello de Verificación Documental.' : ''} ${fin} Con gusto resuelvo tu duda y agendamos una visita segura. ¿Qué día te queda cómodo para verlo?`.replace(/\s+/g, ' ');
}

async function handleSalesPitch(body: AiBody) {
  const v = body.vehicle ?? {};
  const question = (body.question ?? '').trim() || 'El cliente pide el mejor precio';
  const { price, down, monthly } = vehicleFacts(v);

  const system =
    'Eres un vendedor experto de autos usados en Venezuela. Redacta UNA respuesta persuasiva, cálida y breve (máx. 90 palabras) lista para pegar en WhatsApp, en español, usando *negritas* de WhatsApp y máximo 2 emojis. Menciona el Sello de Verificación solo si el vehículo está verificado y las cuotas Financiauto solo si aplica. Termina con una pregunta que invite a visitar la agencia. No inventes datos. Responde solo con el mensaje.';
  const user = `Vehículo: ${v.title} (${v.year}). Precio: $${price}. Ubicación: ${v.location}. Placa: *${v.plateLast4}. Sello de Verificación: ${v.isVerified ? 'SÍ' : 'NO'}. Financiauto: ${v.acceptsFinanciauto === false ? 'NO aplica' : `SÍ, inicial $${down}, cuota mensual $${monthly}`}.\nMensaje del comprador: "${question}"`;

  const ai = await askAi(
    [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
    false,
    'sales_pitch'
  );
  if (ai) return { ok: true, provider: ai.provider, pitch: ai.text };
  return { ok: true, provider: 'local', pitch: localPitch(v, question) };
}

// ---------- PARSE REMINDER ----------

const DAYS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];

function localParse(text: string, vehicleTitles: string[]): ParsedReminder {
  const lower = text.toLowerCase();
  const nameMatch =
    text.match(/(?:contact[óo]|escribi[óo]|llam[óo]|cliente|con|de)\s+(?:el\s+|la\s+|sr\.?\s+|sra\.?\s+)?([A-ZÁÉÍÓÚÑ][a-záéíóúñ]+(?:\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñ]+)?)/) ||
    text.match(/\b([A-ZÁÉÍÓÚÑ][a-záéíóúñ]{2,})\b/);
  const leadName = nameMatch?.[1] ?? 'Cliente';

  const vehicleTitle =
    vehicleTitles.find((t) =>
      t
        .toLowerCase()
        .split(/\s+/)
        .some((w) => w.length > 3 && lower.includes(w))
    ) ?? 'Seguimiento de Vehículo en Vitrina';

  const day = DAYS.find((d) => lower.includes(d) || lower.includes(d.normalize('NFD').replace(/[̀-ͯ]/g, '')));
  const dayLabel = day
    ? day.charAt(0).toUpperCase() + day.slice(1)
    : lower.includes('hoy')
    ? 'Hoy'
    : 'Mañana';

  const t = lower.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm|a\.m\.|p\.m\.|de la (?:mañana|tarde|noche))?/);
  let time = '10:00 AM';
  if (t && (t[3] || t[2] || /a las\s+\d/.test(lower))) {
    const hh = Math.min(parseInt(t[1], 10), 12);
    const mm = t[2] ?? '00';
    const pm = t[3] ? /p|tarde|noche/.test(t[3]) : hh < 7;
    time = `${String(hh).padStart(2, '0')}:${mm} ${pm ? 'PM' : 'AM'}`;
  }

  return { leadName, vehicleTitle, remindAt: `${dayLabel} ${time}`, note: text.trim() };
}

async function handleParseReminder(body: AiBody) {
  const text = (body.text ?? '').trim();
  const titles = (body.vehicleTitles ?? []).slice(0, 30);
  if (!text) return { ok: false, error: 'Texto vacío' };

  const system =
    'Extrae datos de un recordatorio de ventas de autos. Responde SOLO con JSON válido, sin markdown, con las claves: {"leadName": nombre del cliente, "vehicleTitle": el título exacto de la lista más parecido al carro mencionado (o "Seguimiento de Vehículo en Vitrina" si no hay), "remindAt": momento legible como "Martes 10:00 AM", "note": nota breve y accionable}.';
  const user = `Fecha actual: ${body.nowIso ?? new Date().toISOString()}\nVehículos: ${JSON.stringify(titles)}\nTexto: "${text}"`;

  const ai = await askAi(
    [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
    true,
    'parse_reminder'
  );
  if (ai) {
    try {
      const raw = ai.text.replace(/```json|```/g, '').trim();
      const parsed = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1));
      if (parsed?.leadName && parsed?.remindAt) {
        const reminder: ParsedReminder = {
          leadName: String(parsed.leadName),
          vehicleTitle: String(parsed.vehicleTitle || 'Seguimiento de Vehículo en Vitrina'),
          remindAt: String(parsed.remindAt),
          note: String(parsed.note || text),
        };
        return { ok: true, provider: ai.provider, reminder };
      }
    } catch {
      /* JSON inválido: cae al respaldo local */
    }
  }
  return { ok: true, provider: 'local', reminder: localParse(text, titles) };
}

// ---------- CREDIT SCORING ----------

type CreditVerdict = 'VERDE' | 'AMARILLO' | 'ROJO';

function localCredit(
  income: number,
  installment: number,
  guarantorIncome: number,
  hasGuarantor: boolean
): { verdict: CreditVerdict; analysis: string } {
  const ratio = income > 0 ? (installment / income) * 100 : 999;
  const combined = income + (hasGuarantor ? guarantorIncome * 0.5 : 0);
  const coverRatio = combined > 0 ? (installment / combined) * 100 : 999;
  let verdict: CreditVerdict = 'ROJO';
  if (ratio <= 30 && hasGuarantor) verdict = 'VERDE';
  else if (ratio <= 30 || (ratio <= 45 && hasGuarantor) || (hasGuarantor && coverRatio <= 30))
    verdict = 'AMARILLO';
  const analysis = `Cuota/ingreso del comprador: ${ratio > 900 ? 'sin ingreso declarado' : ratio.toFixed(1) + '%'}. ${
    hasGuarantor
      ? `Fiador solidario presente${guarantorIncome > 0 ? ` (ingreso $${guarantorIncome}), cobertura combinada ${coverRatio.toFixed(1)}%` : ' sin ingreso verificado'}.`
      : 'Sin fiador solidario.'
  } Análisis matemático local.`;
  return { verdict, analysis };
}

async function handleCreditScoring(body: AiBody) {
  const income = Number(body.income) || 0;
  const installment = Number(body.monthlyInstallmentUsd) || 0;
  const guarantorIncome = Number(body.guarantorIncomeUsd) || 0;
  const hasGuarantor = !!body.hasGuarantor;
  if (income <= 0 || installment <= 0) {
    return { ok: false, error: 'Ingreso y cuota son obligatorios.' };
  }
  const local = localCredit(income, installment, guarantorIncome, hasGuarantor);

  const system =
    'Eres analista de riesgo crediticio para ventas de autos con reserva de dominio en Venezuela. Evalúa capacidad de pago con: cuota/ingreso del comprador (<=30% sano, 30-45% condicionado, >45% alto riesgo) y respaldo del fiador solidario. Responde SOLO JSON válido sin markdown: {"verdict":"VERDE"|"AMARILLO"|"ROJO","analysis":"máx. 40 palabras en español"}.';
  const user = `Ingreso mensual comprador: $${income}. Cuota mensual: $${installment}. Saldo financiado: $${Number(body.financedUsd) || 0}. Plazo: ${typeof body.termDescription === 'string' && body.termDescription ? body.termDescription.slice(0, 120) : `${Number(body.months) || 0} meses`}. Fiador solidario: ${hasGuarantor ? `SÍ, ingreso $${guarantorIncome || 'no declarado'}` : 'NO'}.`;

  const ai = await askAi(
    [
      { role: 'system', content: system },
      { role: 'user', content: user },
    ],
    true,
    'credit_scoring'
  );
  if (ai) {
    try {
      const raw = ai.text.replace(/```json|```/g, '').trim();
      const parsed = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1));
      const v = String(parsed?.verdict).toUpperCase();
      if ((v === 'VERDE' || v === 'AMARILLO' || v === 'ROJO') && parsed?.analysis) {
        // Salvaguarda: la IA no puede dar VERDE si el respaldo matemático dice ROJO
        const verdict: CreditVerdict = local.verdict === 'ROJO' && v === 'VERDE' ? 'AMARILLO' : v;
        return { ok: true, provider: ai.provider, verdict, analysis: String(parsed.analysis) };
      }
    } catch {
      /* JSON inválido: respaldo local */
    }
  }
  return { ok: true, provider: 'local', ...local };
}

export async function POST(req: Request) {
  if (!getSession(req)) return unauthorized();
  let body: AiBody;
  try {
    body = (await req.json()) as AiBody;
  } catch {
    return NextResponse.json({ ok: false, error: 'JSON inválido' }, { status: 400 });
  }

  if (body.mode === 'sales_pitch') return NextResponse.json(await handleSalesPitch(body));
  if (body.mode === 'parse_reminder') {
    const result = await handleParseReminder(body);
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  }
  if (body.mode === 'credit_scoring') {
    const result = await handleCreditScoring(body);
    return NextResponse.json(result, { status: result.ok ? 200 : 400 });
  }
  return NextResponse.json({ ok: false, error: 'mode no soportado' }, { status: 400 });
}
