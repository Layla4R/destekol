import Link from 'next/link';
import CampaignCard from '@/components/blocks/CampaignCard';
import { campaignCopy, campaignCountry } from '@/lib/campaign-copy';
import { acceptsDonations, PUBLIC_STATUSES } from '@/lib/campaign-lifecycle';
import { campaignFunding } from '@/lib/campaign-funding';
import Icon from '@/components/icons';
type Status = (typeof PUBLIC_STATUSES)[number];
export function ProjectStatus({ status, locale }: { status: Status; locale: string }) {
  const color = {
    ACTIVE: 'bg-emerald-50 text-emerald-800',
    IN_PROGRESS: 'bg-amber-50 text-amber-800',
    COMPLETED: 'bg-sky-50 text-sky-800',
  }[status];
  return (
    <span className={'inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold ' + color}>
      {status === 'ACTIVE' && <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" aria-hidden="true" />}
      {status === 'COMPLETED' && <Icon name="check" size={14} />}
      {campaignCopy(locale)[status]}
    </span>
  );
}
export default function ProjectCard({ campaign: c, locale, amounts = [], dict }: {
  campaign: any;
  locale: string;
  amounts?: number[];
  dict?: Record<string, string>;
}) {
  const t = campaignCopy(locale);
  const url = '/' + locale + '/campaigns/' + c.slug;
  const status: Status = c.campaignStatus;
  const open = acceptsDonations(c);
  const country = campaignCountry(c.country, locale);
  const goal = Math.max(0, Number(c.goalAmount) || 0);
  const raised = Math.max(0, Number(c.raisedAmount) || 0);
  const funding = campaignFunding(c.id, raised, goal, locale);
  const pct = funding?.percentage ?? (goal > 0 ? Math.min(100, Math.floor(100 * raised / goal)) : 0);
  const currency = c.currency || 'USD';
  const format = new Intl.NumberFormat(locale === 'ar' && currency === 'USD' ? 'en-US' : locale, {
    style: 'currency', currency, minimumFractionDigits: 0, maximumFractionDigits: 2,
  });
  const destination = status === 'COMPLETED' ? '#impact' : status === 'IN_PROGRESS' ? '#updates' : '';
  const details = (
    <Link className="giving-details" href={url + destination}>
      {status === 'COMPLETED' ? t.impact : status === 'IN_PROGRESS' ? t.updates : t.details}
      <Icon name={locale === 'ar' ? 'arrow-left' : 'arrow-right'} size={16} />
    </Link>
  );
  return (
    <article className="giving-card" dir={locale === 'ar' ? 'rtl' : 'ltr'}>
      <Link href={url} className="giving-cover" aria-label={c.title}>
        {c.coverImage ? <img src={c.coverImage} alt={c.title} loading="lazy" /> : <Icon name="hand-heart" size={44} />}
      </Link>
      <div className="giving-info">
        <div className="giving-meta">
          <ProjectStatus status={status} locale={locale} />
          {country && <span className="giving-location"><Icon name="map-pin" size={15} />{country}</span>}
        </div>
        <h3><Link href={url}>{c.title}</Link></h3>
        {c.summary && <p className="giving-summary">{c.summary}</p>}
        <div className="giving-footer">
          {(status === 'ACTIVE' || open) && (
            <div className="giving-funding">
              <div className="giving-figures">
                <div>{funding?.label ?? t.raised}<bdi>{format.format(funding?.amount ?? raised)}</bdi></div>
                {goal > 0 && <>
                  <strong dir="ltr">{pct}%</strong>
                  <div>{t.goal}<bdi>{format.format(goal)}</bdi></div>
                </>}
              </div>
              {goal > 0 && <div className="giving-track" role="progressbar" aria-label={c.title} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
                <span style={{width: pct + '%'}} />
              </div>}
            </div>
          )}
          {!open && status !== 'COMPLETED' && <p className="giving-closed">{t.closed}</p>}
          {open ? (
            <CampaignCard variant="quick" locale={locale} dict={dict} currency={currency} id={c.id}
              title={c.title} summary={c.summary} slug={c.slug} goalAmount={goal} raisedAmount={raised}
              donorCount={c.donorCount} amounts={amounts} defaultAmount={c.defaultAmount}>
              {details}
            </CampaignCard>
          ) : details}
        </div>
      </div>
    </article>
  );
}
