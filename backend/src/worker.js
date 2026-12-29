// ApexDaily — Facebook Page Auto Post backend
// Cloudflare Worker + D1 (data) + R2 (media) + Cron Trigger (scheduler).
// No npm dependencies. All secret keys live in Worker secrets, never in the page.

const JSON_HEADERS = { 'content-type': 'application/json; charset=utf-8' };
const DAY = 24 * 60 * 60 * 1000;
const MAX_SCHEDULE_DAYS = 183; // about 6 months
const LIMITS = {
  pages: 3,
  postsPerDay: 10,
  postsPerMonth: 150,
  aiDraftsPerDay: 5,
  photoBytes: 10 * 1024 * 1024,
  videoBytes: 50 * 1024 * 1024,
  textChars: 5000,
  topicChars: 300,
  sessionDays: 30,
};

/* ---------------------------------------------------------------- utils */
const enc = new TextEncoder();
const dec = new TextDecoder();
function b64(bytes) { let s = ''; const b = new Uint8Array(bytes); for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s); }
function unb64(str) { const bin = atob(str); const out = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out; }
function hex(bytes) { return Array.from(new Uint8Array(bytes)).map(b => b.toString(16).padStart(2, '0')).join(''); }
function randomToken(n = 32) { const b = new Uint8Array(n); crypto.getRandomValues(b); return b64(b).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
async function sha256(str) { return hex(await crypto.subtle.digest('SHA-256', enc.encode(str))); }
async function hmac(secret, msg) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return b64(await crypto.subtle.sign('HMAC', key, enc.encode(msg)));
}
function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), { status, headers: { ...JSON_HEADERS, ...extra } });
}
function fail(message, status = 400, code = null) {
  return json({ error: message, code }, status);
}
function corsHeaders(env, request) {
  const allowed = (env.FRONTEND_ORIGIN || '').split(',').map(s => s.trim()).filter(Boolean);
  const origin = request.headers.get('Origin') || '';
  const okOrigin = allowed.includes(origin) ? origin : (allowed[0] || '*');
  return {
    'Access-Control-Allow-Origin': okOrigin,
    'Access-Control-Allow-Methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  };
}
function nowIso() { return new Date().toISOString(); }

/* ---------------------------------------------------------------- crypto */
async function aesKey(env) {
  const raw = unb64(env.ENCRYPTION_KEY || '');
  if (raw.length !== 32) throw new Error('ENCRYPTION_KEY must be 32 bytes, base64 encoded');
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
}
async function encryptSecret(env, plain) {
  const key = await aesKey(env);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(plain));
  return b64(iv) + '.' + b64(ct);
}
async function decryptSecret(env, packed) {
  const [ivB64, ctB64] = String(packed).split('.');
  const key = await aesKey(env);
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(ivB64) }, key, unb64(ctB64));
  return dec.decode(pt);
}
async function hashPassword(password, saltB64) {
  const salt = unb64(saltB64);
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 100000, hash: 'SHA-256' }, key, 256);
  return hex(bits);
}

/* ---------------------------------------------------------------- auth */
async function getSession(request, env) {
  const h = request.headers.get('Authorization') || '';
  const m = h.match(/^Bearer\s+(.+)$/i);
  if (!m) return null;
  const tokenHash = await sha256(m[1]);
  const row = await env.DB.prepare(
    'SELECT s.token_hash, s.expires_at, u.id, u.email, u.fb_user_id, u.fb_user_token_enc, u.fb_token_expires_at FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?'
  ).bind(tokenHash).first();
  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(tokenHash).run();
    return null;
  }
  return { tokenHash, user: row };
}
async function createSession(env, userId) {
  const token = randomToken(32);
  const tokenHash = await sha256(token);
  const expires = new Date(Date.now() + LIMITS.sessionDays * DAY).toISOString();
  await env.DB.prepare('INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)')
    .bind(tokenHash, userId, expires, nowIso()).run();
  return { token, expires_at: expires };
}
function validEmail(e) { return typeof e === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && e.length <= 200; }

/* ---------------------------------------------------------------- limits */
async function usage(env, userId) {
  const now = new Date();
  const dayStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate())).toISOString();
  const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1)).toISOString();
  const [day, month, pages, sent, ai] = await Promise.all([
    env.DB.prepare("SELECT COUNT(*) AS n FROM posts WHERE user_id = ? AND created_at >= ?").bind(userId, dayStart).first(),
    env.DB.prepare('SELECT COUNT(*) AS n FROM posts WHERE user_id = ? AND created_at >= ?').bind(userId, monthStart).first(),
    env.DB.prepare('SELECT COUNT(*) AS n FROM pages WHERE user_id = ?').bind(userId).first(),
    env.DB.prepare("SELECT COUNT(*) AS n FROM posts WHERE user_id = ? AND status = 'published'").bind(userId).first(),
    env.DB.prepare('SELECT count FROM ai_usage WHERE user_id = ? AND day = ?').bind(userId, dayStart.slice(0, 10)).first(),
  ]);
  return {
    postsToday: day ? day.n : 0,
    postsThisMonth: month ? month.n : 0,
    pages: pages ? pages.n : 0,
    postsSent: sent ? sent.n : 0,
    aiDraftsToday: ai ? ai.count : 0,
  };
}

/* ---------------------------------------------------------------- Facebook Graph */
function graphBase(env) { return 'https://graph.facebook.com/' + (env.GRAPH_VERSION || 'v23.0'); }
async function graph(env, path, { method = 'GET', token, body, form } = {}) {
  const url = new URL(graphBase(env) + path);
  let init = { method, headers: {} };
  if (token) url.searchParams.set('access_token', token);
  if (body && !form) {
    init.headers['content-type'] = 'application/json';
    init.body = JSON.stringify(body);
  } else if (body && form) {
    init.headers['content-type'] = 'application/x-www-form-urlencoded';
    init.body = new URLSearchParams(body).toString();
  }
  const res = await fetch(url.toString(), init);
  let data = {};
  try { data = await res.json(); } catch (e) { data = {}; }
  if (!res.ok || data.error) {
    const e = data.error || {};
    const err = new Error(e.message || ('Facebook request failed (' + res.status + ')'));
    err.fbCode = e.code || res.status;
    err.fbSubcode = e.error_subcode || 0;
    err.fbType = e.type || '';
    throw err;
  }
  return data;
}
function isTokenError(err) {
  return err && (err.fbCode === 190 || err.fbCode === 102 || err.fbSubcode === 463 || err.fbSubcode === 467);
}
function isRateLimit(err) {
  return err && (err.fbCode === 4 || err.fbCode === 17 || err.fbCode === 32 || err.fbCode === 613 || err.fbCode === 80001);
}
function fbErrorText(err) {
  if (isTokenError(err)) return 'Facebook access token expired or was revoked. Reconnect this Page in settings.';
  if (isRateLimit(err)) return 'Facebook rate limit reached. The post was kept and will be retried.';
  return 'Facebook rejected the post: ' + (err.message || 'unknown error') + (err.fbCode ? ' (code ' + err.fbCode + ')' : '');
}

