const fs = require('node:fs');
const test = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const compiled = ts.transpileModule(fs.readFileSync('lib/analytics.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
}).outputText;
const moduleUnderTest = { exports: {} };
new Function('module', 'exports', compiled)(moduleUnderTest, moduleUnderTest.exports);
const ga = moduleUnderTest.exports;
const accepted = { version: 2, updatedAt: '2026-10-13', analytics: true, marketing: false, functional: false };
const rejected = { ...accepted, analytics: false };
const allAccepted = { ...accepted, marketing: true };
function browser(path = '/kit') {
    const location = new URL(`https://destekol.org${path}`);
    global.window = { location, document: { title: 'Destekol', referrer: '', documentElement: { lang: 'en' } } };
    return global.window;
}
function entries(command) { return (window.dataLayer || []).map(row => Array.from(row)).filter(row => row[0] === command); }
function events(name) { return entries('event').filter(row => row[1] === name); }

test('public pages do not initialize tracking before consent', () => {
    for (const consent of [null, rejected, accepted]) {
        browser(); ga.syncAnalyticsConsent(consent);
        assert.equal(ga.initializeAnalytics(), consent === accepted);
        ga.trackPageView('/kit');
        assert.equal(events('page_view').length, consent === accepted ? 1 : 0);
        assert.equal(window[`ga-disable-${ga.GA_MEASUREMENT_ID}`], consent !== accepted);
    }
    for (const consent of [null, rejected]) {
        browser('/en/about'); ga.syncAnalyticsConsent(consent);
        assert.equal(ga.initializeAnalytics(), false);
        ga.trackPageView('/en/about');
        assert.equal(entries('config').length, 0);
        assert.equal(events('page_view').length, 0);
    }
});

test('multilingual public routes send one view after consent', () => {
    for (const path of ['/', '/ar', '/en/', '/tr', '/fr/', '/ar/projects', '/tr/campaigns', '/en/news/example']) {
        for (const consent of [accepted, allAccepted]) {
            browser(path); ga.syncAnalyticsConsent(consent); ga.trackPageView(path); ga.trackPageView(path);
            assert.equal(entries('config').length, consent.marketing ? 2 : 1, path);
            assert.equal(events('page_view').length, 1, path);
            assert.equal(window.__destekolGA4.granted, true);
            assert.equal(window[`ga-disable-${ga.GA_MEASUREMENT_ID}`], false);
            assert.equal(entries('consent').at(-1)[2].analytics_storage, 'granted');
            ga.trackLanguageSelection('en', 'ar', 'site_header'); ga.trackFileDownload('/brochure.pdf');
            assert.equal(events('language_select').length, 1);
            assert.equal(events('file_download').length, 1);
            assert.equal(window.__destekolGA4.granted, true);
        }
    }
});

test('acceptance grants analytics storage; revocation stops events', () => {
    browser('/'); ga.syncAnalyticsConsent(null); ga.trackPageView('/');
    ga.syncAnalyticsConsent(accepted); ga.trackPageView('/');
    assert.equal(window.__destekolGA4.granted, true);
    assert.equal(entries('config').length, 1);
    assert.equal(events('page_view').length, 1);
    assert.equal(entries('consent').at(-1)[2].analytics_storage, 'granted');
    assert.equal(entries('consent').at(-1)[2].ad_storage, 'denied');
    ga.trackLanguageSelection('tr', 'ar', 'site_header'); ga.trackFileDownload('/brochure.pdf');
    assert.equal(events('language_select').length, 1);
    assert.equal(events('file_download').length, 1);
    ga.syncAnalyticsConsent(rejected); ga.trackLanguageSelection('ar', 'en', 'site_header');
    assert.equal(window.__destekolGA4.granted, false);
    assert.equal(events('language_select').length, 1);
});

test('one configuration and one manual view per route, including repeated React effects', () => {
    browser('/kit?utm_source=qr&utm_medium=print&utm_campaign=ngo_visits&token=secret');
    ga.syncAnalyticsConsent(accepted);
    ga.trackPageView('/kit'); ga.trackPageView('/kit'); ga.initializeAnalytics();
    assert.equal(entries('config').length, 1);
    assert.equal(entries('config')[0][1], 'G-KREW1XWX0X');
    assert.equal(entries('config')[0][2].send_page_view, false);
    assert.equal(entries('config')[0][2].allow_google_signals, false);
    assert.equal(events('page_view').length, 1);
    assert.match(events('page_view')[0][2].page_location, /utm_campaign=ngo_visits/);
    assert.ok(!events('page_view')[0][2].page_location.includes('secret'));
    window.location = new URL('https://destekol.org/en/about');
    ga.syncAnalyticsConsent(accepted); ga.trackPageView('/en/about');
    assert.equal(events('page_view').length, 2);
    assert.equal(entries('config').length, 1);
});

