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

function browser(path = '/en') {
    const location = new URL(`https://destekol.org${path}`);
    global.window = { location, document: { title: 'Destekol', referrer: '', documentElement: { lang: 'en' } } };
    return global.window;
}
function entries(command) { return (window.dataLayer || []).map(row => Array.from(row)).filter(row => row[0] === command); }
function events(name) { return entries('event').filter(row => row[1] === name); }

test('GA4 and Ads initialize on public pages without consent state', () => {
    for (const path of ['/', '/ar', '/en/contact', '/tr/projects', '/fr/news']) {
        browser(path);
        assert.equal(ga.initializeAnalytics(), true, path);
        ga.trackPageView(path);
        assert.deepEqual(entries('config').map(row => row[1]), ['G-KREW1XWX0X', 'AW-18526660893']);
        assert.equal(entries('consent').length, 0);
        assert.equal(events('page_view').length, 1);
        assert.equal(window[`ga-disable-${ga.GA_MEASUREMENT_ID}`], undefined);
        assert.equal(window[`ga-disable-${ga.GOOGLE_ADS_ID}`], undefined);
    }
});

test('one configuration and one view per route, including repeated effects', () => {
    browser('/kit?utm_source=qr&utm_campaign=ngo_visits&token=secret');
    ga.trackPageView('/kit'); ga.trackPageView('/kit'); ga.initializeAnalytics();
    assert.equal(entries('config').length, 2);
    assert.equal(entries('config')[0][2].send_page_view, false);
    assert.equal(entries('config')[0][2].allow_google_signals, false);
    assert.equal(entries('config')[1][2].allow_enhanced_conversions, false);
    assert.equal(events('page_view').length, 1);
    assert.match(events('page_view')[0][2].page_location, /utm_campaign=ngo_visits/);
    assert.ok(!events('page_view')[0][2].page_location.includes('secret'));
    window.location = new URL('https://destekol.org/en/about');
    ga.trackPageView('/en/about');
    assert.equal(events('page_view').length, 2);
    assert.equal(entries('config').length, 2);
});

test('private paths and sensitive URLs remain excluded', () => {
    for (const path of ['/admin/kit', '/api/admin/kit', '/en/account', '/en/contact/track?token=secret', '/en/donate/success', '/reset-password', '/en/unsubscribe', '/en/user%40example.com']) {
        browser(path); ga.trackPageView(path);
        assert.equal(entries('event').length, 0, path);
        assert.equal(entries('config').length, 0, path);
    }
});

test('Ads page view conversion fires once on each campaign language without a consent gate', () => {
    for (const locale of ['en', 'ar']) {
        const path = `/${locale}/Discover_Destek%20Ol`;
        browser(path); ga.trackPageView(path); ga.trackPageView(path);
        assert.equal(events('conversion').length, 1);
        assert.equal(events('conversion')[0][2].send_to, 'AW-18526660893/uHVuCPC3k7wdEJ3SmYJF');
    }
});

test('server-confirmed contact sends GA4 and Ads once without leaking form data', () => {
    for (const locale of ['ar', 'en', 'fr', 'tr']) {
        browser(`/${locale}/contact`);
        assert.equal(ga.trackContactFormSuccess('DO-TEST-REF', locale), true);
        assert.equal(ga.trackContactFormSuccess('DO-TEST-REF', locale), false);
        assert.equal(events('generate_lead').length, 1);
        assert.equal(events('generate_lead')[0][2].site_language, locale.toUpperCase());
        assert.equal(events('conversion').length, 1);
        assert.equal(events('conversion')[0][2].send_to, 'AW-18526660893/gDjFCKP4osIdEJ3SmYJF');
        assert.ok(!JSON.stringify(entries('event')).includes('DO-TEST-REF'));
    }
});

test('campaign attribution is sanitized', () => {
    assert.equal(ga.analyticsLocation('https://destekol.org/kit?utm_source=qr&token=secret&q=name#private'), 'https://destekol.org/kit?utm_source=qr');
    assert.equal(ga.analyticsLocation('https://destekol.org/kit?utm_campaign=person%40example.com'), 'https://destekol.org/kit');
    assert.equal(ga.analyticsLocation('https://user:secret@destekol.org/kit'), null);
    assert.equal(ga.analyticsLink('mailto:person@example.com'), null);
});

test('language, download, and safe website link events work without cookie choice', () => {
    browser('/tr/projects'); ga.trackPageView('/tr/projects');
    ga.trackLanguageSelection('tr', 'ar', 'site_header');
    ga.trackFileDownload('/brochure.pdf');
    ga.trackWebsiteLinkClick('/tr/donate?donor=secret&amount=10');
    assert.equal(events('language_select').length, 1);
    assert.equal(events('file_download').length, 1);
    assert.equal(events('site_link_click').length, 1);
    assert.ok(!JSON.stringify(entries('event')).includes('secret'));
});

test('site integration has no cookie-choice dependency', () => {
    const component = fs.readFileSync('components/site/GoogleAnalytics.tsx', 'utf8');
    assert.ok(!component.includes('readConsent'));
    assert.ok(!component.includes('syncAnalyticsConsent'));
    assert.ok(!component.includes('CONSENT_EVENT'));
    assert.ok(!fs.readFileSync('lib/analytics.ts', 'utf8').includes('gtag("consent"'));
});

test.after(() => { delete global.window; });
