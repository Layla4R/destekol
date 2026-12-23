import { requireRoutePermission, accessErrorResponse } from '@/lib/admin-access';
import { getSupabase } from '@/lib/supabase';
import { NextRequest, NextResponse } from 'next/server';
import { prepareEditorialFields } from '@/lib/campaign-lifecycle';
import { validateCampaignGallery } from '@/lib/campaign-gallery';
export async function GET(req: Request) {
  try {
    await requireRoutePermission(req);
  } catch (error) {
    return accessErrorResponse(error);
  }
  const supabase = getSupabase();
  const { data: campaigns, error } = await supabase
    .from('Campaign')
    .select(
      'id, campaignStatus, fundraisingStatus, title, slug, category, country, goalAmount, raisedAmount, donorCount, isActive, isFeatured, isZakatable, defaultAmount, coverImage, createdAt',
    )
    .order('createdAt', { ascending: false })
    .limit(500);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ campaigns });
}
export async function POST(req: NextRequest) {
  let actor;
  try {
    actor = await requireRoutePermission(req);
  } catch (error) {
    return accessErrorResponse(error);
  }
  const body = await req.json();
  const {
    title,
    slug,
    summary,
    description,
    category,
    coverImage,
    goalAmount,
    defaultAmount,
    country,
    isFeatured,
    isZakatable,
  } = body;
  if (!title || !slug || !goalAmount) {
    return NextResponse.json({ error: 'Title, slug and goal amount are required.' }, { status: 400 });
  }
  const cleanSlug = String(slug)
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9\-_]/g, '');
  if (!cleanSlug)
    return NextResponse.json(
      { error: 'Invalid slug — use lowercase letters, numbers and hyphens.' },
      { status: 400 },
    );
  const supabase = getSupabase();
  let fields;
  let gallery;
  try {
    gallery = validateCampaignGallery(body.gallery ?? []);
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 400 });
  }
  try {
    fields = prepareEditorialFields(body, null, actor.id);
  } catch (error) {
    return NextResponse.json({ error: (error as Error).message }, { status: 400 });
  }
  const { data: existing } = await supabase.from('Campaign').select('id').eq('slug', cleanSlug).maybeSingle();
  if (existing) return NextResponse.json({ error: 'A campaign with this slug already exists.' }, { status: 400 });
  const { data: campaign, error } = await supabase
    .from('Campaign')
    .insert({
      title,
      slug: cleanSlug,
      summary: summary || '',
      description: description || '',
      ...fields,
      gallery,
      category: category || 'general',
      coverImage: coverImage || null,
      goalAmount,

      isFeatured: isFeatured ?? false,
      isZakatable: isZakatable ?? false,
      country: country || null,
      defaultAmount: defaultAmount != null ? defaultAmount : 25,
      showPublicationDate: body.showPublicationDate ?? true,
    })
    .select('*')
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ campaign });
}
