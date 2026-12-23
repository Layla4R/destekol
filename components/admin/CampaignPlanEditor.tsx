'use client';
import { useState } from 'react';
import {
  PLAN_LOCALES,
  budgetTotal,
  campaignPlanErrors,
  type CampaignPlan,
  type PlanLocale,
} from '@/lib/campaign-plan';
export const field =
  'block mt-1.5 w-full min-w-0 rounded-xl border border-line bg-white p-3 text-sm font-normal text-ink focus:ring-2 focus:ring-brand/30';
export function Languages({ value, onChange }: { value: PlanLocale; onChange: (l: PlanLocale) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {PLAN_LOCALES.map((l) => (
        <button
          type="button"
          key={l}
          aria-pressed={value === l}
          onClick={() => onChange(l)}
          className={`rounded-lg border px-4 py-2 ${value === l ? 'bg-brand text-white' : 'bg-white'}`}
        >
          {{ ar: 'العربية', tr: 'Türkçe', en: 'English', fr: 'Français' }[l]}
        </button>
      ))}
    </div>
  );
}
export function Links({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string[];
  onChange: (links: string[]) => void;
}) {
  return (
    <label>
      {label}
      <textarea
        dir="ltr"
        rows={2}
        className={field}
        placeholder="One HTTPS link per line"
        value={value.join('\n')}
        onChange={(e) => onChange(e.target.value.split('\n'))}
      />
    </label>
  );
}
export default function CampaignPlanEditor({
  value,
  onChange,
  goal,
  currency,
  category,
}: {
  value: CampaignPlan;
  onChange: (p: CampaignPlan) => void;
  goal: number;
  currency: string;
  category: string;
}) {
  const [locale, setLocale] = useState<PlanLocale>('ar');
  const update = (patch: Partial<CampaignPlan>) =>
    onChange({ ...value, ...patch, approved: false, approvedAt: '', approvedBy: '' });
  const errors = campaignPlanErrors(value, goal, category);
  const textField = (key: keyof typeof value.texts.ar, label: string) => (
    <label>
      {label}
      <input
        dir={locale === 'ar' ? 'rtl' : 'ltr'}
        className={field}
        value={value.texts[locale][key]}
        onChange={(e) =>
          update({ texts: { ...value.texts, [locale]: { ...value.texts[locale], [key]: e.target.value } } })
        }
      />
    </label>
  );
  return (
    <section className="space-y-5 rounded-2xl border border-line bg-slate-50 p-4 sm:p-5 text-sm">
      <h2 className="font-bold text-lg">Targets & implementation</h2>
      {value.budget.map((row, i) => (
        <div key={i} className="grid gap-4 sm:grid-cols-3">
          {(['unitCost', 'quantity'] as const).map((key) => (
            <label key={key}>
              {key === 'unitCost' ? 'Unit Cost (' + currency + ')' : 'Target Quantity'}
              <input
                className={field}
                type="number"
                min="0"
                step={key === 'quantity' ? 1 : 0.01}
                value={row[key] || ''}
                onChange={(e) =>
                  update({
                    budget: value.budget.map((r, index) =>
                      index === i ? { ...r, [key]: Number(e.target.value) } : r,
                    ),
                  })
                }
              />
            </label>
          ))}
          {i === 0 ? (
            <label>
              Target Beneficiaries
              <input
                className={field}
                type="number"
                min={1}
                value={value.targetBeneficiaries ?? ''}
                onChange={(e) => update({ targetBeneficiaries: e.target.value ? Number(e.target.value) : null })}
              />
            </label>
          ) : (
            <span>{row.labels[locale]}</span>
          )}
        </div>
      ))}
      <p className="text-xs text-muted">
        Planned budget · {budgetTotal(value)} / {goal} {currency}
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        {(['implementationStart', 'implementationEnd'] as const).map((key, i) => (
          <label key={key}>
            Planned {i ? 'end' : 'start'} (optional)
            <input
              className={field}
              type="date"
              value={value[key]}
              onChange={(e) => update({ [key]: e.target.value })}
            />
          </label>
        ))}
      </div>
      <Languages value={locale} onChange={setLocale} />
      <div className="grid gap-4 sm:grid-cols-2">
        {textField('location', 'Implementation Location · public area only')}
        {textField('beneficiaryUnit', 'Beneficiary Unit')}
        {category === 'medical' && textField('healthReview', 'Specialist review')}
      </div>
      <details>
        <summary className="cursor-pointer font-semibold text-brand">Optional details</summary>
        <div className="grid gap-4 mt-3 sm:grid-cols-2">
          {textField('needEvidence', 'Evidence of Need')}
          {textField('selectionCriteria', 'Selection Criteria')}
          <label>
            Evidence URL
            <input
              className={field}
              value={value.needSourceUrl}
              onChange={(e) => update({ needSourceUrl: e.target.value })}
            />
          </label>
        </div>
      </details>
      <details>
        <summary className="cursor-pointer">
          {errors.length ? errors.length + ' checks before approval' : 'Ready for approval'}
        </summary>
        {errors.map((e) => (
          <p key={e}>{e}</p>
        ))}
      </details>
      <label className="flex gap-3 items-start rounded-xl bg-white border p-4">
        <input
          type="checkbox"
          disabled={!!errors.length}
          checked={value.approved}
          onChange={(e) => onChange({ ...value, approved: e.target.checked })}
        />
        I approve this version against the internal budget and confirm that all public content is safe to publish,
        including specialist approval for medical campaigns. Changes require a new review.
      </label>
    </section>
  );
}
