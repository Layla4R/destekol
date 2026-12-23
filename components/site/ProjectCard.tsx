import Link from 'next/link';
import Image from 'next/image';
import { campaignCopy, campaignCountry } from '@/lib/campaign-copy';
import { acceptsDonations, PUBLIC_STATUSES } from '@/lib/campaign-lifecycle';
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
      {status === 'COMPLETED' && <Icon name="check" size={14} />}
      {campaignCopy(locale)[status]}
    </span>
  );
}
export default function ProjectCard({ campaign: c, locale }: { campaign: any; locale: string }) {
  const t = campaignCopy(locale),
    url = '/' + locale + '/campaigns/' + c.slug,
    status: Status = c.campaignStatus,
    open = acceptsDonations(c);
  const money = (value: number) =>
    new Intl.NumberFormat(locale, { style: 'currency', currency: c.currency, minimumFractionDigits: 0 }).format(
      value,
    );
  const donate = { ar: 'تبرع الآن', en: 'Donate now', tr: 'Bağış yap', fr: 'Faire un don' }[locale];
  return (
    <article className="flex items-start gap-4 rounded-2xl bg-white border border-line p-4 shadow-sm sm:p-5">
      {c.coverImage && (
        <Link href={url} className="relative shrink-0 w-20 sm:w-36 aspect-[4/3] rounded-xl overflow-hidden">
          <Image fill sizes="144px" src={c.coverImage} alt={c.title} className="object-cover" />
        </Link>
      )}
      <div className="min-w-0 flex-1 space-y-2 [overflow-wrap:anywhere]">
        <div className="flex items-center gap-2 flex-wrap">
          <ProjectStatus status={status} locale={locale} />
          <span className="text-xs text-muted">{campaignCountry(c.country, locale)}</span>
        </div>
        <h3 className="text-ink font-extrabold text-lg">
          <Link href={url}>{c.title}</Link>
        </h3>
        <p className="text-sm leading-relaxed text-muted line-clamp-3">{c.summary}</p>
        {status === 'ACTIVE' && (
          <p className="text-sm text-ink">
            {t.raised} <bdi>{money(c.raisedAmount)}</bdi> · {t.goal} <bdi>{money(c.goalAmount)}</bdi>
          </p>
        )}
        {!open && status !== 'COMPLETED' && <p className="text-sm text-muted">{t.closed}</p>}
        <div className="flex flex-wrap gap-2 pt-2 text-center text-sm font-bold">
          {open && (
            <Link
              href={url + '#donate'}
              className="grow rounded-xl bg-brand px-3 py-3 text-white hover:bg-brand-dark"
            >
              {donate}
            </Link>
          )}
          {(status !== 'ACTIVE' || !open) && (
            <Link
              className="grow rounded-xl bg-slate-50 border border-line text-brand px-3 py-3 hover:bg-brand/10"
              href={url + (status === 'COMPLETED' ? '#impact' : status === 'IN_PROGRESS' ? '#updates' : '')}
            >
              {status === 'COMPLETED' ? t.impact : status === 'IN_PROGRESS' ? t.updates : t.details}
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