/* ---------------------------------------------------------------- media URLs */
async function signedMediaUrl(env, request, key) {
  const exp = Math.floor(Date.now() / 1000) + 7 * 24 * 3600;
  const sig = await hmac(env.SESSION_SECRET || '', key + ':' + exp);
  // Cron Triggers have no request URL, so scheduled posts read WORKER_URL from the vars.
  const origin = request ? new URL(request.url).origin : (env.WORKER_URL || '').replace(/\/+$/, '');
  if (!origin) throw new Error('WORKER_URL is not set on the server, so Facebook cannot fetch scheduled media.');
  return origin + '/media/' + key + '?exp=' + exp + '&sig=' + encodeURIComponent(sig);
}
async function verifyMedia(env, key, exp, sig) {
  if (!exp || !sig || Number(exp) < Math.floor(Date.now() / 1000)) return false;
  const want = await hmac(env.SESSION_SECRET || '', key + ':' + exp);
  return want === sig;
}

/* ---------------------------------------------------------------- publishing */
async function publishPost(env, request, post, page) {
  const token = await decryptSecret(env, page.access_token_enc);
  const ver = page.fb_page_id;
  const text = post.text || '';
  if (post.type === 'text') {
    const r = await graph(env, '/' + ver + '/feed', { method: 'POST', token, form: { message: text } });
    return r.id;
  }
  if (post.type === 'link') {
    const r = await graph(env, '/' + ver + '/feed', { method: 'POST', token, form: { message: text, link: post.link } });
    return r.id;
  }
  const mediaUrl = await signedMediaUrl(env, request, post.media_key);
  if (post.type === 'photo') {
    const form = { url: mediaUrl };
    if (text) form.caption = text;
    const r = await graph(env, '/' + ver + '/photos', { method: 'POST', token, form });
    return r.post_id || r.id;
  }
  if (post.type === 'video') {
    const form = { file_url: mediaUrl, description: text };
    const r = await graph(env, '/' + ver + '/videos', { method: 'POST', token, form });
    return r.id;
  }
  throw new Error('Unknown post type');
}

async function runDuePosts(env) {
  const now = nowIso();
  const due = await env.DB.prepare(
    "SELECT p.* FROM posts p WHERE p.status = 'scheduled' AND p.scheduled_at IS NOT NULL AND p.scheduled_at <= ? ORDER BY p.scheduled_at ASC LIMIT 20"
  ).bind(now).all();
  for (const post of (due.results || [])) {
    const page = await env.DB.prepare('SELECT * FROM pages WHERE id = ? AND user_id = ?').bind(post.page_id, post.user_id).first();
    if (!page) {
      await env.DB.prepare("UPDATE posts SET status = 'failed', error = ?, updated_at = ? WHERE id = ?")
        .bind('The connected Page was removed. Pick another Page or delete this post.', now, post.id).run();
      continue;
    }
    if (page.needs_reconnect) {
      await env.DB.prepare("UPDATE posts SET status = 'failed', error = ?, updated_at = ? WHERE id = ?")
        .bind('Facebook access token expired. Reconnect this Page, then press Retry.', now, post.id).run();
      continue;
    }
    // Skip posts that belong to a media type with no file.
    if ((post.type === 'photo' || post.type === 'video') && !post.media_key) {
      await env.DB.prepare("UPDATE posts SET status = 'failed', error = ?, updated_at = ? WHERE id = ?")
        .bind('The media file is missing. Edit the post and upload the file again.', now, post.id).run();
      continue;
    }
    try {
      const fbId = await publishPost(env, null, post, page);
      await env.DB.prepare("UPDATE posts SET status = 'published', published_at = ?, fb_post_id = ?, error = NULL, attempts = attempts + 1, updated_at = ? WHERE id = ?")
        .bind(nowIso(), fbId, nowIso(), post.id).run();
    } catch (err) {
      if (isRateLimit(err)) {
        const retryAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();
        await env.DB.prepare("UPDATE posts SET scheduled_at = ?, error = ?, attempts = attempts + 1, updated_at = ? WHERE id = ?")
          .bind(retryAt, fbErrorText(err), nowIso(), post.id).run();
      } else {
        if (isTokenError(err)) {
          await env.DB.prepare('UPDATE pages SET needs_reconnect = 1 WHERE id = ?').bind(page.id).run();
        }
        await env.DB.prepare("UPDATE posts SET status = 'failed', error = ?, attempts = attempts + 1, updated_at = ? WHERE id = ?")
          .bind(fbErrorText(err), nowIso(), post.id).run();
      }
    }
  }
}

/* ---------------------------------------------------------------- Gemini AI writer */
async function geminiWrite(env, { topic, tone, language }) {
  if (!env.GEMINI_API_KEY) throw new Error('AI writer is not configured on the server (GEMINI_API_KEY missing).');
  const model = env.GEMINI_MODEL || 'gemini-2.5-flash';
  const prompt =
    'Write one Facebook Page post.\n' +
    'Topic: ' + topic + '\n' +
    'Tone: ' + tone + '\n' +
    'Language: ' + language + ' (write only in this language)\n' +
    'Rules: one clear idea, 40 to 90 words, short sentences, no markdown, no emojis, no links, at most 3 hashtags at the end, ' +
    'do not claim facts you cannot support, and end with a simple question or call to action. Return only the post text.';
  const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + encodeURIComponent(model) + ':generateContent?key=' + encodeURIComponent(env.GEMINI_API_KEY), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.85, maxOutputTokens: 600 },
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.candidates) {
    const msg = (data && data.error && data.error.message) || ('Gemini request failed (' + res.status + ')');
    const e = new Error(msg); e.ai = true; throw e;
  }
  const parts = (((data.candidates[0] || {}).content || {}).parts) || [];
  const text = parts.map(p => p.text || '').join('').trim();
  if (!text) { const e = new Error('The AI writer returned an empty draft. Try again.'); e.ai = true; throw e; }
  return text.slice(0, LIMITS.textChars);
}

