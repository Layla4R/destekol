import { campaignCopy } from '@/lib/campaign-copy';
import {
  readCampaignPlan,
  campaignPlanErrors,
  PLAN_FIELDS,
  budgetTotal,
  type PlanLocale,
} from '@/lib/campaign-plan';
import { getCampaignPlanCopy } from '@/lib/campaign-plan-copy';
import { formatCurrency } from '@/lib/format';
export default function CampaignPlanDetails({
  plan: input,
  locale,
  goal,
  currency,
  category,
}: {
  plan: unknown;
  locale: string;
  goal: number;
  currency: string;
  category: string;
}) {
  const plan = readCampaignPlan(input),
    copy = getCampaignPlanCopy(locale);
  const published =
    plan.approved &&
    !!plan.approvedAt &&
    !!plan.approvedBy &&
    campaignPlanErrors(plan, goal, category).length === 0;
  if (!published)
    return (
      <section className="campaign-detail-section campaign-plan-pending">
        <h2>{copy.plan}</h2>
        <p>{copy.pending}</p>
      </section>
    );
  const language = (['ar', 'tr', 'en', 'fr'].includes(locale) ? locale : 'en') as PlanLocale,
    texts = plan.texts[language];
  const localDate = (date: string) => new Intl.DateTimeFormat(locale, { timeZone: 'UTC' }).format(new Date(date));
  return (
    <section className="campaign-detail-section">
      <h2>{copy.plan}</h2>

      <dl className="campaign-plan-facts">
        {[
          [
            copy.target,
            `${new Intl.NumberFormat(locale).format(plan.targetBeneficiaries!)} ${texts.beneficiaryUnit}`,
          ],
          [copy.start, plan.implementationStart && localDate(plan.implementationStart)],
          [copy.end, plan.implementationEnd && localDate(plan.implementationEnd)],
        ]
          .filter(([, value]) => value)
          .map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
      </dl>
      <div className="campaign-plan-narrative">
        {PLAN_FIELDS.filter(
          ([key]) =>
            key !== 'beneficiaryUnit' &&
            (!plan.simplified ||
              ['location', 'selectionCriteria', 'needEvidence', 'healthReview'].includes(key)) &&
            texts[key],
        ).map(([key]) => (
          <section key={key}>
            <h3>{copy.fields[key]}</h3>
            <p>{texts[key]}</p>
            {key === 'needEvidence' && plan.needSourceUrl && (
              <a href={plan.needSourceUrl} target="_blank" rel="noopener noreferrer">
                {copy.source} ↗
              </a>
            )}
          </section>
        ))}
      </div>
      {plan.simplified && plan.budget.length === 1 && !plan.budget[0].labels[language] ? (
        <dl className="campaign-plan-facts">
          <div>
            <dt>{campaignCopy(language).quantity}</dt>
            <dd>{new Intl.NumberFormat(locale).format(plan.budget[0].quantity)}</dd>
          </div>
          <div>
            <dt>{copy.unit}</dt>
            <dd>
              {new Intl.NumberFormat(locale, { style: 'currency', currency }).format(plan.budget[0].unitCost)}
            </dd>
          </div>
        </dl>
      ) : (
        <>
          <h3 className="campaign-budget-title">
            {copy.budget} · {currency}
          </h3>
          <div className={plan.simplified ? 'campaign-budget-scroll campaign-item-prices' : 'campaign-budget-scroll'}>
            <table>
              <thead>
                <tr>
                  {[copy.item, copy.quantity, copy.unit, copy.total].map((label) => (
                    <th key={label}>{label}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {plan.budget.map((row, i) => (
                  <tr key={i}>
                    <td>{row.labels[language]}</td>
                    <td>{new Intl.NumberFormat(locale).format(row.quantity)}</td>
                    <td>{formatCurrency(row.unitCost, currency, locale)}</td>
                    <td>
                      {formatCurrency(Math.round(row.quantity * row.unitCost * 100) / 100, currency, locale)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <th colSpan={3}>{copy.total}</th>
                  <td>{formatCurrency(budgetTotal(plan), currency, locale)}</td>
                </tr>
              </tfoot>
            </table>
          </div>
          {plan.simplified && currency.toUpperCase() === 'USD' && <p className="campaign-item-prices-note">{{
            ar: 'الأسعار بالدولار الأمريكي، وقابلة للتحديث بحسب الظروف الميدانية.',
            en: 'Prices are in US dollars and may change with conditions on the ground.',
            fr: 'Les prix sont en dollars américains et peuvent évoluer selon les conditions sur le terrain.',
            tr: 'Fiyatlar ABD doları cinsindendir ve sahadaki koşullara göre güncellenebilir.',
          }[language]}</p>}
        </>
      )}
    </section>
  );
}
