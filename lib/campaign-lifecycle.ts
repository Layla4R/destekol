import {
  PLAN_LOCALES,
  type PlanLocale,
  campaignPlanErrors,
  prepareCampaignPlan,
  readCampaignPlan,
} from './campaign-plan';

export const PUBLIC_STATUSES = ['ACTIVE', 'IN_PROGRESS', 'COMPLETED'] as const;
export const CAMPAIGN_STATUSES = ['DRAFT', ...PUBLIC_STATUSES, 'CANCELLED'] as const;
export type CampaignStatus = (typeof CAMPAIGN_STATUSES)[number];
export type Funding = 'OPEN' | 'CLOSED';
export const fundable = (status: CampaignStatus) => status === 'ACTIVE' || status === 'IN_PROGRESS';
export function acceptsDonations(c: {
  campaignStatus: CampaignStatus;
  fundraisingStatus: Funding;
  endDate?: string | null;
}) {
  return (
    fundable(c.campaignStatus) &&
    c.fundraisingStatus === 'OPEN' &&
    (!c.endDate || Date.parse(c.endDate) > Date.now())
  );
}
export function lifecycle(body: any, current?: any) {
  const campaignStatus: CampaignStatus =
    body.campaignStatus ?? current?.campaignStatus ?? (body.isActive === true ? 'ACTIVE' : 'DRAFT');
  const fundraisingStatus: Funding =
    body.fundraisingStatus ??
    (body.isActive !== undefined
      ? body.isActive
        ? 'OPEN'
        : 'CLOSED'
      : fundable(campaignStatus)
        ? (current?.fundraisingStatus ?? 'OPEN')
        : 'CLOSED');
  if (
    !CAMPAIGN_STATUSES.includes(campaignStatus) ||
    !['OPEN', 'CLOSED'].includes(fundraisingStatus) ||
    (!fundable(campaignStatus) && fundraisingStatus === 'OPEN')
  )
    throw Error('Invalid campaign or fundraising status.');
  return { campaignStatus, fundraisingStatus, isActive: fundraisingStatus === 'OPEN' };
}
export function prepareEditorialFields(body: any, current: any, actor: string) {
  const status = lifecycle(body, current);
  const old = readCampaignPlan(current?.projectPlan);
  const goal = Number(body.goalAmount ?? current?.goalAmount),
    category = body.category ?? current?.category ?? 'general';
  const amount = Number(body.defaultAmount ?? current?.defaultAmount ?? 25);
  if (!Number.isFinite(goal) || goal <= 0 || !Number.isFinite(amount) || amount < 0)
    throw Error('Invalid fundraising goal or default donation.');
  if (body.slug !== undefined && current?.slug && body.slug !== current.slug)
    throw Error('Campaign URL cannot change.');
  if (body.coverImage && body.coverImage !== current?.coverImage) {
    const url = body.coverImage;
    if (
      typeof url !== 'string' ||
      url.length > 2000 ||
      url.includes('\\') ||
      (!/^\/(?!\/)/.test(url) && !/^https:\/\//.test(url))
    )
      throw Error('Use a local or HTTPS cover image.');
    new URL(url, 'https://destekol.org');
  }
  const patch: {
    campaignStatus: CampaignStatus;
    fundraisingStatus: Funding;
    isActive: boolean;
    editedBy: string;
    accountability?: Accountability;
    newsIds?: string[];
    projectPlan?: ReturnType<typeof readCampaignPlan>;
  } = { ...status, editedBy: actor };
  if (!current || body.accountability !== undefined)
    patch.accountability = readAccountability(body.accountability);
  if (body.newsIds !== undefined) {
    if (
      !Array.isArray(body.newsIds) ||
      body.newsIds.length > 50 ||
      body.newsIds.some((id: any) => typeof id !== 'string' || !/^[\w-]{1,128}$/.test(id))
    )
      throw Error('Invalid news selection.');
    patch.newsIds = [...new Set<string>(body.newsIds)];
  }
  const editorial =
    !current ||
    [
      'title',
      'summary',
      'description',
      'country',
      'goalAmount',
      'category',
      'coverImage',
      'defaultAmount',
      'gallery',
      'projectPlan',
      'accountability',
    ].some((k) => body[k] !== undefined);
  const publishing =
    status.campaignStatus !== 'DRAFT' &&
    status.campaignStatus !== 'CANCELLED' &&
    (!current || current.campaignStatus === 'DRAFT' || current.campaignStatus === 'CANCELLED');
  if (publishing && !editorial && old.approved && old.approvedAt && old.approvedBy) {
    const errors = campaignPlanErrors(old, goal, category);
    if (errors.length) throw Error(errors.join('\n'));
    return patch;
  }
  if (editorial || publishing) {
    const plan = readCampaignPlan(body.projectPlan ?? old);
    plan.approved = body.projectPlan?.approved === true;
    if (plan.approved && plan.simplified && PLAN_LOCALES.some((locale) => sensitive(plan.texts[locale].location)))
      throw Error('Use a broad public implementation area.');
    plan.version = String((current?.revision ?? 0) + 1);
    plan.internalReference = old.internalReference || current?.id || crypto.randomUUID();
    plan.reportDate = old.reportDate;
    if (plan.simplified) {
      plan.state =
        status.campaignStatus === 'IN_PROGRESS'
          ? 'IMPLEMENTATION'
          : status.campaignStatus === 'ACTIVE'
            ? 'FUNDRAISING'
            : status.campaignStatus === 'COMPLETED'
              ? 'COMPLETED'
              : 'PRELAUNCH';
      for (const key of ['implementationStart', 'implementationEnd'] as const)
        if (body.projectPlan?.[key] && !plan[key]) throw Error('Invalid planned date.');
      if (plan.implementationStart && plan.implementationEnd && plan.implementationStart > plan.implementationEnd)
        throw Error('Check the planned dates.');
      if (
        plan.budget.length === 1 &&
        (!Number.isSafeInteger(plan.budget[0].quantity) ||
          plan.budget[0].quantity < 0 ||
          plan.budget[0].unitCost < 0)
      )
        throw Error('Invalid unit cost or target quantity.');
    }
    patch.projectPlan = prepareCampaignPlan(plan, goal, category, actor);
    if (publishing && !patch.projectPlan.approved)
      throw Error('Approve the delivery plan before publication or save as Draft.');
  }
  return patch;
}
export type Accountability = { reviewedBy: string; documents: string[]; accreditations: string[] };
const clean = (v: unknown, max = 5000) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
export function publicLinks(input: unknown): string[] {
  if (input == null) return [];
  if (!Array.isArray(input) || input.length > 20) throw Error('Provide up to 20 public links.');
  return [
    ...new Set(
      input
        .filter((v) => v !== '')
        .map((v) => {
          const url = new URL(clean(v, 2000));
          if (url.protocol !== 'https:' || url.username || url.password)
            throw Error('Use public HTTPS links only.');
          return url.href;
        }),
    ),
  ];
}
export function readAccountability(value: any): Accountability {
  const reviewedBy = clean(value?.reviewedBy, 160);
  if (/فريق الرقابة الميدانية|شفافية 100%/.test(reviewedBy))
    throw Error('Provide an actual reviewer or leave blank.');
  return {
    reviewedBy,
    documents: publicLinks(value?.documents),
    accreditations: publicLinks(value?.accreditations),
  };
}
export interface Impact {
  start: string;
  end: string;
  quantity: number | null;
  beneficiaries: number | null;
  families: number | null;
  expenditure: number | null;
  texts: Record<PlanLocale, { location: string; results: string }>;
  photos: string[];
  video: string;
  report: string;
  evidence: string[];
}
export const mediaUrl = (id: string, file: string) =>
  '/api/campaigns/' + encodeURIComponent(id) + '/media/' + file;
export const impactFile = /^[a-f0-9-]{36}\.(jpg|png|webp|mp4|webm|pdf)$/;
const sensitive = (s: string) => /@|\d{1,3}\.\d{4,}\s*[, ]\s*-?\d{1,3}\.\d{4,}|\+?\d[\d ()-]{8,}\d/.test(s);
export function readImpact(input: any): Impact {
  function actual(key: string) {
    const n = input?.[key];
    if (n == null || n === '') return null;
    if (
      !Number.isFinite(n) ||
      n < 0 ||
      (key === 'expenditure' ? Math.abs(n * 100 - Math.round(n * 100)) > 0.00001 : !Number.isSafeInteger(n))
    )
      throw Error('Invalid actual value for ' + key);
    return n as number;
  }
  const start = clean(input?.start),
    end = clean(input?.end);
  for (const date of [start, end])
    if (
      date &&
      (!/^\d{4}-\d{2}-\d{2}$/.test(date) ||
        isNaN(Date.parse(date)) ||
        new Date(date).toISOString().slice(0, 10) !== date ||
        date > new Date().toISOString().slice(0, 10))
    )
      throw Error('Invalid actual implementation date.');
  if (start && end && start > end) throw Error('End date precedes the start.');
  const texts = Object.fromEntries(
    PLAN_LOCALES.map((l) => {
      const location = clean(input?.texts?.[l]?.location, 200),
        results = clean(input?.texts?.[l]?.results);
      if (sensitive(location + '\n' + results)) throw Error('Remove contact details and exact coordinates.');
      return [l, { location, results }];
    }),
  ) as Impact['texts'];
  const photos = input?.photos ?? [],
    video = clean(input?.video, 2000),
    report = clean(input?.report, 100);
  if (
    !Array.isArray(photos) ||
    photos.length > 20 ||
    photos.some((f) => typeof f !== 'string' || !impactFile.test(f) || !/\.(jpg|png|webp)$/.test(f))
  )
    throw Error('Invalid photo gallery.');
  if (report && (!impactFile.test(report) || !report.endsWith('.pdf'))) throw Error('Invalid report.');
  if (video && !(impactFile.test(video) && /\.(mp4|webm)$/.test(video))) {
    if (!video.startsWith('https://')) throw Error('Use an HTTPS video URL.');
    const url = new URL(publicLinks([video])[0]);
    if (!['youtube.com', 'www.youtube.com', 'youtu.be', 'vimeo.com', 'www.vimeo.com'].includes(url.hostname))
      throw Error('Use YouTube or Vimeo.');
  }
  return {
    start,
    end,
    texts,
    photos,
    video,
    report,
    evidence: publicLinks(input?.evidence),
    quantity: actual('quantity'),
    beneficiaries: actual('beneficiaries'),
    families: actual('families'),
    expenditure: actual('expenditure'),
  };
}
export function impactChange(body: any, current: any, actor: string) {
  if (!current.revision || body.revision !== current.revision)
    throw Error('Reload this campaign to review the latest revision.');
  const meta = { editedBy: actor };
  if (body.impactAction === 'save') return { ...meta, impactDraft: readImpact(body.impact) };
  if (body.impactAction === 'withdraw')
    return {
      ...meta,
      impactDraft: current.impactDraft ?? (current.publishedImpact ? readImpact(current.publishedImpact) : null),
      publishedImpact: null,
      updatedAt: new Date().toISOString(),
    };
  if (
    body.impactAction !== 'publish' ||
    !current.impactDraft ||
    body.reviewed !== true ||
    !['IN_PROGRESS', 'COMPLETED'].includes(current.campaignStatus)
  )
    throw Error('Review a saved draft for an ongoing or completed project.');
  const impact = readImpact(current.impactDraft);
  if (
    !impact.start ||
    !PLAN_LOCALES.some((l) => impact.texts[l].results) ||
    (current.campaignStatus === 'COMPLETED' && !impact.end)
  )
    throw Error('Add actual implementation dates and a results summary.');
  const now = new Date().toISOString();
  return {
    ...meta,
    impactDraft: null,
    publishedImpact: { ...impact, approvedBy: actor, approvedAt: now },
    updatedAt: now,
  };
}