async function reserveAiDraft(env, userId) {
  const day = new Date().toISOString().slice(0, 10);
  const row = await env.DB.prepare('SELECT count FROM ai_usage WHERE user_id = ? AND day = ?').bind(userId, day).first();
  if (row && row.count >= LIMITS.aiDraftsPerDay) return false;
  await env.DB.prepare('INSERT INTO ai_usage (user_id, day, count) VALUES (?, ?, 1) ON CONFLICT(user_id, day) DO UPDATE SET count = count + 1').bind(userId, day).run();
  return true;
}

function localDateFor(offsetMin, date = new Date()) {
  // offsetMin is the user's UTC offset in minutes (for example +120 for UTC+2).
  const shifted = new Date(date.getTime() + offsetMin * 60000);
  return shifted.toISOString().slice(0, 10);
}
function nextSlotUtcMs(setting, date = new Date()) {
  // Returns the UTC time of today's slot in the user's timezone.
  const utcMidnight = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  return utcMidnight + ((setting.slot_hour * 60 + setting.slot_minute) - setting.timezone_offset_min) * 60000;
}

async function runDailyAi(env) {
  const rows = await env.DB.prepare(
    "SELECT a.*, p.fb_page_id, p.needs_reconnect FROM ai_settings a JOIN pages p ON p.id = a.page_id WHERE a.enabled = 1"
  ).all();
  const now = new Date();
  for (const setting of (rows.results || [])) {
    if (setting.needs_reconnect) continue;
    const localDate = localDateFor(setting.timezone_offset_min, now);
    if (setting.last_run_date === localDate) continue;
    // Run once the slot time has passed. Catch up if the cron was missed earlier today.
    const slotMs = nextSlotUtcMs(setting, now);
    if (now.getTime() < slotMs) continue;
    // One draft per page per local day.
    const todayStartUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - 36 * 3600 * 1000).toISOString();
    const existing = await env.DB.prepare(
      "SELECT COUNT(*) AS n FROM posts WHERE page_id = ? AND source = 'ai' AND created_at >= ?"
    ).bind(setting.page_id, todayStartUtc).first();
    if (existing && existing.n > 0) {
      await env.DB.prepare('UPDATE ai_settings SET last_run_date = ? WHERE page_id = ?').bind(localDate, setting.page_id).run();
      continue;
    }
    const u = await usage(env, setting.user_id);
    if (u.postsToday >= LIMITS.postsPerDay || u.postsThisMonth >= LIMITS.postsPerMonth) continue;
    if (!(await reserveAiDraft(env, setting.user_id))) continue;
    try {
      const text = await geminiWrite(env, { topic: setting.topic, tone: setting.tone, language: setting.language });
      const id = crypto.randomUUID();
      const ts = nowIso();
      const autoPublish = setting.auto_publish === 1;
      const scheduledAt = autoPublish ? new Date(Math.max(Date.now(), slotMs)).toISOString() : null;
      await env.DB.prepare(
        'INSERT INTO posts (id, user_id, page_id, type, text, status, scheduled_at, source, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
      ).bind(id, setting.user_id, setting.page_id, 'text', text, autoPublish ? 'scheduled' : 'draft', scheduledAt, 'ai', ts, ts).run();
      await env.DB.prepare('UPDATE ai_settings SET last_run_date = ? WHERE page_id = ?').bind(localDate, setting.page_id).run();
    } catch (e) {
      // Do not loop every minute on a bad key or a Gemini outage: try again in one hour.
      await env.DB.prepare('UPDATE ai_settings SET last_run_date = ? WHERE page_id = ?').bind(localDate, setting.page_id).run();
    }
  }
}

/* ---------------------------------------------------------------- handlers */
async function handleRegister(request, env) {
  const body = await request.json().catch(() => ({}));
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');
  if (!validEmail(email)) return fail('Enter a valid email address.', 400, 'EMAIL');
  if (password.length < 8) return fail('Use a password with at least 8 characters.', 400, 'PASSWORD');
  const exists = await env.DB.prepare('SELECT id FROM users WHERE email = ?').bind(email).first();
  if (exists) return fail('An account with this email already exists. Sign in instead.', 409, 'EXISTS');
  const salt = b64(crypto.getRandomValues(new Uint8Array(16)));
  const hash = await hashPassword(password, salt);
  const id = crypto.randomUUID();
  await env.DB.prepare('INSERT INTO users (id, email, password_hash, password_salt, created_at) VALUES (?, ?, ?, ?, ?)')
    .bind(id, email, hash, salt, nowIso()).run();
  const session = await createSession(env, id);
  return json({ token: session.token, expires_at: session.expires_at, user: { email } });
}

async function handleLogin(request, env) {
  const body = await request.json().catch(() => ({}));
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');
  const user = await env.DB.prepare('SELECT * FROM users WHERE email = ?').bind(email).first();
  if (!user) return fail('Wrong email or password.', 401, 'LOGIN');
  const hash = await hashPassword(password, user.password_salt);
  if (hash !== user.password_hash) return fail('Wrong email or password.', 401, 'LOGIN');
  const session = await createSession(env, user.id);
  return json({ token: session.token, expires_at: session.expires_at, user: { email: user.email } });
}

async function pageListForUser(env, userId) {
  const rows = await env.DB.prepare('SELECT id, fb_page_id, name, category, token_expires_at, needs_reconnect, connected_at FROM pages WHERE user_id = ? ORDER BY connected_at ASC').bind(userId).all();
  return (rows.results || []).map(p => ({
    id: p.id, fb_page_id: p.fb_page_id, name: p.name, category: p.category,
    token_expires_at: p.token_expires_at,
    needs_reconnect: p.needs_reconnect === 1,
    expiring_soon: p.token_expires_at ? (new Date(p.token_expires_at).getTime() - Date.now()) < 7 * DAY : false,
    connected_at: p.connected_at,
  }));
}

async function handleMe(request, env, session) {
  const u = await usage(env, session.user.id);
  return json({
    user: { email: session.user.email, facebook_connected: !!session.user.fb_user_token_enc, facebook_token_expires_at: session.user.fb_token_expires_at },
    pages: await pageListForUser(env, session.user.id),
    stats: { posts_sent: u.postsSent },
    limits: {
      pages: LIMITS.pages,
      posts_per_day: LIMITS.postsPerDay,
      posts_per_month: LIMITS.postsPerMonth,
      ai_drafts_per_day: LIMITS.aiDraftsPerDay,
      photo_mb: LIMITS.photoBytes / (1024 * 1024),
      video_mb: LIMITS.videoBytes / (1024 * 1024),
      schedule_days: MAX_SCHEDULE_DAYS,
      text_chars: LIMITS.textChars,
    },
    usage: { posts_today: u.postsToday, posts_this_month: u.postsThisMonth, ai_drafts_today: u.aiDraftsToday },
  });
}

