const fs = require('node:fs');
const ts = require('typescript');
const test = require('node:test');
const assert = require('node:assert/strict');
const React = require('react');
function load(file, mocks={}) {
 const mod={exports:{}};
 const compiled=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,esModuleInterop:true,target:ts.ScriptTarget.ES2020}}).outputText;
 new Function('require','module','exports','React',compiled)(name=>name in mocks?mocks[name]:require(name),mod,mod.exports,React);
 return mod.exports;
}
function form(node){if(node?.type==='form')return node;for(const child of React.Children.toArray(node?.props?.children)){const found=form(child);if(found)return found;}}
const authConfig = load('lib/admin-auth-config.ts');
test('login loads a fresh document at the permitted page and clears the previous account cache',async()=>{
 const savedFetch=global.fetch,savedWindow=global.window;
 try {
  for(const destination of ['/admin','/admin/pages','/admin/donations','/admin/messages','/admin/forbidden']) {
   const events=[];const states=[];
   global.window={location:{replace:path=>events.push(['navigate',path])}};
   global.fetch=async()=>({ok:true,json:async()=>({token:'test-token',redirectTo:destination})});
   const Page=load('app/admin/login/LoginForm.tsx',{'react':{...React,useState:value=>[value,next=>states.push(next)]},'@/components/admin/AdminBranding':{useAdminBranding:()=>({logo:'/logo.png',name:'Destekol'})},'@/components/icons':()=>null,'next/image':()=>null,'@/lib/admin-fetch':{clearAdminToken:()=>events.push(['clear']),storeAdminToken:token=>events.push(['store',token])}}).default;
   await form(Page({legacy:true,microsoft:false})).props.onSubmit({preventDefault(){}});
   assert.deepEqual(events,[['clear'],['store','test-token'],['navigate',destination]]);
   assert.equal(states.at(-1),true,'keep submit disabled until the document loads');
  }
 }finally{global.fetch=savedFetch;global.window=savedWindow;}
});
test('failed login stays on the form and never replaces the active session',async()=>{
 const savedFetch=global.fetch,savedWindow=global.window;const states=[];
 try{
  global.window={location:{replace(){assert.fail('must not navigate')}}};
  global.fetch=async()=>({ok:false,json:async()=>({error:'Invalid email or password.'})});
  const Page=load('app/admin/login/LoginForm.tsx',{'react':{...React,useState:value=>[value,next=>states.push(next)]},'@/components/admin/AdminBranding':{useAdminBranding:()=>({logo:'/logo.png',name:'Destekol'})},'@/components/icons':()=>null,'next/image':()=>null,'@/lib/admin-fetch':{clearAdminToken(){assert.fail('must not clear')},storeAdminToken(){assert.fail('must not store')}}}).default;
  await form(Page({legacy:true,microsoft:false})).props.onSubmit({preventDefault(){}});
  assert(states.includes('Invalid email or password.'));assert.equal(states.at(-1),false);
 }finally{global.fetch=savedFetch;global.window=savedWindow;}
});
test('login endpoint uses current permissions to return a direct role landing page',async()=>{
 const permissions=load('lib/permissions.ts'),policy=load('lib/admin-policy.ts',{'./permissions':permissions});
 for(const [role,preset,path]of [['ADMIN',null,'/admin'],['VIEWER','viewer','/admin/pages'],['EDITOR','editor','/admin/pages'],['FINANCE','finance_manager','/admin/donations'],['COMPLAINTS','complaints_officer','/admin/messages']]){
  const user={email:'fixture@destekol.test',role,isStaff:role!=='ADMIN',permissions:preset?permissions.PRESET_ROLES[preset].permissions:[],passwordHash:'test-only'};
  const route=load('app/api/admin/auth/login/route.ts',{'@/lib/admin-policy':policy,'@/lib/admin-auth-config':authConfig,'@/lib/auth':{createAdminSession:async()=> 'test-token'},'@/lib/session-secret':{getSessionSecret:()=>new Uint8Array(32)},'bcryptjs':{compare:async()=>true},'@/lib/supabase':{getSupabase:()=>({from:()=>({select(columns){assert(columns.includes('permissions'));return this},eq(){return this},maybeSingle:async()=>({data:user,error:null})})})}});
  const r=await route.POST(new Request('http://localhost/api/admin/auth/login',{method:'POST',body:JSON.stringify({email:user.email,password:'fixture-only'})}));
  assert.equal(r.status,200);assert.equal((await r.json()).redirectTo,path);assert.equal(r.headers.get('cache-control'),'no-store');
 }
 assert(!/console\./.test(fs.readFileSync('app/admin/login/page.tsx','utf8')),'never log the returned session token');
});

