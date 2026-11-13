import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const BUCKET = 'autovitrina-media';
const MAX_BYTES = 20 * 1024 * 1024;

export async function POST(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) {
    return NextResponse.json({ error: 'Supabase no configurado en el servidor.' }, { status: 503 });
  }

  const form = await req.formData().catch(() => null);
  const file = form?.get('file');
  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'Falta el archivo (campo "file").' }, { status: 400 });
  }
  if (!/^(image|video)\//.test(file.type)) {
    return NextResponse.json({ error: 'Solo se permiten imágenes o videos.' }, { status: 400 });
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json({ error: 'El archivo supera 20 MB.' }, { status: 413 });
  }

  const ext = (file.name.split('.').pop() || file.type.split('/')[1] || 'bin')
    .replace(/[^a-z0-9]/gi, '')
    .toLowerCase();
  const path = `${new Date().toISOString().slice(0, 10)}/${Date.now()}-${Math.random()
    .toString(36)
    .slice(2, 9)}.${ext}`;

  const db = createClient(url, key, { auth: { persistSession: false } });
  const { error } = await db.storage
    .from(BUCKET)
    .upload(path, Buffer.from(await file.arrayBuffer()), {
      contentType: file.type,
      cacheControl: '31536000',
      upsert: false,
    });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const { data } = db.storage.from(BUCKET).getPublicUrl(path);
  return NextResponse.json({ url: data.publicUrl });
}