async function handleFacebookStart(request, env, session) {
  const state = randomToken(24);
  const expires = new Date(Date.now() + 10 * 60 * 1000).toISOString();
  await env.DB.prepare('INSERT INTO oauth_states (state, user_id, expires_at) VALUES (?, ?, ?)').bind(state, session.user.id, expires).run();
  const redirectUri = env.FACEBOOK_REDIRECT_URI || (new URL(request.url).origin + '/api/facebook/callback');
  const url = new URL('https://www.facebook.com/' + (env.GRAPH_VERSION || 'v23.0') + '/dialog/oauth');
  url.searchParams.set('client_id', env.FACEBOOK_APP_ID || '');
  url.searchParams.set('redirect_uri', redirectUri);
  url.searchParams.set('state', state);
  url.searchParams.set('response_type', 'code');
  // Facebook Login for Business uses a saved configuration (config_id).
  // Classic Facebook Login uses the scope list instead.
  const configId = (env.FACEBOOK_CONFIG_ID || '').trim();
  if (configId) {
    url.searchParams.set('config_id', configId);
  } else {
    url.searchParams.set('scope', 'pages_show_list,pages_read_engagement,pages_manage_posts,business_management');
  }
  return json({ url: url.toString() });
}

async function handleFacebookCallback(request, env) {
  const url = new URL(request.url);
  const frontend = (env.FRONTEND_ORIGIN || '').split(',')[0].trim() || '/';
  const redirect = (status) => Response.redirect(frontend + '/tools/facebook-auto-post.html?fb=' + encodeURIComponent(status), 302);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const denied = url.searchParams.get('error');
  if (denied) return redirect('denied');
  if (!code || !state) return redirect('error');
  const st = await env.DB.prepare('SELECT * FROM oauth_states WHERE state = ?').bind(state).first();
  if (!st) return redirect('state');
  await env.DB.prepare('DELETE FROM oauth_states WHERE state = ?').bind(state).run();
  if (new Date(st.expires_at).getTime() < Date.now()) return redirect('state');
  const redirectUri = env.FACEBOOK_REDIRECT_URI || (url.origin + '/api/facebook/callback');
  try {
    const tokenUrl = new URL(graphBase(env) + '/oauth/access_token');
    tokenUrl.searchParams.set('client_id', env.FACEBOOK_APP_ID || '');
    tokenUrl.searchParams.set('client_secret', env.FACEBOOK_APP_SECRET || '');
    tokenUrl.searchParams.set('redirect_uri', redirectUri);
    tokenUrl.searchParams.set('code', code);
    const shortJson = await (await fetch(tokenUrl.toString())).json();
    if (!shortJson.access_token) return redirect('error');
    const longUrl = new URL(graphBase(env) + '/oauth/access_token');
    longUrl.searchParams.set('grant_type', 'fb_exchange_token');
    longUrl.searchParams.set('client_id', env.FACEBOOK_APP_ID || '');
    longUrl.searchParams.set('client_secret', env.FACEBOOK_APP_SECRET || '');
    longUrl.searchParams.set('fb_exchange_token', shortJson.access_token);
    const longJson = await (await fetch(longUrl.toString())).json();
    const userToken = longJson.access_token || shortJson.access_token;
    const me = await graph(env, '/me?fields=id,name', { token: userToken }).catch(() => null);
    const encToken = await encryptSecret(env, userToken);
    const expiresAt = new Date(Date.now() + 50 * DAY).toISOString();
    await env.DB.prepare('UPDATE users SET fb_user_id = ?, fb_user_token_enc = ?, fb_token_expires_at = ? WHERE id = ?')
      .bind(me ? me.id : null, encToken, expiresAt, st.user_id).run();
    return redirect('connected');
  } catch (e) {
    return redirect('error');
  }
}

async function facebookAccounts(env, session) {
  if (!session.user.fb_user_token_enc) { const e = new Error('Connect Facebook first.'); e.status = 400; e.code = 'FB_NOT_CONNECTED'; throw e; }
  let userToken;
  try { userToken = await decryptSecret(env, session.user.fb_user_token_enc); } catch (e) { const er = new Error('Stored Facebook token cannot be read. Connect Facebook again.'); er.status = 400; er.code = 'FB_RECONNECT'; throw er; }
  try {
    const data = await graph(env, '/me/accounts?fields=id,name,category,access_token&limit=100', { token: userToken });
    return data.data || [];
  } catch (err) {
    const e = new Error(isTokenError(err) ? 'Facebook login expired. Connect Facebook again.' : ('Facebook error: ' + err.message));
    e.status = 400; e.code = isTokenError(err) ? 'FB_RECONNECT' : 'FB_ERROR';
    throw e;
  }
}

async function handleFacebookPages(request, env, session) {
  const accounts = await facebookAccounts(env, session);
  const connected = await env.DB.prepare('SELECT fb_page_id FROM pages WHERE user_id = ?').bind(session.user.id).all();
  const set = new Set((connected.results || []).map(r => r.fb_page_id));
  return json({
    pages: accounts.filter(a => a.access_token).map(a => ({ fb_page_id: a.id, name: a.name, category: a.category || '', connected: set.has(a.id) })),
    limit: LIMITS.pages,
  });
}

async function handleConnectPage(request, env, session) {
  const body = await request.json().catch(() => ({}));
  const fbPageId = String(body.fb_page_id || '');
  if (!fbPageId) return fail('Pick a Page first.', 400, 'PAGE');
  const u = await usage(env, session.user.id);
  const existing = await env.DB.prepare('SELECT id FROM pages WHERE user_id = ? AND fb_page_id = ?').bind(session.user.id, fbPageId).first();
  if (!existing && u.pages >= LIMITS.pages) return fail('You can connect up to ' + LIMITS.pages + ' Pages. Disconnect one first.', 400, 'LIMIT_PAGES');
  const accounts = await facebookAccounts(env, session);
  const acc = accounts.find(a => a.id === fbPageId);
  if (!acc || !acc.access_token) return fail('This Page was not found in your Facebook account, or you do not manage it.', 400, 'PAGE');
  const enc = await encryptSecret(env, acc.access_token);
  const expiresAt = new Date(Date.now() + 50 * DAY).toISOString();
  if (existing) {
    await env.DB.prepare('UPDATE pages SET name = ?, category = ?, access_token_enc = ?, token_expires_at = ?, needs_reconnect = 0 WHERE id = ?')
      .bind(acc.name, acc.category || '', enc, expiresAt, existing.id).run();
  } else {
    const id = crypto.randomUUID();
    await env.DB.prepare('INSERT INTO pages (id, user_id, fb_page_id, name, category, access_token_enc, token_expires_at, needs_reconnect, connected_at) VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)')
      .bind(id, session.user.id, fbPageId, acc.name, acc.category || '', enc, expiresAt, nowIso()).run();
  }
  return json({ pages: await pageListForUser(env, session.user.id) });
}

