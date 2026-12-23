import { requirePermission, accessErrorResponse } from '@/lib/admin-access';
import { getSupabase } from '@/lib/supabase';
import { validId, impactBucket } from '@/lib/campaign-media';
import { impactFile } from '@/lib/campaign-lifecycle';
export const dynamic = 'force-dynamic';
export async function GET(req: Request, { params: { id, file } }: { params: { id: string; file: string } }) {
  const missing = () => new Response(null, { status: 404 });
  if (!validId(id) || !impactFile.test(file)) return missing();
  const db = getSupabase();
  const { data } = await db.from('Campaign').select('publishedImpact,campaignStatus').eq('id', id).maybeSingle();
  if (!data) return missing();
  const p = data.publishedImpact;
  const published =
    ['IN_PROGRESS', 'COMPLETED'].includes(data.campaignStatus) &&
    p?.approvedAt &&
    p?.approvedBy &&
    [...p.photos, p.video, p.report].includes(file);
  if (!published) {
    if (!new URL(req.url).searchParams.has('preview')) return missing();
    try {
      await requirePermission('campaigns.edit', req, id);
    } catch (e) {
      return accessErrorResponse(e);
    }
  }
  const { data: link } = await db.storage
    .from(impactBucket)
    .createSignedUrl(id + '/' + file, 60, { download: file.endsWith('.pdf') });
  if (!link) return missing();
  return new Response(null, {
    status: 307,
    headers: { Location: link.signedUrl, 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex' },
  });
}
