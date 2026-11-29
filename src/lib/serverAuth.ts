import { createHmac, timingSafeEqual } from 'crypto';
import { NextResponse } from 'next/server';

export const SESSION_COOKIE = 'av_session';
const MAX_AGE_SECONDS = 12 * 60 * 60;

export interface SessionData {
  role: string;
  sellerId: string | null;
  sellerName: string | null;
}

// Secreto de firma: no debe depender de Supabase para poder iniciar sesión.
const secret = () =>
  process.env.AV_SESSION_SECRET ||
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  `av-session-${process.env.AGENCY_MASTER_PIN || '2026'}`;

const sign = (data: string) => createHmac('sha256', secret()).update(data).digest('base64url');

export function createSessionToken(data: SessionData): string {
  const body = Buffer.from(
    JSON.stringify({ ...data, exp: Date.now() + MAX_AGE_SECONDS * 1000 })
  ).toString('base64url');
  return `${body}.${sign(body)}`;
}

export function verifySessionToken(token: string | undefined | null): SessionData | null {
  if (!token || !secret()) return null;
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const expected = Buffer.from(sign(body));
  const given = Buffer.from(sig);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (typeof parsed.exp !== 'number' || parsed.exp < Date.now()) return null;
    return {
      role: String(parsed.role),
      sellerId: parsed.sellerId ?? null,
      sellerName: parsed.sellerName ?? null,
    };
  } catch {
    return null;
  }
}

/** Lee y valida la cookie `av_session` de la petición. */
export function getSession(req: Request): SessionData | null {
  const header = req.headers.get('cookie') || '';
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx > -1 && part.slice(0, idx).trim() === SESSION_COOKIE) {
      return verifySessionToken(part.slice(idx + 1).trim());
    }
  }
  return null;
}

export function setSessionCookie(res: NextResponse, data: SessionData) {
  res.cookies.set(SESSION_COOKIE, createSessionToken(data), {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: MAX_AGE_SECONDS,
    secure: process.env.NODE_ENV === 'production',
  });
}

export function clearSessionCookie(res: NextResponse) {
  res.cookies.set(SESSION_COOKIE, '', {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
    secure: process.env.NODE_ENV === 'production',
  });
}

export function safeEqualStr(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export const unauthorized = (message = 'Sesión no autorizada') =>
  NextResponse.json({ ok: false, error: message }, { status: 401 });

export const GENERIC_ERROR = 'No se pudo procesar la operación en el servidor';

export function serverError(context: string, err: unknown) {
  console.error(`[api] ${context}:`, err);
  return NextResponse.json({ ok: false, error: GENERIC_ERROR }, { status: 500 });
}