test('navigating from a consented website page to Kit denies storage', () => {
    browser('/en/about'); ga.syncAnalyticsConsent(accepted); ga.trackPageView('/en/about');
    assert.equal(window.__destekolGA4.granted, true);
    window.location = new URL('https://destekol.org/kit');
    ga.syncAnalyticsConsent(null); ga.trackPageView('/kit');
    assert.equal(events('page_view').length, 1);
    assert.equal(entries('config').length, 1);
    assert.equal(window.__destekolGA4.granted, false);
    assert.equal(entries('consent').at(-1)[2].analytics_storage, 'denied');
});

test('private and authentication routes never initialize or send analytics', () => {
    for (const path of ['/admin/kit', '/api/admin/kit', '/en/account', '/en/contact/track?token=secret', '/en/donate/success', '/reset-password', '/en/unsubscribe', '/en/user%40example.com']) {
        browser(path); ga.syncAnalyticsConsent(accepted); ga.trackPageView(path);
        assert.equal(entries('event').length, 0, path);
        assert.equal(entries('config').length, 0, path);
    }
});

test('Ads page view conversion fires once on either campaign locale only with marketing consent', () => {
    for (const locale of ['en', 'ar']) {
        const path = `/${locale}/Discover_Destek%20Ol`;
        browser(path); ga.syncAnalyticsConsent(accepted); ga.trackPageView(path);
        assert.equal(events('conversion').length, 0);
        browser(path); ga.syncAnalyticsConsent(allAccepted); ga.trackPageView(path); ga.trackPageView(path);
        assert.equal(events('conversion').length, 1);
        assert.equal(events('conversion')[0][2].send_to, 'AW-18526660893/uHVuCPC3k7wdEJ3SmYJF');
    }
});

test('confirmed contact lead queues once without leaking reference or form fields', () => {
    for (const locale of ['ar', 'en', 'fr', 'tr']) {
        browser(`/${locale}/contact`); ga.syncAnalyticsConsent(accepted); ga.initializeAnalytics();
        assert.equal(ga.trackContactFormSuccess('DO-TEST-REF', locale), true);
        assert.equal(ga.trackContactFormSuccess('DO-TEST-REF', locale), false);
        assert.equal(events('generate_lead').length, 1);
        assert.equal(events('generate_lead')[0][2].site_language, locale.toUpperCase());
        assert.ok(!JSON.stringify(entries('event')).includes('DO-TEST-REF'));
        ga.syncAnalyticsConsent(rejected);
        assert.equal(ga.trackContactFormSuccess('DO-OTHER-REF', locale), false);
    }
});

test('server-confirmed contact sends the verified Ads label once with marketing consent', () => {
    for (const locale of ['ar', 'en', 'fr', 'tr']) {
        browser(`/${locale}/contact`); ga.syncAnalyticsConsent(allAccepted); ga.initializeAnalytics();
        assert.equal(ga.trackContactFormSuccess('DO-TEST-REF', locale), true);
        assert.equal(ga.trackContactFormSuccess('DO-TEST-REF', locale), false);
        assert.equal(events('conversion').length, 1);
        assert.equal(events('conversion')[0][2].send_to, 'AW-18526660893/gDjFCKP4osIdEJ3SmYJF');
        assert.ok(!JSON.stringify(entries('event')).includes('DO-TEST-REF'));
    }
    browser('/en/contact'); ga.syncAnalyticsConsent({ ...allAccepted, analytics: false });
    assert.equal(ga.trackContactFormSuccess('DO-SECOND-REF', 'en'), true);
    assert.equal(events('generate_lead').length, 0);
    assert.equal(events('conversion').length, 1);
});