async function handleRefreshPage(env, session, pageId) {
  const page = await env.DB.prepare('SELECT * FROM pages WHERE id = ? AND user_id = ?').bind(pageId, session.user.id).first();
  if (!page) return fail('Page not found.', 404, 'NOT_FOUND');
  const accounts = await facebookAccounts(env, session);
  const acc = accounts.find(a => a.id === page.fb_page_id);
  if (!acc || !acc.access_token) return fail('This Page is no longer in your Facebook account.', 400, 'PAGE');
  const enc = await encryptSecret(env, acc.access_token);
  await env.DB.prepare('UPDATE pages SET name = ?, category = ?, access_token_enc = ?, token_expires_at = ?, needs_reconnect = 0 WHERE id = ?')
    .bind(acc.name, acc.category || '', enc, new Date(Date.now() + 50 * DAY).toISOString(), page.id).run();
  return json({ pages: await pageListForUser(env, session.user.id) });
}

async function deletePageData(env, page) {
  const media = await env.DB.prepare('SELECT media_key FROM posts WHERE page_id = ? AND media_key IS NOT NULL').bind(page.id).all();
  for (const m of (media.results || [])) { try { await env.MEDIA.delete(m.media_key); } catch (e) {} }
  await env.DB.prepare('DELETE FROM posts WHERE page_id = ?').bind(page.id).run();
  await env.DB.prepare('DELETE FROM ai_settings WHERE page_id = ?').bind(page.id).run();
  await env.DB.prepare('DELETE FROM pages WHERE id = ?').bind(page.id).run();
}

async function handleDisconnectPage(env, session, pageId) {
  const page = await env.DB.prepare('SELECT * FROM pages WHERE id = ? AND user_id = ?').bind(pageId, session.user.id).first();
  if (!page) return fail('Page not found.', 404, 'NOT_FOUND');
  await deletePageData(env, page);
  return json({ ok: true, pages: await pageListForUser(env, session.user.id) });
}

async function handleAccountDelete(request, env, session) {
  const body = await request.json().catch(() => ({}));
  if (body.confirm !== 'DELETE') return fail('Type DELETE to confirm.', 400, 'CONFIRM');
  const pages = await env.DB.prepare('SELECT * FROM pages WHERE user_id = ?').bind(session.user.id).all();
  for (const p of (pages.results || [])) await deletePageData(env, p);
  // Remove any remaining media objects under the user's folder.
  try {
    const listed = await env.MEDIA.list({ prefix: session.user.id + '/' });
    for (const obj of (listed.objects || [])) await env.MEDIA.delete(obj.key);
  } catch (e) {}
  // Best-effort: ask Facebook to drop our app's permissions for this user.
  if (session.user.fb_user_token_enc) {
    try {
      const t = await decryptSecret(env, session.user.fb_user_token_enc);
      await fetch(graphBase(env) + '/me/permissions?access_token=' + encodeURIComponent(t), { method: 'DELETE' });
    } catch (e) {}
  }
  await env.DB.prepare('DELETE FROM posts WHERE user_id = ?').bind(session.user.id).run();
  await env.DB.prepare('DELETE FROM ai_settings WHERE user_id = ?').bind(session.user.id).run();
  await env.DB.prepare('DELETE FROM ai_usage WHERE user_id = ?').bind(session.user.id).run();
  await env.DB.prepare('DELETE FROM oauth_states WHERE user_id = ?').bind(session.user.id).run();
  await env.DB.prepare('DELETE FROM sessions WHERE user_id = ?').bind(session.user.id).run();
  await env.DB.prepare('DELETE FROM users WHERE id = ?').bind(session.user.id).run();
  return json({ ok: true });
}

/* ---------------------------------------------------------------- posts */
function validatePostInput(body, { partial = false, existing = null } = {}) {
  const cur = existing || {};
  const type = body.type != null ? String(body.type) : cur.type;
  if (!['text', 'photo', 'video', 'link'].includes(type)) return { error: 'Post type must be text, photo, video or link.' };
  let text = body.text != null ? String(body.text) : (cur.text || '');
  text = text.trim();
  if (text.length > LIMITS.textChars) return { error: 'The post is too long (' + LIMITS.textChars + ' characters maximum).' };
  if ((type === 'text' || type === 'link') && !text) return { error: 'Write the post text first.' };
  let link = body.link != null ? String(body.link || '').trim() : (cur.link || '');
  if (type === 'link') {
    if (!/^https?:\/\/[^\s]+$/i.test(link)) return { error: 'Enter a link that starts with http:// or https://.' };
  } else {
    link = null;
  }
  let mediaKey = body.media_key != null ? String(body.media_key || '') : (cur.media_key || '');
  let mediaType = body.media_type != null ? String(body.media_type || '') : (cur.media_type || '');
  if (type === 'photo' || type === 'video') {
    if (mediaKey) {
      if (mediaType !== type) return { error: 'The uploaded file does not match the post type.' };
    } else if (!partial) {
      return { error: type === 'photo' ? 'Upload a photo first.' : 'Upload a video first.' };
    }
  } else { mediaKey = null; mediaType = null; }
  return { type, text, link, mediaKey: mediaKey || null, mediaType: mediaType || null };
}

