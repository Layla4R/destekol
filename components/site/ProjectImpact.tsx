import { campaignCopy } from '@/lib/campaign-copy';
import { mediaUrl, type Impact, type Accountability } from '@/lib/campaign-lifecycle';
import type { PlanLocale } from '@/lib/campaign-plan';
import { DESTEKOL_LEGAL_NAME } from '@/lib/public-contact';
import Link from 'next/link';
import CampaignGallery from './CampaignGallery';
function date(value: string, locale: string) {
  return value ? new Date(value).toLocaleDateString(locale, { dateStyle: 'long', timeZone: 'UTC' }) : '';
}
function Documents({ items, label }: { items?: string[]; label: string }) {
  return items?.map((url, i) => (
    <a
      key={url}
      className="block text-brand underline my-2 break-words"
      rel="noopener noreferrer"
      target="_blank"
      href={url}
    >
      {label} · {new URL(url).hostname} {i + 1} ↗
    </a>
  ));
}
export function Publication({
  locale,
  country,
  info,
  published,
  showPublished = true,
  updated,
}: {
  locale: string;
  country: string;
  info: Accountability;
  published: string;
  showPublished?: boolean;
  updated: string;
}) {
  const t = campaignCopy(locale);
  return (
    <section className="campaign-detail-section text-sm">
      <div className="text-muted mb-2">{t.publisher}</div>
      <Link href={'/' + locale + '/about'} className="block font-bold text-brand" dir="auto">
        {DESTEKOL_LEGAL_NAME}
      </Link>
      <dl className="space-y-3 border-t border-line pt-4 mt-4">
        {[
          [t.reviewer, info.reviewedBy],
          ...(showPublished ? [[t.published, date(published, locale)]] : []),
          [t.updated, date(updated, locale)],
          [t.country, country],
        ].map(
          ([label, v]) =>
            v && (
              <div key={label} className="flex flex-wrap justify-between gap-2">
                <dt className="text-muted">{label}</dt>
                <dd>{v}</dd>
              </div>
            ),
        )}
      </dl>
      <Documents items={info.documents} label={t.documents} />
      <Documents items={info.accreditations} label={t.links} />
    </section>
  );
}
export default function ProjectImpact({
  id,
  locale,
  title,
  currency,
  impact,
}: {
  id: string;
  locale: string;
  title: string;
  currency: string;
  impact?: Impact;
}) {
  const t = campaignCopy(locale);
  if (!impact)
    return (
      <section id="impact" className="campaign-detail-section scroll-mt-32">
        <h2>{t.heading}</h2>
        <p>{t.pending}</p>
      </section>
    );
  const local = impact.texts[locale as PlanLocale],
    fallback = Object.values(impact.texts);
  const results = local?.results || fallback.find((x) => x.results)?.results,
    location = local?.location || fallback.find((x) => x.location)?.location;
  const number = (v: number | null) => (v == null ? '' : new Intl.NumberFormat(locale).format(v));
  const values = [
    date(impact.start, locale),
    date(impact.end, locale),
    number(impact.quantity),
    number(impact.beneficiaries),
    number(impact.families),
    impact.expenditure == null
      ? ''
      : new Intl.NumberFormat(locale, { currency, style: 'currency' }).format(impact.expenditure),
    location,
  ];
  return (
    <section id="impact" className="campaign-detail-section scroll-mt-32">
      <h2>{t.heading}</h2>
      <dl className="campaign-plan-facts">
        {values.map(
          (value, i) =>
            value && (
              <div key={i}>
                <dt>{t.stats[i]}</dt>
                <dd dir="auto">{value}</dd>
              </div>
            ),
        )}
      </dl>
      {results && <p dir="auto">{results}</p>}
      {impact.photos.length > 0 && (
        <CampaignGallery
          images={impact.photos.map((f) => mediaUrl(id, f))}
          title={title + ' · ' + t.photos}
          locale={locale}
          heading={t.photos}
        />
      )}
      {impact.video &&
        (impact.video.startsWith('https://') ? (
          <a
            className="my-4 block text-brand underline"
            href={impact.video}
            target="_blank"
            rel="noopener noreferrer"
          >
            {t.video} ↗
          </a>
        ) : (
          <video
            className="w-full rounded-xl my-4"
            aria-label={t.video}
            controls
            playsInline
            preload="metadata"
            src={mediaUrl(id, impact.video)}
          />
        ))}
      {impact.report && (
        <a className="block my-4 font-bold text-brand underline" href={mediaUrl(id, impact.report)}>
          {t.report} ↓
        </a>
      )}
      <Documents items={impact.evidence} label={t.evidence} />
    </section>
  );
}
