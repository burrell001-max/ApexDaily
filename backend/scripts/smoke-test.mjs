// Smoke test for a deployed Worker. Creates a throwaway account and deletes it at the end.
// Usage: API_URL=https://your-worker.workers.dev node scripts/smoke-test.mjs
const API = (process.env.API_URL || '').replace(/\/+$/, '');
if (!API) { console.error('Set API_URL first.'); process.exit(1); }

let token = '';
async function call(method, path, body, raw) {
  const headers = {};
  if (token) headers.Authorization = 'Bearer ' + token;
  if (body && !raw) headers['Content-Type'] = 'application/json';
  const res = await fetch(API + path, { method, headers, body: raw ? body : (body ? JSON.stringify(body) : undefined) });
  let data = {};
  try { data = await res.json(); } catch (e) {}
  return { status: res.status, data };
}
function check(name, cond, extra) {
  console.log((cond ? 'PASS ' : 'FAIL ') + name + (cond ? '' : ' ' + JSON.stringify(extra || '')));
  if (!cond) process.exitCode = 1;
}

const email = 'smoke-' + Date.now() + '@example.com';
const password = 'test-pass-' + Date.now();

const health = await call('GET', '/api/health');
check('health', health.status === 200 && health.data.ok === true, health);

let r = await call('POST', '/api/auth/register', { email, password });
check('register', r.status === 200 && !!r.data.token, r);
token = r.data.token;

r = await call('GET', '/api/me');
check('me', r.status === 200 && r.data.user.email === email && typeof r.data.stats.posts_sent === 'number', r);
check('limits present', !!(r.data.limits && r.data.limits.posts_per_day === 10 && r.data.limits.schedule_days === 183), r.data.limits);

r = await call('POST', '/api/auth/logout');
check('logout', r.status === 200, r);
r = await call('POST', '/api/auth/login', { email, password });
check('login', r.status === 200 && !!r.data.token, r);
token = r.data.token;

r = await call('POST', '/api/posts', { page_id: 'nope', type: 'text', text: 'hi', mode: 'draft' });
check('post needs a connected page', r.status === 400, r);

r = await call('GET', '/api/facebook/start', undefined);
check('facebook start is POST only', r.status === 404 || r.status === 405, r);
r = await call('POST', '/api/facebook/start');
check('facebook start returns official login URL', r.status === 200 && /facebook\.com\/v\d+\.\d+\/dialog\/oauth/.test(r.data.url || '') && /pages_manage_posts/.test(r.data.url || ''), r);

r = await call('POST', '/api/facebook/start');
check('facebook scope list', /pages_show_list/.test(r.data.url || '') && /pages_read_engagement/.test(r.data.url || ''), r.data.url);

if (process.env.TEST_AI === '1') {
  r = await call('POST', '/api/ai/draft', { page_id: 'nope', topic: 'x' });
  check('ai draft needs page', r.status === 404 || r.status === 400, r);
}

r = await call('POST', '/api/account/delete', { confirm: 'WRONG' });
check('delete needs DELETE confirm', r.status === 400, r);
r = await call('POST', '/api/account/delete', { confirm: 'DELETE' });
check('account delete', r.status === 200 && r.data.ok === true, r);
r = await call('GET', '/api/me');
check('session gone after delete', r.status === 401, r);

console.log(process.exitCode ? 'SMOKE TEST FAILED' : 'SMOKE TEST OK');
