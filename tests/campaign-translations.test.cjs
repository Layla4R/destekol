const {test} = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
require('tsx/cjs');
const {planTranslation} = require('../lib/translation-content.ts');
const {translateCampaign} = require('../lib/auto-translate.ts');
const {translateCampaignBatch} = require('../lib/campaign-translation.ts');
const {adminApiPolicy} = require('../lib/admin-policy.ts');

const title = 'Somalia Food Basket Campaign';
const translation = 'حملة السلال الغذائية في الصومال';

test('Campaign auto detection preserves URLs, paragraphs, tags and non-editorial values', () => {
    const plan = planTranslation([title, '<p>Donate</p>\n\nhttps://example.org/help\n100', 'توزيع', 'Donate'], 'auto');
    assert.deepEqual(plan.texts, [title, 'Donate', 'توزيع']);
    assert.deepEqual(plan.apply([translation, 'تبرع', 'توزيع']), [translation, '<p>تبرع</p>\n\nhttps://example.org/help\n100', 'توزيع', 'تبرع']);
    assert.deepEqual(planTranslation([title, 'تبرع']).texts, ['تبرع']);
});

test('English campaign reaches Arabic translator and same-language results cannot report success', async t => {
    const fetch = t.mock.method(global, 'fetch', async (url, init) => {
        assert.equal(url, '/api/admin/campaigns/translate');
        const {sections,targetLang} = JSON.parse(init.body);
        return Response.json({sections:targetLang === 'ar' ? [translation] : sections});
    });
    assert.equal(adminApiPolicy('/api/admin/campaigns/translate','POST').permission, 'campaigns.edit');
    assert.deepEqual(await translateCampaign([title,'',''], 'ar'), [translation,'','']);
    await assert.rejects(translateCampaign([title], 'en'), /unchanged/);
    await assert.rejects(translateCampaign(['123'], 'fr'), /no saved text/);
    assert.equal(fetch.mock.callCount(), 2);
});

test('Campaign translation is atomic if a later batch fails', async t => {
    let n = 0;
    t.mock.method(global, 'fetch', async (_, init) => ++n === 1
        ? Response.json({sections:JSON.parse(init.body).sections.map(() => translation)})
        : Response.json({error:'Unavailable'}, {status:502}));
    const input = Array.from({length:9}, (_,i) => title+i).join('\n');
    await assert.rejects(translateCampaign([input], 'ar'), /Unavailable/);
    assert.equal(n,2);
});

test('Google detects the source, accepts Arabic and combines sentences', async t => {
    t.mock.method(global, 'fetch', async url => {
        assert.equal(url.searchParams.get('sl'),'auto');
        assert.equal(url.searchParams.get('tl'),'ar');
        return Response.json([[['حملة '],['السلال الغذائية في الصومال']], null, 'en']);
    });
    assert.deepEqual(await translateCampaignBatch([title],'ar',new AbortController().signal),[translation]);
});

test('Fallback handles Google outage or unchanged output and rejects incomplete translations', async t => {
    const original = process.env.GROQ_API_KEY;
    t.after(() => { if (original === undefined) delete process.env.GROQ_API_KEY; else process.env.GROQ_API_KEY = original; });
    process.env.GROQ_API_KEY = 'local-test';
    let outage = true, translations = [{source:'en',text:translation}];
    t.mock.method(global, 'fetch', async url => {
        if (url.hostname === 'translate.googleapis.com')
            return outage ? new Response(null,{status:503}) : Response.json([[[title]],null,'en']);
        assert.equal(new URL(url).hostname,'api.groq.com');
        return Response.json({choices:[{finish_reason:'stop',message:{content:JSON.stringify({translations})}}]});
    });
    const run = () => translateCampaignBatch([title], 'ar', new AbortController().signal);
    assert.deepEqual(await run(),[translation]);
    outage = false;
    assert.deepEqual(await run(),[translation]);
    translations = [];
    await assert.rejects(run(), /Incomplete/);
});

function load(file, mocks) {
    const out = {};
    const js = ts.transpileModule(fs.readFileSync(file,'utf8'), {
        compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}
    }).outputText;
    new Function('require','exports',js)(name => mocks[name] ?? require(name),out);
    return out;
}

test('Saving, loading and removing Arabic changes public list and detail with per-field fallback', async () => {
    const campaign = {id:'test',slug:'example',title,summary:'Summary',description:'Description'};
    let saved = null;
    const db = {from(table) {
        let rows = table === 'Campaign' ? [campaign] : table === 'CampaignTranslation' && saved ? [saved] : [];
        return {
            get data() { return rows; },
            select(){return this;}, order(){return this;}, in(){return this;},
            eq(key,val){rows = rows.filter(row => row[key] === val);return this;},
            maybeSingle(){return {data:rows[0]};}, single(){return {data:saved};},
            upsert(row){saved = row;return this;}, delete(){saved=null;return this;},
        };
    }};
    const mocks = {
        '@/lib/supabase':{getSupabase:()=>db,getSupabaseOrNull:()=>db},
        '@/lib/admin-access':{requireRoutePermission:async()=>{}},
        'next/cache':{revalidatePath(){}},react:{cache:fn=>fn}
    };
    const api = load('app/api/admin/campaigns/translations/route.ts',mocks);
    const site = load('lib/services/campaign.service.ts',mocks);
    const request = {json:async()=>({campaignId:'test',locale:'ar',title:translation,description:'التفاصيل'})};
    assert.equal((await api.POST(request)).status,200);
    const result = await api.GET({url:'https://example.org/?campaignId=test&locale=ar'});
    assert.equal((await result.json()).translation.title,translation);
    assert.equal((await site.getPublicCampaigns('ar'))[0].title,translation);
    assert.equal((await site.getPublicCampaigns('en'))[0].title,title);
    const detail = await site.getCampaignDetails("example",'ar');
    assert.equal(detail.displaySummary,'Summary');
    assert.equal(detail.displayDescription,'التفاصيل');
    assert.equal((await api.DELETE(request)).status,200);
    assert.equal((await site.getPublicCampaigns('ar'))[0].title,title);
});
