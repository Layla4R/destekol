'use client';
import Icon from '@/components/icons';
import { adminFetch } from '@/lib/admin-fetch';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import ImageUpload from './ImageUpload';
import {
  CAMPAIGN_STATUSES,
  fundable,
  readAccountability,
  type Accountability,
  type CampaignStatus,
  type Funding,
} from '@/lib/campaign-lifecycle';
import { DESTEKOL_LEGAL_NAME } from '@/lib/public-contact';
import CampaignPlanEditor, { field, Links } from './CampaignPlanEditor';
import CampaignGalleryEditor from './CampaignGalleryEditor';
import { readCampaignGallery } from '@/lib/campaign-gallery';
import { readCampaignPlan, type CampaignPlan } from '@/lib/campaign-plan';
interface CampaignData {
  id?: string;
  title?: string;
  slug?: string;
  summary?: string;
  description?: string;
  coverImage?: string;
  goalAmount?: number;
  defaultAmount?: number | null;
  category?: string;
  country?: string;
  campaignStatus?: CampaignStatus;
  fundraisingStatus?: Funding;
  accountability?: Accountability;
  showPublicationDate?: boolean;
  updatedAt?: string;
  revision?: number;
  newsIds?: string[];
  publishedAt?: string;
  projectPlan?: CampaignPlan;
  currency?: string;
  gallery?: string[];
}
const CATEGORIES = ['food', 'medical', 'shelter', 'education', 'water', 'general'];
const COUNTRIES = [
  { value: '', label: '— Not specified —' },
  { value: 'غزة', label: 'Gaza / غزة 🇵🇸' },
  { value: 'فلسطين', label: 'Palestine 🇵🇸' },
  { value: 'اليمن', label: 'Yemen 🇾🇪' },
  { value: 'سوريا', label: 'Syria 🇸🇾' },
  { value: 'السودان', label: 'Sudan 🇸🇩' },
  { value: 'لبنان', label: 'Lebanon 🇱🇧' },
  { value: 'العراق', label: 'Iraq 🇮🇶' },
  { value: 'ليبيا', label: 'Libya 🇱🇾' },
  { value: 'أفغانستان', label: 'Afghanistan 🇦🇫' },
  { value: 'الصومال', label: 'Somalia 🇸🇴' },
  { value: 'تشاد', label: 'Chad 🇹🇩' },
  { value: 'تركيا', label: 'Turkey 🇹🇷' },
  { value: 'المغرب', label: 'Morocco 🇲🇦' },
];
export default function CampaignForm({
  initial,
  news = [],
}: {
  initial?: CampaignData;
  news?: { id: string; title: string }[];
}) {
  const router = useRouter();
  const isEdit = !!initial?.id;
  const plan = readCampaignPlan(initial?.projectPlan);
  plan.simplified = true;
  if (!plan.budget.length)
    plan.budget = [{ labels: { ar: '', tr: '', en: '', fr: '' }, quantity: 0, unitCost: 0 }];
  const [form, setForm] = useState({
    title: initial?.title || '',
    slug: initial?.slug || '',
    summary: initial?.summary || '',
    description: initial?.description || '',
    projectPlan: plan,
    coverImage: initial?.coverImage || '',
    gallery: readCampaignGallery(initial?.gallery),
    goalAmount: initial?.goalAmount ?? 0,
    defaultAmount: initial?.defaultAmount != null ? initial.defaultAmount : 25,
    category: initial?.category || 'general',
    country: initial?.country || '',
    campaignStatus: initial?.campaignStatus ?? ('DRAFT' as CampaignStatus),
    fundraisingStatus: initial?.fundraisingStatus ?? ('CLOSED' as Funding),
    accountability: readAccountability(initial?.accountability),
    showPublicationDate: initial?.showPublicationDate ?? true,
    newsIds: initial?.newsIds ?? [],
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [isDirty, setIsDirty] = useState(false);
  const saveRef = useRef<() => void>();
  const editedContent = useRef(false);
  const upd = (k: string, v: any) => {
    const changesContent = !['campaignStatus', 'fundraisingStatus'].includes(k);
    const invalidatesApproval = !['campaignStatus', 'fundraisingStatus', 'showPublicationDate'].includes(k);
    if (changesContent) editedContent.current = true;
    setForm((f) => ({
      ...f,
      [k]: v,
      ...(invalidatesApproval && k !== 'projectPlan'
        ? { projectPlan: { ...f.projectPlan, approved: false, approvedAt: '', approvedBy: '' } }
        : {}),
    }));
    setIsDirty(true);
  };
  useEffect(() => {
    saveRef.current = save;
  });
  useEffect(() => {
    function onBeforeUnload(e: BeforeUnloadEvent) {
      if (isDirty) {
        e.preventDefault();
        e.returnValue = '';
      }
    }
    function onKey(e: KeyboardEvent) {
      if ((e.target as HTMLElement)?.closest('fieldset')) return;
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault();
        saveRef.current?.();
      }
    }
    window.addEventListener('beforeunload', onBeforeUnload);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload);
      window.removeEventListener('keydown', onKey);
    };
  }, [isDirty]);
  async function save() {
    if (saving || (!isDirty && isEdit)) return;
    if (document.querySelector('[data-impact-dirty="true"]')) {
      setError('Save the impact draft before leaving the campaign editor.');
      return;
    }
    if ((!isEdit || editedContent.current) && (!form.title || !form.slug || !form.summary || !form.goalAmount)) {
      setError('Title, slug, summary and goal amount are required.');
      return;
    }
    setSaving(true);
    setError('');
    const method = isEdit ? 'PATCH' : 'POST';
    const url = isEdit ? `/api/admin/campaigns/${initial!.id}` : '/api/admin/campaigns';
    try {
      const payload =
        isEdit && !editedContent.current
          ? { campaignStatus: form.campaignStatus, fundraisingStatus: form.fundraisingStatus }
          : form;
      const res = await adminFetch(url, {
        method,
        body: JSON.stringify({ ...payload, revision: initial?.revision }),
      });
      const d = await res.json();
      if (!res.ok) {
        setError(d.error || 'Error saving');
        setSaving(false);
        return;
      }
      setIsDirty(false);
      setSaving(false);
      router.push('/admin/campaigns');
      router.refresh();
    } catch {
      setError('Unable to save. Please retry.');
      setSaving(false);
    }
  }
  const inp =
    'w-full border border-line rounded-xl py-3 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-brand/30 focus:border-brand bg-white';
  const lbl = 'block text-xs font-bold text-muted uppercase tracking-wider mb-2';
  return (
    <div className="w-full bg-white rounded-2xl border border-line p-4 sm:p-8 space-y-6 shadow-sm">
      {error && (
        <div className="flex items-center gap-2 bg-danger/10 border border-danger/20 text-danger rounded-xl p-4 text-sm">
          <Icon name="x" size={16} /> {error}
        </div>
      )}

      {/* Title + Slug */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div>
          <label className={lbl} htmlFor="campaign-title">
            Campaign Title *
          </label>
          <input
            id="campaign-title"
            dir="auto"
            value={form.title}
            onChange={(e) => {
              upd('title', e.target.value);
              if (!isEdit) {
                const s = e.target.value
                  .toLowerCase()
                  .replace(/\s+/g, '-')
                  .replace(/[^a-z0-9-]/g, '')
                  .replace(/-+/g, '-');
                upd('slug', s || `campaign-${Date.now()}`);
              }
            }}
            placeholder="e.g. Emergency Food Aid"
            className={inp}
          />
        </div>
        <div>
          <label className={lbl}>URL Slug *</label>
          <input
            readOnly={isEdit}
            value={form.slug}
            onChange={(e) => upd('slug', e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ''))}
            className={inp}
          />
          {isEdit && <p className="text-xs text-amber-600 mt-1.5 font-medium">Permanent campaign URL.</p>}
        </div>
      </div>

      {/* Summary */}
      <div>
        <label className={lbl}>Short Summary *</label>
        <input
          dir="auto"
          value={form.summary}
          onChange={(e) => upd('summary', e.target.value)}
          placeholder="Short description shown on campaign cards"
          className={inp}
        />
      </div>

      {/* Description */}
      <div>
        <label className={lbl}>Full Description</label>
        <textarea
          dir="auto"
          value={form.description}
          onChange={(e) => upd('description', e.target.value)}
          rows={6}
          placeholder="Include the project overview and activities…"
          className={`${inp} resize-y`}
        />
      </div>

      {/* Category + Country + Goals */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 items-end">
        <div>
          <label className={lbl}>Category</label>
          <select value={form.category} onChange={(e) => upd('category', e.target.value)} className={inp}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c.charAt(0).toUpperCase() + c.slice(1)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={lbl}>Country / Region</label>
          <select value={form.country} onChange={(e) => upd('country', e.target.value)} className={inp}>
            {form.country && !COUNTRIES.some((c) => c.value === form.country) && (
              <option value={form.country}>{form.country}</option>
            )}
            {COUNTRIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className={lbl}>Fundraising Goal ({initial?.currency || 'USD'}) *</label>
          <input
            type="number"
            min={0.01}
            step="0.01"
            value={form.goalAmount || ''}
            onChange={(e) => upd('goalAmount', Number(e.target.value))}
            className={inp}
          />
        </div>
        <div>
          <label className={lbl}>Default Donation Amount ({initial?.currency || 'USD'})</label>
          <input
            type="number"
            min={0}
            step="0.01"
            value={form.defaultAmount}
            onChange={(e) => upd('defaultAmount', Number(e.target.value))}
            className={inp}
          />
        </div>
      </div>

      <div className="grid sm:grid-cols-2 gap-4 text-sm font-semibold">
        <label>
          Campaign Status
          <select
            className={field}
            value={form.campaignStatus}
            onChange={(e) => {
              const next = e.target.value as CampaignStatus;
              upd('campaignStatus', next);
              if (!fundable(next)) upd('fundraisingStatus', 'CLOSED');
              else if (form.campaignStatus === 'DRAFT' && next === 'ACTIVE') upd('fundraisingStatus', 'OPEN');
            }}
          >
            {CAMPAIGN_STATUSES.map((x) => (
              <option key={x} value={x}>
                {x.replace('_', ' ')}
              </option>
            ))}
          </select>
        </label>
        <label>
          Fundraising Status
          <select
            className={field}
            disabled={!fundable(form.campaignStatus)}
            value={form.fundraisingStatus}
            onChange={(e) => upd('fundraisingStatus', e.target.value)}
          >
            <option value="OPEN">Open</option>
            <option value="CLOSED">Closed</option>
          </select>
        </label>
      </div>

      {/* Cover Image */}
      <div>
        <ImageUpload showFullImage label="Cover Image" value={form.coverImage} onChange={(v) => upd('coverImage', v)} />
      </div>

      {isEdit && form.gallery.length > 0 && (
        <CampaignGalleryEditor value={form.gallery} onChange={(v) => upd('gallery', v)} />
      )}
      <section className="rounded-2xl border border-line p-5 text-sm space-y-4">
        <h2 className="font-bold text-lg">Publication & Accountability</h2>
        <p className="text-muted">
          Published by <strong className="text-ink">{DESTEKOL_LEGAL_NAME}</strong>
        </p>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            Publication Date
            <br />
            <strong>
              {initial?.publishedAt
                ? new Date(initial.publishedAt).toLocaleDateString('en-GB')
                : 'Set on first publication'}
            </strong>
          </div>
          <label className="flex items-center gap-3">
            <input
              type="checkbox"
              checked={form.showPublicationDate}
              onChange={(e) => upd('showPublicationDate', e.target.checked)}
            />
            <span>Show publication date on the public campaign page</span>
          </label>
          <div>
            Last Updated
            <br />
            <strong>
              {initial?.updatedAt ? new Date(initial.updatedAt).toLocaleDateString('en-GB') : 'Automatic'}
            </strong>
          </div>
          <label>
            Reviewed by (optional)
            <input
              className={inp}
              placeholder="Actual reviewer only"
              value={form.accountability.reviewedBy}
              onChange={(e) => upd('accountability', { ...form.accountability, reviewedBy: e.target.value })}
            />
          </label>
          {(['documents', 'accreditations'] as const).map((k) => (
            <Links
              key={k}
              label={k === 'documents' ? 'Supporting Documents' : 'Verified Accreditation Links'}
              value={form.accountability[k]}
              onChange={(links) => upd('accountability', { ...form.accountability, [k]: links })}
            />
          ))}
        </div>
        {isEdit && news.length > 0 && (
          <details>
            <summary className="cursor-pointer font-bold text-brand">News & Blog · {form.newsIds.length}</summary>
            <div className="mt-3 space-y-2 max-h-48 overflow-auto">
              {news.map((post) => (
                <label key={post.id} className="flex gap-3">
                  <input
                    type="checkbox"
                    checked={form.newsIds.includes(post.id)}
                    onChange={(e) =>
                      upd(
                        'newsIds',
                        e.target.checked
                          ? [...form.newsIds, post.id]
                          : form.newsIds.filter((id) => id !== post.id),
                      )
                    }
                  />
                  <span dir="auto">{post.title}</span>
                </label>
              ))}
            </div>
          </details>
        )}
      </section>
      <CampaignPlanEditor
        value={form.projectPlan}
        onChange={(v) => upd('projectPlan', v)}
        goal={Number(form.goalAmount)}
        currency={initial?.currency || 'USD'}
        category={form.category}
      />
      {error && (
        <p role="alert" className="whitespace-pre-line text-danger text-sm">
          {error}
        </p>
      )}

      {/* Actions */}
      <div className="flex flex-wrap gap-3 pt-4 border-t border-line">
        <button
          onClick={save}
          disabled={saving || (!isDirty && isEdit)}
          className="flex items-center gap-2 bg-brand hover:bg-brand-dark disabled:opacity-60 text-white font-bold rounded-xl px-8 py-3 text-sm transition shadow-sm"
        >
          <Icon name={saving ? 'minus' : 'check'} size={16} />
          {saving ? 'Saving…' : isEdit ? 'Save Changes' : 'Create Campaign'}
        </button>
        <button
          onClick={() => router.back()}
          className="px-6 py-3 border border-line text-muted hover:text-ink rounded-xl text-sm font-semibold transition"
        >
          Cancel
        </button>
      </div>
    </div>
  );
}