test('campaign URLs retain only safe UTMs and never include fragments, email, tokens or searches', () => {
    assert.equal(ga.analyticsLocation('https://destekol.org/kit?utm_source=qr&token=secret&q=name#private'), 'https://destekol.org/kit?utm_source=qr');
    assert.equal(ga.analyticsLocation('https://destekol.org/kit?utm_campaign=person%40example.com'), 'https://destekol.org/kit');
    assert.equal(ga.analyticsLocation('https://user:secret@destekol.org/kit'), null);
    assert.equal(ga.analyticsLink('https://drive.google.com/file/d/public/view?token=secret'), 'https://drive.google.com/file/d/public/view');
    assert.equal(ga.analyticsLink('mailto:person@example.com'), null);
});

test('saved Kit records, future partnership and custom cards emit one click with stable names in every language', () => {
    const mapping = {
        website: 'official_website',
        brochure: 'official_website', // Current saved website card retains its old CMS ID.
        'custom-e52da41f-1a6a-4472-9227-d1389735cae0': 'brochure',
        portfolio: 'portfolio', sustainability: 'sustainability_report',
        video: 'promotional_video', partnerships: 'partnership', contact: 'contact',
        'custom-123': 'custom-123',
    };
    for (const locale of ['en', 'tr', 'ar']) {
        browser(); ga.syncAnalyticsConsent(accepted); ga.initializeAnalytics();
        for (const [id, name] of Object.entries(mapping)) {
            const before = events('kit_link_click').length;
            ga.trackKitResourceClick({ id }, 'https://destekol.org/document.pdf?token=hidden', locale);
            assert.equal(events('kit_link_click').length, before + 1);
            const payload = events('kit_link_click').at(-1)[2];
            assert.equal(payload.kit_link_name, name);
            assert.equal(payload.link_id, id);
            assert.equal(payload.kit_language, locale);
            assert.equal(payload.link_url, 'https://destekol.org/document.pdf');
            assert.ok(!('link_text' in payload));
        }
        assert.equal(events('file_download').length, Object.keys(mapping).length);
        assert.equal(events('promotional_video_click').length, 1);
        assert.equal(events('file_download')[0][2].kit_language, locale);
        assert.ok(!JSON.stringify(entries('event')).includes('hidden'));
        const before = events('kit_link_click').length;
        assert.equal(ga.trackKitResourceClick({ id: 'visits' }, '/old.pdf', locale), false);
        assert.equal(events('kit_link_click').length, before);
        assert.ok(!JSON.stringify(entries('event')).includes('marketing_kit'));
    }
    const before = events('file_download').length;
    ga.trackKitResourceClick({ id: 'brochure' }, 'https://drive.google.com/drive/folders/public', 'tr');
    assert.equal(events('file_download').length, before); // A folder click is not a PDF download.
});

test('language selection tracks only real changes; debug mode is explicitly opt-in', () => {
    browser('/kit?ga_debug=1'); ga.syncAnalyticsConsent(accepted); ga.initializeAnalytics();
    ga.trackLanguageSelection('en', 'en', 'kit');
    ga.trackLanguageSelection('en', 'ar', 'kit');
    assert.equal(events('language_select').length, 1);
    assert.equal(events('language_select')[0][2].selected_language, 'AR');
    assert.equal(events('language_select')[0][2].kit_language, 'ar');
    assert.equal(events('language_select')[0][2].debug_mode, true);
    browser(); ga.syncAnalyticsConsent(accepted); ga.initializeAnalytics();
    assert.ok(!('debug_mode' in entries('config')[0][2]));
});

test('QR attribution survives en, tr and ar language changes without another page view', () => {
    const route = '/kit?utm_source=qr&utm_medium=print&utm_campaign=institutional_visits&ga_debug=1';
    browser(route); ga.syncAnalyticsConsent(accepted); ga.trackPageView(route);
    for (const [previous, selected] of [['en', 'tr'], ['tr', 'ar'], ['ar', 'en']]) {
        ga.trackLanguageSelection(previous, selected, 'kit');
        ga.trackLanguageSelection(selected, selected, 'kit');
        ga.trackKitResourceClick({ id: 'website' }, 'https://destekol.org/', selected);
        ga.trackPageView(route);
    }
    assert.equal(entries('config').length, 1);
    assert.equal(events('page_view').length, 1);
    assert.deepEqual(events('language_select').map(row => row[2].kit_language), ['tr', 'ar', 'en']);
    for (const row of entries('event')) {
        assert.equal(new URL(row[2].page_location).searchParams.get('utm_campaign'), 'institutional_visits');
        assert.equal(new URL(row[2].page_location).searchParams.get('utm_source'), 'qr');
        assert.ok(!row[2].page_location.includes('ga_debug'));
    }
    assert.ok(window.location.href.includes('utm_medium=print'));
});

