'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { adminFetch } from '@/lib/admin-fetch';
import { impactFile, readImpact, mediaUrl, type Impact, type CampaignStatus } from '@/lib/campaign-lifecycle';
import type { PlanLocale } from '@/lib/campaign-plan';
import { Languages, Links, field } from './CampaignPlanEditor';
type Props = {
  id: string;
  draft: Impact | null;
  published: Impact | null;
  revision: number;
  status: CampaignStatus;
  currency: string;
};
export default function CampaignImpactEditor({ id, draft, published, revision, status, currency }: Props) {
  const router = useRouter();
  const [value, set] = useState(() => readImpact(draft ?? published));
  const [locale, language] = useState<PlanLocale>('ar');
  const [dirty, mark] = useState(false),
    [checked, review] = useState(false),
    [busy, wait] = useState(false),
    [error, notify] = useState('');
  useEffect(() => {
    if (!dirty) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = '';
    }
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  function change(p: Partial<Impact>) {
    set((v) => ({ ...v, ...p }));
    mark(true);
    review(false);
  }
  async function action(impactAction: string) {
    wait(true);
    notify('');
    try {
      const res = await adminFetch('/api/admin/campaigns/' + id, {
        method: 'PATCH',
        body: JSON.stringify({
          revision,
          impactAction,
          reviewed: checked,
          impact: impactAction === 'save' ? value : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw Error(data.error);
      mark(false);
      router.refresh();
    } catch (e) {
      notify((e as Error).message);
      wait(false);
    }
  }
  async function upload(key: 'photos' | 'video' | 'report', files: File[]) {
    if (!files.length) return;
    wait(true);
    notify('');
    try {
      const photos = [...value.photos];
      if (key === 'photos' && photos.length + files.length > 20) throw Error('Maximum 20 photos.');
      for (const f of files) {
        const body = new FormData();
        body.append('file', f);
        const res = await adminFetch('/api/admin/campaigns/' + id + '/media', { method: 'POST', body });
        const data = await res.json();
        if (!res.ok) throw Error(data.error);
        if (key === 'photos') {
          photos.push(data.key);
          change({ photos: [...photos] });
        } else change({ [key]: data.key });
      }
    } catch (e) {
      notify((e as Error).message);
    } finally {
      wait(false);
    }
  }
  const preview = (file: string) => (file.startsWith('https://') ? file : mediaUrl(id, file) + '?preview=1');
  return (
    <fieldset
      data-impact-dirty={dirty||busy}
      disabled={busy}
      className="min-w-0 bg-white rounded-2xl border border-line p-5 sm:p-8 space-y-5 shadow-sm text-sm"
    >
      <div className="flex flex-wrap gap-3 items-center">
        <h2 className="font-display text-xl font-bold">Project Completion & Impact</h2>
        {published && <span className="rounded-full bg-brand/10 text-brand px-3 py-1">Published version</span>}
        {draft && <span className="rounded-full bg-amber-50 text-amber-800 px-3 py-1">Draft for review</span>}
      </div>
      <p className="text-muted">
        Record verified results only. Leave unknown figures blank. Use a broad public location and remove names,
        faces, coordinates and file metadata.
      </p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {(['start', 'end'] as const).map((key, i) => (
          <label key={key}>
            Actual Implementation {i ? 'End' : 'Start'} Date
            <input
              className={field}
              type="date"
              value={value[key]}
              onChange={(e) => change({ [key]: e.target.value })}
            />
          </label>
        ))}
        {(['quantity', 'beneficiaries', 'families', 'expenditure'] as const).map((key, i) => (
          <label key={key}>
            {
              [
                'Actual Quantity Distributed',
                'Actual Beneficiary Count',
                'Actual Families Reached',
                'Actual Project Expenditure (' + currency + ')',
              ][i]
            }
            <input
              className={field}
              type="number"
              min={0}
              step={i === 3 ? 0.01 : 1}
              value={value[key] ?? ''}
              onChange={(e) => change({ [key]: e.target.value ? Number(e.target.value) : null })}
            />
          </label>
        ))}
      </div>
      <Languages value={locale} onChange={language} />
      <div className="grid gap-4">
        {(['location', 'results'] as const).map((key, i) => (
          <label key={key}>
            {i ? 'Project Results Summary' : 'Actual Implementation Location'}
            <textarea
              className={field}
              dir={locale === 'ar' ? 'rtl' : 'ltr'}
              rows={i ? 4 : 1}
              value={value.texts[locale][key]}
              onChange={(e) =>
                change({ texts: { ...value.texts, [locale]: { ...value.texts[locale], [key]: e.target.value } } })
              }
            />
          </label>
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {(['photos', 'video', 'report'] as const).map((key, i) => (
          <div className="min-w-0 space-y-2" key={key}>
            <label>
              {
                [
                  'Field Photo Gallery · up to 20, 5 MB each',
                  'Implementation Video · up to 50 MB',
                  'Project Completion Report · PDF up to 10 MB',
                ][i]
              }
              <input
                className={field + ' file:border-0 file:rounded-md file:bg-brand/10 file:text-brand'}
                type="file"
                multiple={i === 0}
                accept={['image/jpeg,image/webp,image/png', 'video/mp4,video/webm', 'application/pdf'][i]}
                onChange={(e) => {
                  upload(key, Array.from(e.target.files || []));
                  e.target.value = '';
                }}
              />
            </label>
            {key === 'video' && !impactFile.test(value.video) && (
              <input
                aria-label="Video URL"
                className={field}
                type="url"
                placeholder="YouTube / Vimeo URL"
                value={value.video}
                onChange={(e) => change({ video: e.target.value })}
              />
            )}
            <div className="flex flex-wrap gap-2">
              {(key === 'photos' ? value.photos : [value[key]])
                .filter(
                  (f) =>
                    f && (impactFile.test(f) || f.startsWith('https://')),
                )
                .map((f, n) => (
                  <div key={f} className="flex gap-2 border p-2 rounded-lg">
                    <a target="_blank" rel="noreferrer" href={preview(f)} className="text-brand underline">
                      {i === 0 ? 'Photo ' + (n + 1) : 'Review file'}
                    </a>
                    <button
                      aria-label="Remove attachment"
                      onClick={() =>
                        change({ [key]: key === 'photos' ? value.photos.filter((x) => x !== f) : '' })
                      }
                    >
                      ×
                    </button>
                  </div>
                ))}
            </div>
          </div>
        ))}
        <Links
          label="Public Supporting Evidence (optional)"
          value={value.evidence}
          onChange={(evidence) => change({ evidence })}
        />
      </div>
      {draft && !dirty && (
        <label className="flex items-start gap-3 rounded-xl bg-slate-50 p-4">
          <input type="checkbox" checked={checked} onChange={(e) => review(e.target.checked)} />I reviewed all
          translations and files, verified results and confirmed consent. No identifying data or sensitive
          locations are included.
        </label>
      )}
      {error && (
        <p role="alert" className="text-danger">
          {error}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <button className="rounded-xl px-5 py-3 border text-brand font-bold" onClick={() => action('save')}>
          Save impact draft
        </button>
        <button
          disabled={!draft || dirty || !checked || !['IN_PROGRESS', 'COMPLETED'].includes(status)}
          className="rounded-xl px-5 py-3 bg-brand text-white font-bold disabled:opacity-40"
          onClick={() => action('publish')}
        >
          Approve & publish results
        </button>
        {published && (
          <button
            disabled={dirty}
            className="text-danger"
            onClick={() => confirm('Withdraw public results?') && action('withdraw')}
          >
            Withdraw results
          </button>
        )}
      </div>
    </fieldset>
  );
}
