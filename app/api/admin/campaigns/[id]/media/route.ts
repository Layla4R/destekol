import { requireRoutePermission, requirePermission, accessErrorResponse } from '@/lib/admin-access';
import { getSupabase } from '@/lib/supabase';
import { validId, validateImpactFile, impactBucket } from '@/lib/campaign-media';
import { NextResponse } from 'next/server';
export async function POST(req: Request, { params: { id } }: { params: { id: string } }) {
  try {
    await requireRoutePermission(req);
    await requirePermission('media.upload', req, id);
  } catch (e) {
    return accessErrorResponse(e);
  }
  if (!validId(id) || Number(req.headers.get('content-length')) > 51 * 1024 * 1024)
    return NextResponse.json({ error: 'Invalid request.' }, { status: 400 });
  const db = getSupabase();
  const { data } = await db.from('Campaign').select('id').eq('id', id).maybeSingle();
  if (!data) return NextResponse.json({ error: 'Campaign unavailable.' }, { status: 404 });
  try {
    const file = (await req.formData()).get('file');
    if (!file || typeof file === 'string') throw Error('Select a file.');
    const bytes = Buffer.from(await file.arrayBuffer());
    const key = crypto.randomUUID() + '.' + validateImpactFile(file.type, bytes);
    const { error } = await db.storage
      .from(impactBucket)
      .upload(id + '/' + key, bytes, { contentType: file.type, upsert: false });
    if (error) return NextResponse.json({ error: 'Upload failed.' }, { status: 503 });
    return NextResponse.json({ key });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message }, { status: 400 });
  }
}