test('navigation callbacks are attached only to the primary Kit click and invalid URLs are not queued', () => {
    browser(); ga.syncAnalyticsConsent(accepted); ga.initializeAnalytics();
    const done = () => {};
    assert.equal(ga.trackKitResourceClick({ id: 'brochure' }, '/brochure.pdf', 'en', done), true);
    assert.equal(events('kit_link_click')[0][2].event_callback, done);
    assert.equal(events('kit_link_click')[0][2].event_timeout, 800);
    assert.ok(!('event_callback' in events('file_download')[0][2]));
    assert.equal(ga.trackKitResourceClick({ id: 'website' }, 'javascript:alert(1)', 'en'), false);
    assert.equal(events('kit_link_click').length, 1);
    browser('/admin/kit');
    assert.equal(ga.trackKitResourceClick({ id: 'website' }, 'https://destekol.org/', 'en', done), false);
});

test('revoking consent denies storage immediately and stops further events', () => {
    browser('/en'); ga.syncAnalyticsConsent(accepted); ga.trackPageView('/en');
    const dataLayer = window.dataLayer;
    ga.syncAnalyticsConsent(rejected); ga.trackFileDownload('/report.pdf');
    assert.equal(window.dataLayer, dataLayer);
    assert.equal(events('file_download').length, 0);
    assert.equal(entries('consent').at(-1)[2].analytics_storage, 'denied');
});

test('website navigation records safe destinations and languages, excluding private and contact identifiers', () => {
    browser('/tr/projects'); ga.syncAnalyticsConsent(accepted); ga.initializeAnalytics();
    ga.trackWebsiteLinkClick('/tr/donate?donor=secret&amount=10');
    ga.trackWebsiteLinkClick('https://partner.example/about?token=secret');
    for (const href of ['/en/account', '/admin', '/en/contact/track?token=secret', 'mailto:person@example.com']) ga.trackWebsiteLinkClick(href);
    assert.equal(events('site_link_click').length, 2);
    assert.equal(events('site_link_click')[0][2].link_type, 'internal');
    assert.equal(events('site_link_click')[1][2].link_type, 'outbound');
    assert.equal(events('site_link_click')[0][2].site_language, 'TR');
    assert.equal(window.__destekolGA4.granted, true);
    assert.ok(!JSON.stringify(entries('event')).includes('secret'));
});

test('the kit has no cookie banner or consent dependency and keeps its language preference', () => {
    const kit = fs.readFileSync('components/kit/KitPage.tsx', 'utf8');
    assert.ok(!kit.includes('CookieBanner'));
    assert.ok(!kit.includes('readConsent'));
    assert.ok(kit.includes('LANGUAGE_COOKIE'));
});

test('the first homepage effect uses saved acceptance instead of temporarily replacing it with null', () => {
    browser('/en');
    const effects = [];
    window.addEventListener = () => {};
    window.removeEventListener = () => {};
    global.document = { addEventListener() {}, removeEventListener() {}, querySelector() { return true; } };
    const componentModule = { exports: {} };
    const source = ts.transpileModule(fs.readFileSync('components/site/GoogleAnalytics.tsx', 'utf8'), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
    }).outputText;
    const mocks = {
        react: { useState: initial => [initial, () => {}], useEffect: effect => effects.push(effect) },
        'next/script': { __esModule: true, default: () => null },
        'next/navigation': { usePathname: () => '/en', useSearchParams: () => new URLSearchParams() },
        '@/lib/cookie-consent': { readConsent: () => accepted },
        '@/lib/analytics': ga,
    };
    new Function('require', 'module', 'exports', source)(name => name in mocks ? mocks[name] : require(name), componentModule, componentModule.exports);
    componentModule.exports.default();
    const cleanups = effects.map(effect => effect());
    assert.equal(window.__destekolGA4.granted, true);
    assert.equal(events('page_view').length, 1);
    assert.equal(entries('consent').at(-1)[2].analytics_storage, 'granted');
    cleanups.forEach(cleanup => cleanup?.());
    delete global.document;
});

test.after(() => { delete global.window; delete global.document; });
