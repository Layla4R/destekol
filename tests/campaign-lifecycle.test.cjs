const { test } = require('node:test'),
  assert = require('node:assert/strict');
require('tsx/cjs');
const {
  lifecycle,
  acceptsDonations,
  prepareEditorialFields,
  readImpact,
  impactChange,
  CAMPAIGN_STATUSES,
  publicLinks,
} = require('../lib/campaign-lifecycle.ts');
const { validateImpactFile } = require('../lib/campaign-media.ts');
const { emptyCampaignPlan, PLAN_LOCALES } = require('../lib/campaign-plan.ts');
const { campaignCopy } = require('../lib/campaign-copy.ts');
const React = require('react'),
  { renderToStaticMarkup } = require('react-dom/server');
global.React = React;
const ProjectCard = require('../components/site/ProjectCard.tsx').default;
const { default: ProjectImpact, Publication } = require('../components/site/ProjectImpact.tsx');
test('campaign publication date is visible by default and can be hidden', () => {
  const props = {
    locale: 'en',
    country: '',
    info: { reviewedBy: '', documents: [], accreditations: [] },
    published: '2024-02-03T00:00:00.000Z',
    updated: '',
  };
  const visible = renderToStaticMarkup(React.createElement(Publication, props));
  const hidden = renderToStaticMarkup(React.createElement(Publication, { ...props, showPublished: false }));
  assert(visible.includes(campaignCopy('en').published));
  assert(visible.includes('2024'));
  assert(!hidden.includes(campaignCopy('en').published));
  assert(!hidden.includes('2024'));
});
test('all 25 state transitions keep project identity and only active and ongoing campaigns may fundraise', () => {
  for (const from of CAMPAIGN_STATUSES)
    for (const to of CAMPAIGN_STATUSES) {
      const current = { id: 'record', slug: 'same', campaignStatus: from, fundraisingStatus: 'CLOSED' };
      const result = { ...current, ...lifecycle({ campaignStatus: to }, current) };
      assert.equal(result.id, 'record');
      assert.equal(result.slug, 'same');
      assert.equal(result.campaignStatus, to);
      assert.equal(acceptsDonations(result), false);
      const open = () => lifecycle({ campaignStatus: to, fundraisingStatus: 'OPEN' }, current);
      if (['ACTIVE', 'IN_PROGRESS'].includes(to)) {
        assert(acceptsDonations(open()));
        assert.equal(open().isActive, true);
        assert(!acceptsDonations({ ...open(), endDate: '2000-01-01' }));
        assert.equal(lifecycle({ fundraisingStatus: 'CLOSED' }, open()).campaignStatus, to);
      } else assert.throws(open);
    }
});
test('publication requires approval, internal fields are server-managed, optional evidence and dates are not required', () => {
  const projectPlan = emptyCampaignPlan();
  Object.assign(projectPlan, {
    simplified: true,
    internalReference: 'forged',
    targetBeneficiaries: 2,
    budget: [{ unitCost: 47.25, quantity: 2 }],
  });
  for (const l of PLAN_LOCALES) Object.assign(projectPlan.texts[l], { location: 'area', beneficiaryUnit: 'unit' });
  const draft = { id: 'saved', slug: 'original', goalAmount: 94.5, campaignStatus: 'DRAFT', revision: 3 };
  const body = { campaignStatus: 'ACTIVE', projectPlan, goalAmount: 94.5 };
  assert.throws(() => prepareEditorialFields(body, draft, 'staff'));
  projectPlan.approved = true;
  const { projectPlan: p } = prepareEditorialFields(body, draft, 'staff');
  assert.equal(p.approvedBy, 'staff');
  assert.equal(p.version, '4');
  assert.equal(p.internalReference, 'saved');
  assert.throws(() => prepareEditorialFields({ ...body, slug: 'new' }, draft, 'staff'));
  assert.throws(() => prepareEditorialFields({ ...body, category: 'medical' }, draft, 'staff'));
  assert.throws(() => prepareEditorialFields({ ...body, goalAmount: 200 }, draft, 'staff'));
});
test('review publishes only the saved draft, preserving zero and unknown values and rejecting stale versions', () => {
  const record = { revision: 5, campaignStatus: 'COMPLETED', publishedImpact: { quantity: 3 } };
  const impact = {
    start: '2020-02-10',
    end: '2020-02-11',
    quantity: 0,
    texts: { en: { results: 'Saved summary' } },
  };
  const draft = impactChange({ revision: 5, impactAction: 'save', impact }, record, 'editor');
  assert(!('publishedImpact' in draft));
  assert.equal(draft.impactDraft.families, null);
  const publish = { impactAction: 'publish', revision: 6, reviewed: true, impact: { quantity: 99 } };
  const saved = { ...record, ...draft, revision: 6 };
  for (const override of [{ reviewed: false }, { revision: 4 }])
    assert.throws(() => impactChange({ ...publish, ...override }, saved, 'reviewer'));
  assert.throws(() => impactChange(publish, { ...saved, campaignStatus: 'DRAFT' }, 'reviewer'));
  const r = impactChange(publish, saved, 'reviewer');
  assert.equal(r.publishedImpact.quantity, 0);
  assert.equal(r.publishedImpact.approvedBy, 'reviewer');
  assert.equal(r.impactDraft, null);
  assert.equal(impactChange({ ...publish, impactAction: 'withdraw' }, saved, 'staff').publishedImpact, null);
});
test('rejects invalid dates, private coordinates, unsafe links, arbitrary media and malformed files', () => {
  for (const p of [
    { start: '2021-02-29' },
    { start: '2020-03-01', end: '2020-02-01' },
    { families: -1 },
    { quantity: 2.5 },
    { expenditure: 3.333 },
    { texts: { en: { location: '10.12345, 11.12345' } } },
    { photos: ['../private.jpg'] },
    { video: 'https://notyoutube.test/video' },
    { report: 'x.exe' },
  ])
    assert.throws(() => readImpact(p));
  for (const v of ['javascript:alert(0)', 'http://example.org', 'https://someone:password@example.org'])
    assert.throws(() => publicLinks([v]));
  assert.throws(() => validateImpactFile('image/jpeg', Buffer.from('<svg/>')));
  assert.throws(() => validateImpactFile('application/pdf', Buffer.from('%PDF-1.4 /JavaScript %%EOF')));
  assert.equal(validateImpactFile('application/pdf', Buffer.from('%PDF-1.4\n%%EOF')), 'pdf');
});
for (const locale of PLAN_LOCALES)
  test('SSR project CTAs and actual metrics in ' + locale, () => {
    const t = campaignCopy(locale);
    const card = (campaignStatus, fundraisingStatus) =>
      renderToStaticMarkup(
        React.createElement(ProjectCard, {
          locale,
          campaign: {
            slug: 'same',
            currency: 'USD',
            title: 'Title',
            campaignStatus,
            fundraisingStatus,
            goalAmount: 100,
            raisedAmount: 0,
          },
        }),
      );
    assert(card('ACTIVE', 'OPEN').includes('#donate'));
    assert(!card('ACTIVE', 'CLOSED').includes('#donate'));
    assert(card('IN_PROGRESS', 'OPEN').includes('#updates'));
    assert(card('IN_PROGRESS', 'OPEN').includes('#donate'));
    assert(!card('IN_PROGRESS', 'CLOSED').includes('#donate'));
    assert(card('COMPLETED', 'CLOSED').includes('#impact'));
    const html = renderToStaticMarkup(
      React.createElement(ProjectImpact, {
        id: 'fixture',
        title: 'title',
        locale,
        currency: 'USD',
        impact: readImpact({ quantity: 0, texts: { [locale]: { results: 'localized' } } }),
      }),
    );
    assert(html.includes(t.stats[2]));
    assert(!html.includes(t.stats[4]));
    assert(html.includes('localized'));
  });
