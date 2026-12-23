// lib/services/campaign.service.ts
import { getSupabaseOrNull } from '@/lib/supabase';
import { cache } from 'react';
export async function getPublicCampaigns(locale: string) {
  const supabase = getSupabaseOrNull();
  if (!supabase) return [];
  const { data: campaigns } = await supabase
    .from('Campaign')
    .select(
      'id, slug, title, summary, coverImage, goalAmount, raisedAmount, donorCount, defaultAmount, category, country, isFeatured, currency, campaignStatus, fundraisingStatus, endDate',
    )
    .in('campaignStatus', ['ACTIVE', 'IN_PROGRESS', 'COMPLETED'])
    .order('isFeatured', { ascending: false })
    .order('createdAt', { ascending: false })
    .order('id', { ascending: true });
  if (!campaigns || campaigns.length === 0) return [];
  if (locale === 'ar') return campaigns;
  const ids = campaigns.map((c) => c.id);
  const { data: translations } = await supabase
    .from('CampaignTranslation')
    .select('campaignId, title, summary')
    .eq('locale', locale)
    .in('campaignId', ids);
  if (translations && translations.length > 0) {
    const transMap = new Map(translations.map((t) => [t.campaignId, t]));
    return campaigns.map((c) => {
      const t = transMap.get(c.id);
      return t ? { ...c, title: t.title, summary: t.summary } : c;
    });
  }
  return campaigns;
}
export const getCampaignDetails = cache(async (slug: string, locale: string) => {
  const supabase = getSupabaseOrNull();
  if (!supabase) return null;
  const { data: campaign } = await supabase
    .from('Campaign')
    .select(
      'id,slug,title,summary,description,coverImage,goalAmount,raisedAmount,donorCount,defaultAmount,category,country,currency,campaignStatus,fundraisingStatus,endDate,projectPlan,gallery,publishedAt,updatedAt,accountability,publishedImpact,newsIds',
    )
    .eq('slug', slug)
    .in('campaignStatus', ['ACTIVE', 'IN_PROGRESS', 'COMPLETED'])
    .maybeSingle();
  if (!campaign) return null;
  let displayTitle = campaign.title;
  let displaySummary = campaign.summary;
  let displayDescription = campaign.description;
  if (locale !== 'ar') {
    const { data: trans } = await supabase
      .from('CampaignTranslation')
      .select('title, summary, description')
      .eq('campaignId', campaign.id)
      .eq('locale', locale)
      .maybeSingle();
    if (trans) {
      if (trans.title) displayTitle = trans.title;
      if (trans.summary) displaySummary = trans.summary;
      if (trans.description) displayDescription = trans.description;
    }
  }
  const { data: updates } = await supabase
    .from('CampaignUpdate')
    .select('*')
    .eq('campaignId', campaign.id)
    .order('createdAt', { ascending: false });
  const news = campaign.newsIds?.length
    ? ((
        await supabase
          .from('NewsPost')
          .select('id,slug,title,publishedAt')
          .in('id', campaign.newsIds)
          .eq('isPublished', true)
          .order('publishedAt', { ascending: false })
      ).data ?? [])
    : [];
  if (news.length && locale !== 'ar') {
    const { data } = await supabase
      .from('NewsPostTranslation')
      .select('postId,title')
      .in(
        'postId',
        news.map((post) => post.id),
      )
      .eq('locale', locale);
    for (const post of news) post.title = data?.find((t) => t.postId === post.id)?.title || post.title;
  }
  return {
    ...campaign,
    news,
    displayTitle,
    displaySummary,
    displayDescription,

    updates: updates || [],
  };
});
