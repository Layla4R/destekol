import { acceptsDonations, readAccountability } from '@/lib/campaign-lifecycle';
import { campaignCopy, campaignCountry } from '@/lib/campaign-copy';
import { ProjectStatus } from '@/components/site/ProjectCard';
import ProjectImpact, { Publication } from '@/components/site/ProjectImpact';
import CampaignCard from '@/components/blocks/CampaignCard';
import CampaignPlanDetails from '@/components/site/CampaignPlanDetails';
import CampaignGallery from '@/components/site/CampaignGallery';
import { readCampaignGallery } from '@/lib/campaign-gallery';
import Icon from '@/components/icons';
import { categoryMeta } from '@/lib/categories';
import { normalizeDestekolBrandCopy } from '@/lib/destekol-brand-copy';
import { getCampaignPlanCopy } from '@/lib/campaign-plan-copy';
import { readCampaignPlan, campaignPlanErrors } from '@/lib/campaign-plan';
import { loadTranslations, LOCALES } from '@/lib/i18n';
import { getRequestSite } from '@/lib/request-site';
import { getCampaignDetails } from '@/lib/services/campaign.service';
import { DESTEKOL_LEGAL_NAME } from '@/lib/public-contact';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
export const revalidate = 300;
const cleanText = (value: unknown) => (typeof value === 'string' ? value.replace(/<[^>]*>/g, ' ').trim() : '');
type Params = { slug: string; locale: string };
export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const raw = await getCampaignDetails(params.slug, params.locale);
  if (!raw) return { robots: { index: false, follow: false } };
  const campaign = normalizeDestekolBrandCopy(raw, params.locale),
    siteUrl = getRequestSite().url;
  const title = campaign.displayTitle || campaign.title,
    description = cleanText(campaign.displaySummary || campaign.summary),
    url = `${siteUrl}/${params.locale}/campaigns/${campaign.slug}`;
  const image = campaign.coverImage || `${siteUrl}/brand/destekol-legal-logo-v5.png`;
  return {
    title,
    description,
    alternates: {
      canonical: url,
      languages: Object.fromEntries(
        LOCALES.map((locale) => [locale, `${siteUrl}/${locale}/campaigns/${campaign.slug}`]),
      ),
    },
    openGraph: {
      type: 'website',
      url,
      siteName: 'Destekol',
      title,
      description,
      images: [{ url: image, alt: title }],
    },
    twitter: { card: 'summary_large_image', title, description, images: [image] },
  };
}
export default async function CampaignDetailPage({ params }: { params: Params }) {
  const { slug, locale } = params;
  const [raw, dict] = await Promise.all([getCampaignDetails(slug, locale), loadTranslations(locale)]);
  if (!raw) notFound();
  const campaign = normalizeDestekolBrandCopy(raw, locale),
    copy = getCampaignPlanCopy(locale),
    cat = categoryMeta(campaign.category, locale);
  const title = campaign.displayTitle || campaign.title,
    summary = cleanText(campaign.displaySummary || campaign.summary);
  // Full descriptions must not be replaced by the short card appeal.
  const description = cleanText(campaign.displayDescription || campaign.description) || summary;
  const goal = Number(campaign.goalAmount) || 0,
    raised = Number(campaign.raisedAmount) || 0,
    currency = campaign.currency || 'USD';
  const plan = readCampaignPlan(campaign.projectPlan);
  const published =
    plan.approved &&
    !!plan.approvedAt &&
    !!plan.approvedBy &&
    campaignPlanErrors(plan, goal, campaign.category).length === 0;
  const country = campaignCountry(campaign.country, locale),
    t = campaignCopy(locale);
  const open = acceptsDonations(campaign),
    status = campaign.campaignStatus;
  const impact =
    campaign.publishedImpact?.approvedAt && campaign.publishedImpact.approvedBy
      ? campaign.publishedImpact
      : undefined;
  const site = getRequestSite().url,
    url = `${site}/${locale}/campaigns/${campaign.slug}`;
  const schema = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': site + '/#organization',
        name: DESTEKOL_LEGAL_NAME,
        url: site + '/' + locale + '/about',
      },
      {
        '@type': 'WebPage',
        name: title,
        description: summary,
        image: campaign.coverImage ? new URL(campaign.coverImage, site).href : undefined,
        datePublished: campaign.publishedAt || undefined,
        dateModified: campaign.updatedAt,
        url,
        inLanguage: locale,
        publisher: { '@id': site + '/#organization' },
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          [dict['nav.home'] || 'Destek Ol', site + '/' + locale],
          [t.title, site + '/' + locale + '/campaigns'],
          [title, url],
        ].map(([name, item], i) => ({ '@type': 'ListItem', position: i + 1, name, item })),
      },
    ],
  };
  const about = [
    description,
    ...(published && plan.simplified
      ? [
          plan.texts[locale as keyof typeof plan.texts]?.overview,
          plan.texts[locale as keyof typeof plan.texts]?.activities,
        ]
      : []),
  ]
    .filter((v, i, all) => v && all.indexOf(v) === i)
    .join('\n\n');
  const money = (n: number) =>
    new Intl.NumberFormat(locale, { style: 'currency', currency, minimumFractionDigits: 0 }).format(n);
  return (
    <div className="campaign-detail-page" dir={locale === 'ar' ? 'rtl' : 'ltr'}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }}
      />
      <div className="campaign-detail-container">
        <nav className="campaign-detail-breadcrumb" aria-label="Breadcrumb">
          <Link href={`/${locale}`}>
            {dict['nav.home'] ||
              ({ ar: 'الرئيسية', tr: 'Ana Sayfa', en: 'Home', fr: 'Accueil' } as Record<string, string>)[locale]}
          </Link>
          <span>/</span>
          <Link href={`/${locale}/campaigns`}>
            {dict['nav.campaigns'] ||
              ({ ar: 'الحملات', tr: 'Kampanyalar', en: 'Campaigns', fr: 'Campagnes' } as Record<string, string>)[
                locale
              ]}
          </Link>
          <span>/</span>
          <span>{title}</span>
        </nav>
        <div className="campaign-detail-layout">
          <header className="campaign-detail-hero">
            {campaign.coverImage && (
              <div className="campaign-detail-cover">
                <Image
                  src={campaign.coverImage}
                  alt={title}
                  fill
                  priority
                  sizes="(max-width: 1023px) 100vw, 900px"
                  className="object-cover"
                />
              </div>
            )}
            <div className="campaign-detail-tags">
              <span>
                <Icon name={cat.icon} size={15} />
                {cat.label}
              </span>
              {country && (
                <span>
                  <Icon name="map-pin" size={15} />
                  {country}
                </span>
              )}
            </div>
            <ProjectStatus status={status} locale={locale} />
            <h1>{title}</h1>
            <p>{summary}</p>
          </header>
          <aside className="campaign-detail-donation" aria-label={open ? copy.widget : t.closed}>
            <div id="donate" className="campaign-detail-widget">
              {open ? (
                <>
                  <h2>{copy.widget}</h2>
                  <CampaignCard
                    variant="destekol"
                    currency={currency}
                    id={campaign.id}
                    slug={campaign.slug}
                    title={title}
                    summary={summary}
                    coverImage={null}
                    goalAmount={goal}
                    raisedAmount={raised}
                    donorCount={campaign.donorCount || 0}
                    category={campaign.category}
                    country={campaign.country}
                    locale={locale}
                    dict={dict}
                    amounts={[10, 25, 50, 100, 250]}
                    defaultAmount={Number(campaign.defaultAmount) > 0 ? Number(campaign.defaultAmount) : 25}
                  />
                  <div className="campaign-detail-funding-state">
                    <span>{t[status as 'ACTIVE' | 'IN_PROGRESS']}</span>
                    {raised === 0 && <p>{copy.zero}</p>}
                  </div>
                </>
              ) : (
                <>
                  <h2>{t.closed}</h2>
                  <div className="p-5 space-y-5">
                    <dl className="space-y-4">
                      {[
                        [t.goal, money(goal)],
                        [t.raised, money(raised)],
                      ].map(([k, v]) => (
                        <div key={k} className="flex justify-between flex-wrap gap-2">
                          <dt>{k}</dt>
                          <dd className="font-bold">{v}</dd>
                        </div>
                      ))}
                    </dl>
                    {status !== 'ACTIVE' && (
                      <a
                        className="block text-center bg-brand text-white p-3 rounded-xl font-bold"
                        href={status === 'COMPLETED' ? '#impact' : '#updates'}
                      >
                        {status === 'COMPLETED' ? t.impact : t.updates}
                      </a>
                    )}
                  </div>
                </>
              )}
            </div>
          </aside>
          <div className="campaign-detail-content">
            {about !== summary && (
              <section className="campaign-detail-section">
                <h2>{copy.about}</h2>
                <p>{about}</p>
              </section>
            )}
            <CampaignPlanDetails
              plan={campaign.projectPlan}
              locale={locale}
              goal={goal}
              currency={currency}
              category={campaign.category}
            />
            <div id="updates" className="grid gap-5 scroll-mt-32">
              {status !== 'ACTIVE' && (
                <ProjectImpact
                  id={campaign.id}
                  title={title}
                  locale={locale}
                  currency={currency}
                  impact={impact}
                />
              )}
              {campaign.news.length > 0 && (
                <section className="campaign-detail-section">
                  <h2>{t.news}</h2>
                  {campaign.news.map((post) => (
                    <Link
                      className="block text-brand underline my-3"
                      key={post.id}
                      href={`/${locale}/news/${post.slug}`}
                    >
                      {post.title}
                    </Link>
                  ))}
                </section>
              )}
              {campaign.updates?.length > 0 && (
                <section className="campaign-detail-section">
                  <h2>{copy.updates}</h2>
                  <div className="campaign-detail-updates">
                    {campaign.updates.map((update: any) => (
                      <article key={update.id}>
                        <time dateTime={update.createdAt}>
                          {new Date(update.createdAt).toLocaleDateString(locale, { timeZone: 'UTC' })}
                        </time>
                        <h3>{update.title}</h3>
                        <p>{update.body}</p>
                      </article>
                    ))}
                  </div>
                </section>
              )}
            </div>
            <CampaignGallery images={readCampaignGallery(campaign.gallery)} title={title} locale={locale} />
            <Publication
              locale={locale}
              info={readAccountability(campaign.accountability)}
              country={country}
              published={campaign.publishedAt}
              updated={campaign.updatedAt}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
