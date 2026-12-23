import { requireRoutePermission, accessErrorResponse } from '@/lib/admin-access';
import { getSupabase } from '@/lib/supabase';
import { NextRequest, NextResponse } from 'next/server';
import { prepareEditorialFields, impactChange } from '@/lib/campaign-lifecycle';
import { revalidatePath } from 'next/cache';
import { validateCampaignGallery } from '@/lib/campaign-gallery';
export async function GET(
  req: NextRequest,
  {
    params,
  }: {
    params: {
      id: string;
    };
  },
) {
  try {
    await requireRoutePermission(req);
  } catch (error) {
    return accessErrorResponse(error);
  }
  const supabase = getSupabase();
  const { data: campaign, error } = await supabase.from('Campaign').select('*').eq('id', params.id).maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!campaign) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  return NextResponse.json({ campaign });
}
export async function PATCH(
  req: NextRequest,
  {
    params,
  }: {
    params: {
      id: string;
    };
  },
) {
  let actor;
  try {
    actor = await requireRoutePermission(req);
  } catch (error) {
    return accessErrorResponse(error);
  }
  const body = await req.json();
  const data: any = {};
  if (body.gallery !== undefined) {
    try {
      data.gallery = validateCampaignGallery(body.gallery);
    } catch (error) {
      return NextResponse.json({ error: (error as Error).message }, { status: 400 });
    }
  }
  for (const key of [
    'title',
    'summary',
    'description',
    'category',
    'coverImage',
    'goalAmount',
    'defaultAmount',
    'country',
    'isFeatured',
    'isZakatable',
    'showPublicationDate',
  ]) {
    if (body[key] !== undefined) data[key] = body[key];
  }
  const supabase = getSupabase();
  const { data: current, error: readError } = await supabase
    .from('Campaign')
    .select('*')
    .eq('id', params.id)
    .maybeSingle();
  if (readError) return NextResponse.json({ error: 'Unable to read campaign' }, { status: 503 });
  if (!current) return NextResponse.json({ error: 'Not found' }, { status: 404 });
  if (body.revision !== undefined && current.revision !== body.revision)
    return NextResponse.json({ error: 'This campaign changed. Reload before saving.' }, { status: 409 });
  let changes;
  try {
    changes = body.impactAction
      ? impactChange(body, current, actor.id)
      : { ...data, ...prepareEditorialFields(body, current, actor.id), updatedAt: new Date().toISOString() };
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 400 });
  }
  if (body.impactAction === 'publish') {
    const impact = current.impactDraft;
    const keys = [...impact.photos, impact.video, impact.report].filter(
      (file) => file && !file.startsWith('https://'),
    );
    if (keys.length) {
      const bucket = supabase.storage.from('destekol-impact');
      const results = await Promise.all(keys.map((file) => bucket.exists(params.id + '/' + file)));
      if (results.some((result) => result.error || !result.data))
        return NextResponse.json({ error: 'Check the uploaded evidence before publishing.' }, { status: 400 });
    }
  }
  const { data: campaign, error } = await supabase
    .from('Campaign')
    .update(changes)
    .eq('id', params.id)
    .eq('revision', current.revision)
    .select('*')
    .single();
  if (error)
    return NextResponse.json(
      { error: error.code === 'PGRST116' ? 'Reload this campaign before saving.' : error.message },
      { status: error.code === 'PGRST116' ? 409 : 500 },
    );
  revalidatePath('/[locale]/campaigns', 'page');
  revalidatePath('/[locale]/campaigns/[slug]', 'page');
  return NextResponse.json({ campaign });
}
// Keep the former deletion endpoint compatible without deleting any history.
export async function DELETE(req: NextRequest, { params }: { params: { id: string } }) {
  let actor;
  try {
    actor = await requireRoutePermission(req);
  } catch (error) {
    return accessErrorResponse(error);
  }
  const { error } = await getSupabase()
    .from('Campaign')
    .update({
      campaignStatus: 'CANCELLED',
      fundraisingStatus: 'CLOSED',
      isActive: false,
      editedBy: actor.id,
      updatedAt: new Date().toISOString(),
    })
    .eq('id', params.id)
    .select('id')
    .single();
  if (error) return NextResponse.json({ error: 'Unable to cancel campaign.' }, { status: 409 });
  revalidatePath('/[locale]/campaigns', 'layout');
  return NextResponse.json({ ok: true });
}