test('Microsoft pilot validates signed tokens and existing account access before issuing an admin session', async (t) => {
 const { randomBytes, createHash } = require('node:crypto');
 const { NextRequest } = require('next/server');
 const jose = require('jose');
 const tenant = '11111111-1111-4111-8111-111111111111';
 const client = '22222222-2222-4222-8222-222222222222';
 const object = '33333333-3333-4333-8333-333333333333';
 const unlinked = '44444444-4444-4444-8444-444444444444';
 const origin = 'https://admin.example.invalid';
 const memberMap = JSON.stringify({ [object]: 'staff-1' });
 const env = {
  ADMIN_AUTH_MODE: 'pilot',
  ADMIN_ENTRA_TENANT_ID: tenant,
  ADMIN_ENTRA_CLIENT_ID: client,
  ADMIN_ENTRA_ORIGIN: origin,
  ADMIN_ENTRA_KEY: randomBytes(32).toString('base64url'),
  ADMIN_ENTRA_CLIENT_SECRET: 'fixture-only',
  ADMIN_ENTRA_USER_MAP: memberMap,
 };
 const oldEnv = Object.fromEntries(Object.keys(env).map(name => [name, process.env[name]]));
 Object.assign(process.env, env);
 t.after(() => {
  for (const [name, value] of Object.entries(oldEnv)) {
   if (value === undefined) delete process.env[name];
   else process.env[name] = value;
  }
 });

 const { publicKey, privateKey } = await jose.generateKeyPair('RS256');
 const { privateKey: wrongKey } = await jose.generateKeyPair('RS256');
 const entra = load('lib/admin-entra.ts', {
  './admin-auth-config': authConfig,
  jose: { ...jose, createRemoteJWKSet(url) {
   assert.equal(url.href, `https://login.microsoftonline.com/${tenant}/discovery/v2.0/keys`);
   return async () => publicKey;
  } },
 });
 const start = load('app/api/admin/auth/microsoft/start/route.ts', {
  '@/lib/admin-auth-config': authConfig, '@/lib/admin-entra': entra,
 }).POST;
 const requestHeaders = new Headers({ host: new URL(origin).host });
 const jar = new Map();
 const legacyKey = randomBytes(32);
 let user = { id: 'staff-1', email: 'existing@example.invalid', role: 'VIEWER', isStaff: true, permissions: ['pages.view'] };
 const auth = load('lib/auth.ts', {
  './admin-auth-config': authConfig, './admin-entra': entra,
  'next/headers': { headers: () => requestHeaders, cookies: () => ({
   get: name => jar.has(name) ? { value: jar.get(name) } : undefined,
   delete: name => jar.delete(name),
   set: (name, value, options) => options.maxAge === 0 ? jar.delete(name) : jar.set(name, value),
  }) },
  './request-site': { getRequestSite: () => ({ id: 'destekol' }) },
  './session-secret': { getSessionSecret: () => legacyKey },
  './tenant': { isSiteSession: (payload, site) => payload.site === site },
  './supabase': { getSupabase: () => ({ from(table) {
   assert.equal(table, 'User');
   return { select() { return this; }, eq(field, value) {
    assert.equal(field, 'id');
    assert.equal(value, 'staff-1');
    return this;
   }, async maybeSingle() { return { data: user, error: null }; } };
  } }) },
 });
 const { middleware } = load('middleware.ts', {
  './lib/admin-auth-config': authConfig,
  './lib/session-secret': { getSessionSecret: () => legacyKey },
  './lib/tenant': load('lib/tenant.ts'),
  './lib/kit-config': {},
 });
 const policy = load('lib/admin-policy.ts', { './permissions': load('lib/permissions.ts') });
 const callback = load('app/api/admin/auth/microsoft/callback/route.ts', {
  '@/lib/admin-auth-config': authConfig, '@/lib/admin-entra': entra, '@/lib/auth': auth, '@/lib/admin-policy': policy,
 }).POST;
 const config = authConfig.getEntraAdminConfig(new URL(origin).host);
 const startRequest = new NextRequest(origin + '/api/admin/auth/microsoft/start', {
  method: 'POST', headers: { host: new URL(origin).host, origin },
 });
 const started = await start(startRequest);
 const transaction = started.cookies.get(authConfig.entraTransactionCookie);
 const authorize = new URL(started.headers.get('location'));
 assert.equal(started.status, 303);
 assert.equal(authorize.pathname, `/${tenant}/oauth2/v2.0/authorize`);
 assert.equal(authorize.searchParams.get('response_mode'), 'form_post');
 assert.equal(authorize.searchParams.get('scope'), 'openid profile');
 assert.equal(authorize.searchParams.get('redirect_uri'), origin + authConfig.entraCallbackPath);
 assert(transaction.httpOnly && transaction.secure);
 assert.equal(transaction.sameSite, 'none');

 let token;
 let exchanges = 0;
 const redeemed = new Set();
 t.mock.method(global, 'fetch', async (url, options) => {
  exchanges++;
  assert.equal(url, `https://login.microsoftonline.com/${tenant}/oauth2/v2.0/token`);
  assert.equal(createHash('sha256').update(options.body.get('code_verifier')).digest('base64url'), authorize.searchParams.get('code_challenge'));
  assert.equal(options.body.get('redirect_uri'), origin + authConfig.entraCallbackPath);
  const code = options.body.get('code');
  if (redeemed.has(code)) return new Response(null, { status: 400 });
  redeemed.add(code);
  return Response.json({ id_token: token });
 });
 let nextCode = 0;
 function callbackWith(overrides = {}, cookie = transaction.value) {
  return callback(new NextRequest(origin + authConfig.entraCallbackPath, {
   method: 'POST',
   headers: { host: new URL(origin).host, cookie: `${transaction.name}=${cookie}` },
   body: new URLSearchParams({ code: `fixture-${++nextCode}`, state: authorize.searchParams.get('state'), ...overrides }),
  }));
 }
 const issuer = `https://login.microsoftonline.com/${tenant}/v2.0`;
 const claims = { tid: tenant, oid: object, nonce: authorize.searchParams.get('nonce'), acct: 0 };
 function sign(overrides = {}, options = {}) {
  return new jose.SignJWT({ ...claims, ...overrides }).setProtectedHeader({ alg: 'RS256' })
   .setSubject('fixture-subject').setIssuer(options.issuer || issuer).setAudience(options.audience || client)
   .setIssuedAt().setExpirationTime(options.expiration || '1h').sign(options.key || privateKey);
 }

 assert.equal((await callbackWith({ state: 'invalid' })).headers.get('location'), '/admin/login?microsoft=failed');
 assert.equal(exchanges, 0);
 for (const [overrides, options] of [
  [{}, { key: wrongKey }], [{}, { issuer: 'https://invalid.example' }], [{}, { audience: 'wrong' }],
  [{ tid: unlinked }, {}], [{ nonce: 'wrong' }, {}], [{ acct: 1 }, {}], [{}, { expiration: '1s ago' }],
 ]) {
  token = await sign(overrides, options);
  const rejected = await callbackWith();
  assert.equal(rejected.headers.get('location'), '/admin/login?microsoft=failed');
  assert.equal(rejected.cookies.get(authConfig.entraAdminCookie), undefined);
 }
 token = await sign({ oid: unlinked, email: user.email, roles: ['ADMIN'] });
 assert.equal((await callbackWith()).headers.get('location'), '/admin/login?microsoft=denied');
 token = await sign({ roles: ['ADMIN'] });
 user.role = 'DONOR';
 assert.equal((await callbackWith()).headers.get('location'), '/admin/login?microsoft=denied');
 user.role = 'VIEWER';
 const loggedIn = await callbackWith({ code: 'once' });
 assert.equal(loggedIn.headers.get('location'), '/admin/pages');
 assert.equal(loggedIn.headers.get('cache-control'), 'no-store');
 assert.equal(loggedIn.cookies.get(transaction.name).maxAge, 0);
 const session = loggedIn.cookies.get(authConfig.entraAdminCookie);
 assert(session.httpOnly && session.secure);
 assert.equal(session.sameSite, 'lax');
 const adminPage = origin + '/admin/pages';
 const pageRequest = (cookie) => new NextRequest(adminPage, {
  headers: { host: new URL(origin).host, ...(cookie ? { cookie } : {}) },
 });
 assert.equal(new URL((await middleware(pageRequest())).headers.get('location')).pathname, '/admin/login');
 const sessionCookie = `${session.name}=${session.value}`;
 assert.equal((await middleware(pageRequest(sessionCookie))).headers.get('x-middleware-next'), '1');
 const publicPage = await middleware(new NextRequest(origin + '/campaigns', { headers: { host: new URL(origin).host } }));
 assert.equal(new URL(publicPage.headers.get('x-middleware-rewrite')).pathname, '/tr/campaigns');
 assert.equal((await callbackWith({ code: 'once' })).headers.get('location'), '/admin/login?microsoft=failed');
 jar.set(session.name, session.value);
 assert.equal((await auth.getAdminSession()).role, 'VIEWER');
 assert.deepEqual((await auth.getAdminSession()).permissions, ['pages.view']);
 await assert.rejects(() => auth.requireSuperAdmin(), /UNAUTHORIZED/);
 user = { ...user, permissions: ['reports.view'] };
 assert.deepEqual((await auth.getAdminSession()).permissions, ['reports.view']);
 requestHeaders.set('origin', 'https://other.example');
 assert.equal(await auth.getAdminSession({ method: 'POST', headers: requestHeaders }), null);
 requestHeaders.delete('origin');
 user.accessExpiresAt = '2000-01-01T00:00:00Z';
 assert.equal(await auth.getAdminSession(), null);
 delete user.accessExpiresAt;
 process.env.ADMIN_ENTRA_USER_MAP = JSON.stringify({ [object]: 'staff-1', [unlinked]: 'staff-1' });
 assert.equal(await auth.getAdminSession(), null);
 process.env.ADMIN_ENTRA_USER_MAP = memberMap;

 const logout = load('app/api/admin/auth/logout/route.ts', {
  '@/lib/admin-auth-config': authConfig, '@/lib/auth': auth,
 }).POST;
 const logoutRequest = origin + '/api/admin/auth/logout';
 assert.equal((await logout(new NextRequest(logoutRequest, {
  method: 'POST', headers: { host: new URL(origin).host, origin: 'https://other.example', cookie: sessionCookie },
 }))).status, 403);
 assert((await auth.getAdminSession()).id);
 assert.equal((await logout(new NextRequest(logoutRequest, {
  method: 'POST', headers: { host: new URL(origin).host, origin, cookie: sessionCookie },
 }))).status, 200);
 assert.equal(await auth.getAdminSession(), null);
 const expired = await authConfig.sealEntraCookie(config, 'session', { sub: 'staff-1', oid: object }, Math.floor(Date.now() / 1000) - 10);
 jar.set(session.name, expired);
 assert.equal(await auth.getAdminSession(), null);

 process.env.ADMIN_AUTH_MODE = 'entra';
 jar.delete(session.name);
 const legacy = await new jose.SignJWT({ email: user.email, role: 'VIEWER', site: 'destekol' })
  .setProtectedHeader({ alg: 'HS256' }).setExpirationTime('1h').sign(legacyKey);
 jar.set(authConfig.legacyAdminCookie, legacy);
 assert.equal(await auth.getAdminSession(), null);
 assert.equal(new URL((await middleware(pageRequest(`${authConfig.legacyAdminCookie}=${legacy}`))).headers.get('location')).pathname, '/admin/login');
 const disabledLogin = load('app/api/admin/auth/login/route.ts', {
  '@/lib/admin-auth-config': authConfig, '@/lib/admin-policy': policy, '@/lib/auth': auth,
  '@/lib/session-secret': {}, '@/lib/supabase': {},
 }).POST;
 assert.equal((await disabledLogin(new NextRequest(origin + '/api/admin/auth/login', { method: 'POST' }))).status, 401);
 const loginPage = load('app/admin/login/page.tsx', {
  '@/lib/admin-auth-config': authConfig, './LoginForm': () => null,
 }).default;
 assert.deepEqual(loginPage({ searchParams: {} }).props, { legacy: false, microsoft: true, microsoftError: undefined });
});