async function handleCreatePost(request, env, session) {
  const body = await request.json().catch(() => ({}));
  const pageId = String(body.page_id || '');
  const page = await env.DB.prepare('SELECT * FROM pages WHERE id = ? AND user_id = ?').bind(pageId, session.user.id).first();
  if (!page) return fail('Choose a connected Page first.', 400, 'PAGE');
  if (page.needs_reconnect) return fail('This Page needs to be reconnected before posting.', 400, 'RECONNECT');
  const v = validatePostInput(body);
  if (v.error) return fail(v.error, 400, 'VALID');
  const u = await usage(env, session.user.id);
  if (u.postsToday >= LIMITS.postsPerDay) return fail('Daily limit reached (' + LIMITS.postsPerDay + ' posts per day). Try again tomorrow.', 429, 'LIMIT_DAY');
  if (u.postsThisMonth >= LIMITS.postsPerMonth) return fail('Monthly limit reached (' + LIMITS.postsPerMonth + ' posts per month).', 429, 'LIMIT_MONTH');
  const mode = body.mode === 'now' ? 'now' : body.mode === 'draft' ? 'draft' : 'schedule';
  let scheduledAt = null;
  if (mode === 'schedule') {
    const t = Date.parse(body.scheduled_at || '');
    if (!isFinite(t)) return fail('Choose the date and time for the post.', 400, 'WHEN');
    if (t < Date.now() - 60 * 1000) return fail('The scheduled time is in the past. Pick a time in the future.', 400, 'WHEN');
    if (t > Date.now() + MAX_SCHEDULE_DAYS * DAY) return fail('You can schedule up to ' + MAX_SCHEDULE_DAYS + ' days (about 6 months) ahead.', 400, 'WHEN');
    scheduledAt = new Date(t).toISOString();
  }
  const id = crypto.randomUUID();
  const ts = nowIso();
  await env.DB.prepare(
    'INSERT INTO posts (id, user_id, page_id, type, text, link, media_key, media_type, status, scheduled_at, source, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  ).bind(id, session.user.id, page.id, v.type, v.text, v.link, v.mediaKey, v.mediaType, mode === 'now' ? 'publishing' : mode === 'draft' ? 'draft' : 'scheduled', scheduledAt, 'manual', ts, ts).run();
  if (mode === 'now') {
    const post = await env.DB.prepare('SELECT * FROM posts WHERE id = ?').bind(id).first();
    try {
      const fbId = await publishPost(env, request, post, page);
      await env.DB.prepare("UPDATE posts SET status = 'published', published_at = ?, fb_post_id = ?, error = NULL, attempts = attempts + 1, updated_at = ? WHERE id = ?")
        .bind(nowIso(), fbId, nowIso(), id).run();
    } catch (err) {
      if (isTokenError(err)) await env.DB.prepare('UPDATE pages SET needs_reconnect = 1 WHERE id = ?').bind(page.id).run();
      await env.DB.prepare("UPDATE posts SET status = 'failed', error = ?, attempts = attempts + 1, updated_at = ? WHERE id = ?")
        .bind(fbErrorText(err), nowIso(), id).run();
    }
  }
  const saved = await env.DB.prepare('SELECT * FROM posts WHERE id = ?').bind(id).first();
  return json({ post: publicPost(saved, page) }, 201);
}

function publicPost(p, page) {
  return {
    id: p.id, page_id: p.page_id, page_name: page ? page.name : null,
    type: p.type, text: p.text, link: p.link, has_media: !!p.media_key, media_type: p.media_type,
    status: p.status, scheduled_at: p.scheduled_at, published_at: p.published_at, fb_post_id: p.fb_post_id,
    error: p.error, attempts: p.attempts, source: p.source, created_at: p.created_at, updated_at: p.updated_at,
  };
}

async function handleListPosts(request, env, session) {
  const url = new URL(request.url);
  const pageId = url.searchParams.get('page_id');
  const status = url.searchParams.get('status');
  let sql = 'SELECT p.*, pg.name AS page_name FROM posts p LEFT JOIN pages pg ON pg.id = p.page_id WHERE p.user_id = ?';
  const args = [session.user.id];
  if (pageId) { sql += ' AND p.page_id = ?'; args.push(pageId); }
  if (status === 'queue') sql += " AND p.status IN ('draft','scheduled','publishing')";
  else if (status === 'history') sql += " AND p.status IN ('published','failed')";
  else if (status) { sql += ' AND p.status = ?'; args.push(status); }
  sql += ' ORDER BY COALESCE(p.scheduled_at, p.created_at) DESC LIMIT 200';
  const rows = await env.DB.prepare(sql).bind(...args).all();
  const list = (rows.results || []).map(p => publicPost(p, { name: p.page_name }));
  return json({ posts: list });
}

async function handleUpdatePost(request, env, session, postId) {
  const post = await env.DB.prepare('SELECT * FROM posts WHERE id = ? AND user_id = ?').bind(postId, session.user.id).first();
  if (!post) return fail('Post not found.', 404, 'NOT_FOUND');
  if (post.status !== 'draft' && post.status !== 'scheduled' && post.status !== 'failed') return fail('Only drafts, scheduled posts and failed posts can be edited.', 400, 'STATUS');
  const body = await request.json().catch(() => ({}));
  const v = validatePostInput(body, { partial: true, existing: post });
  if (v.error) return fail(v.error, 400, 'VALID');
  let status = post.status;
  let scheduledAt = post.scheduled_at;
  if (body.scheduled_at) {
    const t = Date.parse(body.scheduled_at);
    if (!isFinite(t)) return fail('Choose a valid date and time.', 400, 'WHEN');
    if (t < Date.now() - 60 * 1000) return fail('The scheduled time is in the past.', 400, 'WHEN');
    if (t > Date.now() + MAX_SCHEDULE_DAYS * DAY) return fail('You can schedule up to ' + MAX_SCHEDULE_DAYS + ' days ahead.', 400, 'WHEN');
    scheduledAt = new Date(t).toISOString();
    status = 'scheduled';
  }
  if (body.status === 'draft') { status = 'draft'; scheduledAt = null; }
  if (body.status === 'scheduled') {
    if (!scheduledAt) return fail('Set a date and time to schedule this post.', 400, 'WHEN');
    status = 'scheduled';
  }
  await env.DB.prepare(
    'UPDATE posts SET type = ?, text = ?, link = ?, media_key = ?, media_type = ?, status = ?, scheduled_at = ?, error = NULL, updated_at = ? WHERE id = ?'
  ).bind(v.type, v.text, v.link, v.mediaKey, v.mediaType, status, scheduledAt, nowIso(), post.id).run();
  const saved = await env.DB.prepare('SELECT * FROM posts WHERE id = ?').bind(post.id).first();
  return json({ post: publicPost(saved, null) });
}

async function handleDeletePost(env, session, postId) {
  const post = await env.DB.prepare('SELECT * FROM posts WHERE id = ? AND user_id = ?').bind(postId, session.user.id).first();
  if (!post) return fail('Post not found.', 404, 'NOT_FOUND');
  if (post.media_key) { try { await env.MEDIA.delete(post.media_key); } catch (e) {} }
  await env.DB.prepare('DELETE FROM posts WHERE id = ?').bind(post.id).run();
  return json({ ok: true });
}

async function handleRetryPost(env, session, postId) {
  const post = await env.DB.prepare('SELECT * FROM posts WHERE id = ? AND user_id = ?').bind(postId, session.user.id).first();
  if (!post) return fail('Post not found.', 404, 'NOT_FOUND');
  if (post.status !== 'failed') return fail('Only failed posts can be retried.', 400, 'STATUS');
  const page = await env.DB.prepare('SELECT * FROM pages WHERE id = ?').bind(post.page_id).first();
  if (!page) return fail('The connected Page was removed. Edit the post and pick another Page.', 400, 'PAGE');
  if (page.needs_reconnect) return fail('Reconnect this Page first, then press Retry.', 400, 'RECONNECT');
  await env.DB.prepare("UPDATE posts SET status = 'scheduled', scheduled_at = ?, error = NULL, updated_at = ? WHERE id = ?")
    .bind(nowIso(), nowIso(), post.id).run();
  return json({ ok: true, message: 'The post will be sent within one minute.' });
}

/* ---------------------------------------------------------------- media upload */
async function handleMediaUpload(request, env, session) {
  const url = new URL(request.url);
  const kind = url.searchParams.get('kind') === 'video' ? 'video' : 'photo';
  const pageId = url.searchParams.get('page_id') || '';
  const page = await env.DB.prepare('SELECT id FROM pages WHERE id = ? AND user_id = ?').bind(pageId, session.user.id).first();
  if (!page) return fail('Choose a connected Page first.', 400, 'PAGE');
  const len = Number(request.headers.get('content-length') || 0);
  const max = kind === 'video' ? LIMITS.videoBytes : LIMITS.photoBytes;
  if (len > max) return fail((kind === 'video' ? 'Video' : 'Photo') + ' is too large. Maximum is ' + (max / (1024 * 1024)) + ' MB.', 413, 'TOO_LARGE');
  const ct = request.headers.get('content-type') || '';
  const allowed = kind === 'video'
    ? ['video/mp4', 'video/quicktime', 'video/webm']
    : ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
  if (!allowed.includes(ct)) return fail('Unsupported file type. Use ' + (kind === 'video' ? 'MP4, MOV or WebM video.' : 'JPG, PNG, WebP or GIF image.'), 415, 'TYPE');
  const bytes = await request.arrayBuffer();
  if (bytes.byteLength > max) return fail('File is too large. Maximum is ' + (max / (1024 * 1024)) + ' MB.', 413, 'TOO_LARGE');
  if (bytes.byteLength < 10) return fail('The file is empty.', 400, 'EMPTY');
  const ext = ct.split('/')[1].replace('jpeg', 'jpg').replace('quicktime', 'mov');
  const key = session.user.id + '/' + crypto.randomUUID() + '.' + ext;
  await env.MEDIA.put(key, bytes, { httpMetadata: { contentType: ct } });
  const signed = await signedMediaUrl(env, request, key);
  return json({ key, media_type: kind, url: signed, size: bytes.byteLength });
}

async function handleMediaGet(request, env, key) {
  const url = new URL(request.url);
  if (!(await verifyMedia(env, key, url.searchParams.get('exp'), url.searchParams.get('sig')))) return new Response('Forbidden', { status: 403 });
  const obj = await env.MEDIA.get(key);
  if (!obj) return new Response('Not found', { status: 404 });
  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  headers.set('Cache-Control', 'private, max-age=3600');
  headers.set('Access-Control-Allow-Origin', '*');
  return new Response(obj.body, { headers });
}

/* ---------------------------------------------------------------- AI settings */
async function aiSettingsFor(env, session, pageId) {
  const row = await env.DB.prepare('SELECT * FROM ai_settings WHERE page_id = ? AND user_id = ?').bind(pageId, session.user.id).first();
  if (row) {
    return {
      page_id: row.page_id, topic: row.topic, tone: row.tone, language: row.language,
      slot_hour: row.slot_hour, slot_minute: row.slot_minute, timezone_offset_min: row.timezone_offset_min,
      auto_publish: row.auto_publish === 1, enabled: row.enabled === 1, last_run_date: row.last_run_date,
    };
  }
  return { page_id: pageId, topic: '', tone: 'friendly', language: 'English', slot_hour: 9, slot_minute: 0, timezone_offset_min: 0, auto_publish: false, enabled: false, last_run_date: null };
}

async function handleAiRoute(request, env, session, path) {
  const url = new URL(request.url);
  const pageId = url.searchParams.get('page_id') || (await request.clone().json().catch(() => ({}))).page_id;
  if (!pageId) return fail('Choose a connected Page first.', 400, 'PAGE');
  const page = await env.DB.prepare('SELECT * FROM pages WHERE id = ? AND user_id = ?').bind(pageId, session.user.id).first();
  if (!page) return fail('Page not found.', 404, 'NOT_FOUND');
  if (request.method === 'GET' && path === '/api/ai') return json({ settings: await aiSettingsFor(env, session, pageId) });
  const body = await request.json().catch(() => ({}));
  if (request.method === 'PUT' && path === '/api/ai') {
    const cur = await aiSettingsFor(env, session, pageId);
    const topic = body.topic != null ? String(body.topic).trim() : cur.topic;
    if (topic.length > LIMITS.topicChars) return fail('Keep the topic under ' + LIMITS.topicChars + ' characters.', 400, 'TOPIC');
    const tone = ['friendly', 'professional', 'funny', 'inspiring', 'simple', 'bold'].includes(body.tone) ? body.tone : cur.tone;
    const language = body.language != null ? String(body.language).trim().slice(0, 40) || 'English' : cur.language;
    const slotHour = body.slot_hour != null ? clampInt(body.slot_hour, 0, 23, cur.slot_hour) : cur.slot_hour;
    const slotMinute = body.slot_minute != null ? clampInt(body.slot_minute, 0, 59, cur.slot_minute) : cur.slot_minute;
    const tzOff = body.timezone_offset_min != null ? clampInt(body.timezone_offset_min, -720, 840, cur.timezone_offset_min) : cur.timezone_offset_min;
    const autoPublish = body.auto_publish != null ? (body.auto_publish ? 1 : 0) : (cur.auto_publish ? 1 : 0);
    const enabled = body.enabled != null ? (body.enabled ? 1 : 0) : (cur.enabled ? 1 : 0);
    if (enabled && !topic) return fail('Write the topic the AI should post about.', 400, 'TOPIC');
    await env.DB.prepare(
      'INSERT INTO ai_settings (page_id, user_id, topic, tone, language, slot_hour, slot_minute, timezone_offset_min, auto_publish, enabled, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ' +
      'ON CONFLICT(page_id) DO UPDATE SET topic = excluded.topic, tone = excluded.tone, language = excluded.language, slot_hour = excluded.slot_hour, slot_minute = excluded.slot_minute, timezone_offset_min = excluded.timezone_offset_min, auto_publish = excluded.auto_publish, enabled = excluded.enabled, updated_at = excluded.updated_at'
    ).bind(pageId, session.user.id, topic, tone, language, slotHour, slotMinute, tzOff, autoPublish, enabled, nowIso()).run();
    return json({ settings: await aiSettingsFor(env, session, pageId) });
  }
  if (request.method === 'POST' && path === '/api/ai/draft') {
    const cur = await aiSettingsFor(env, session, pageId);
    const topic = body.topic != null ? String(body.topic).trim() : cur.topic;
    if (!topic) return fail('Write the topic first.', 400, 'TOPIC');
    if (topic.length > LIMITS.topicChars) return fail('Keep the topic under ' + LIMITS.topicChars + ' characters.', 400, 'TOPIC');
    const u = await usage(env, session.user.id);
    if (u.postsToday >= LIMITS.postsPerDay) return fail('Daily limit reached (' + LIMITS.postsPerDay + ' posts per day).', 429, 'LIMIT_DAY');
    if (u.aiDraftsToday >= LIMITS.aiDraftsPerDay) return fail('AI limit reached (' + LIMITS.aiDraftsPerDay + ' drafts per day). Try again tomorrow.', 429, 'LIMIT_AI');
    if (!(await reserveAiDraft(env, session.user.id))) return fail('AI limit reached (' + LIMITS.aiDraftsPerDay + ' drafts per day).', 429, 'LIMIT_AI');
    try {
      const text = await geminiWrite(env, { topic, tone: body.tone || cur.tone, language: body.language || cur.language });
      const id = crypto.randomUUID();
      const ts = nowIso();
      await env.DB.prepare('INSERT INTO posts (id, user_id, page_id, type, text, status, source, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
        .bind(id, session.user.id, pageId, 'text', text, 'draft', 'ai', ts, ts).run();
      const saved = await env.DB.prepare('SELECT * FROM posts WHERE id = ?').bind(id).first();
      return json({ post: publicPost(saved, page) }, 201);
    } catch (e) {
      if (e.ai) return fail(e.message, 502, 'AI');
      return fail('AI writer error: ' + e.message, 500, 'AI');
    }
  }
  return fail('Not found.', 404, 'NOT_FOUND');
}
function clampInt(v, lo, hi, dflt) { const n = parseInt(v, 10); if (!isFinite(n)) return dflt; return Math.min(hi, Math.max(lo, n)); }

/* ---------------------------------------------------------------- router */
async function route(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '') || '/';
  const method = request.method;

  // Public media proxy (signed link, read by Facebook servers).
  if (method === 'GET' && path.startsWith('/media/')) {
    return handleMediaGet(request, env, path.slice('/media/'.length));
  }
  if (path === '/api/health' && method === 'GET') return json({ ok: true, service: 'apexdaily-facebook-auto-post', time: nowIso() });

  if (path === '/api/auth/register' && method === 'POST') return handleRegister(request, env);
  if (path === '/api/auth/login' && method === 'POST') return handleLogin(request, env);
  if (path === '/api/facebook/callback' && method === 'GET') return handleFacebookCallback(request, env);

  // Everything below needs a signed-in user.
  const session = await getSession(request, env);
  if (!session) return fail('Sign in first.', 401, 'AUTH');

  if (path === '/api/auth/logout' && method === 'POST') {
    await env.DB.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(session.tokenHash).run();
    return json({ ok: true });
  }
  if (path === '/api/me' && method === 'GET') return handleMe(request, env, session);
  if (path === '/api/account/delete' && method === 'POST') return handleAccountDelete(request, env, session);
  if (path === '/api/facebook/start' && method === 'POST') return handleFacebookStart(request, env, session);
  if (path === '/api/facebook/pages' && method === 'GET') return handleFacebookPages(request, env, session);
  if (path === '/api/pages' && method === 'POST') return handleConnectPage(request, env, session);

  let m;
  if ((m = path.match(/^\/api\/pages\/([^/]+)$/)) && method === 'DELETE') return handleDisconnectPage(env, session, m[1]);
  if ((m = path.match(/^\/api\/pages\/([^/]+)\/refresh$/)) && method === 'POST') return handleRefreshPage(env, session, m[1]);

  if (path === '/api/posts' && method === 'POST') return handleCreatePost(request, env, session);
  if (path === '/api/posts' && method === 'GET') return handleListPosts(request, env, session);
  if ((m = path.match(/^\/api\/posts\/([^/]+)$/)) && method === 'PATCH') return handleUpdatePost(request, env, session, m[1]);
  if ((m = path.match(/^\/api\/posts\/([^/]+)$/)) && method === 'DELETE') return handleDeletePost(env, session, m[1]);
  if ((m = path.match(/^\/api\/posts\/([^/]+)\/retry$/)) && method === 'POST') return handleRetryPost(env, session, m[1]);

  if (path === '/api/media' && method === 'POST') return handleMediaUpload(request, env, session);

  if (path === '/api/ai' && (method === 'GET' || method === 'PUT')) return handleAiRoute(request, env, session, path);
  if (path === '/api/ai/draft' && method === 'POST') return handleAiRoute(request, env, session, path);

  return fail('Not found.', 404, 'NOT_FOUND');
}

export default {
  async fetch(request, env) {
    const cors = corsHeaders(env, request);
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    let res;
    try {
      res = await route(request, env);
    } catch (e) {
      const status = e && e.status ? e.status : 500;
      const safe = e && e.status ? e.message : 'Server error. Try again.';
      res = json({ error: safe, code: (e && e.code) || (status === 500 ? 'SERVER' : 'ERROR') }, status);
      if (status === 500) console.error('worker error', e && e.stack || e);
    }
    const headers = new Headers(res.headers);
    for (const [k, v] of Object.entries(cors)) headers.set(k, v);
    return new Response(res.body, { status: res.status, headers });
  },

  async scheduled(event, env, ctx) {
    ctx.waitUntil((async () => {
      try { await runDuePosts(env); } catch (e) { console.error('cron posts error', e && e.stack || e); }
      try { await runDailyAi(env); } catch (e) { console.error('cron ai error', e && e.stack || e); }
    })());
  },
};

// Exported for local unit checks (not used by the Worker runtime).
export const __test = { validatePostInput, localDateFor, nextSlotUtcMs, isTokenError, isRateLimit };
