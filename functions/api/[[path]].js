// Cloudflare Pages Function (catch-all /api/*) for mobeosstudio.com/knitmetry: cookie-less event counters + iOS email list (D1).
// No cookies, no IDs, no IPs stored. Events are counted per day and dimension only.
const ORIGIN = 'https://mobeosstudio.com';
const EVENTS = ['view', 'calc', 'play_click', 'lead'];
const LANGS = ['en', 'ru', 'uk', 'de', 'es', 'fr', 'it', 'pl', 'pt', 'nb', 'nl'];
const only = (v, re) => (re.test(String(v ?? '')) ? String(v) : ''); // whitelist: anything else is stored as empty
const clean = (v) => String(v ?? '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 64);
const cors = { 'Access-Control-Allow-Origin': ORIGIN, 'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type', 'Vary': 'Origin' };
const reply = (status, body = null, extra = {}) => new Response(body, { status, headers: { ...cors, ...extra } });

async function readJson(req) {
  const text = await req.text();
  if (text.length > 2048) throw new Error('too big');
  return JSON.parse(text);
}

async function onEvent(req, env) {
  const b = await readJson(req);
  if (!EVENTS.includes(b.e)) return reply(400);
  const day = new Date().toISOString().slice(0, 10);
  await env.DB.prepare(
    'INSERT INTO events(day,e,lang,plat,camp,content,src,n) VALUES(?,?,?,?,?,?,?,1) ' +
    'ON CONFLICT(day,e,lang,plat,camp,content,src) DO UPDATE SET n=n+1')
    .bind(day, b.e, LANGS.includes(b.l) ? b.l : '', ['android', 'ios', 'desktop'].includes(b.p) ? b.p : '',
      only(b.c, /^t[1-3]_[a-z]{2}$/), only(b.t, /^g\d{1,5}$/), only(b.s, /^(fb_group|fb_organic|fb_page)$/)).run();
  return reply(204);
}

async function onLead(req, env) {
  const b = await readJson(req);
  const email = String(b.email ?? '').trim().toLowerCase();
  if (email.length > 200 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || b.consent !== true) return reply(400);
  const token = [...crypto.getRandomValues(new Uint8Array(16))].map((x) => x.toString(16).padStart(2, '0')).join('');
  await env.DB.prepare(
    'INSERT INTO leads(email,lang,guide,camp,content,consent_at,token) VALUES(?,?,?,?,?,?,?) ' +
    'ON CONFLICT(email) DO UPDATE SET lang=excluded.lang, guide=excluded.guide, consent_at=excluded.consent_at')
    .bind(email, LANGS.includes(b.lang) ? b.lang : '', b.guide ? 1 : 0, only(b.c, /^t[1-3]_[a-z]{2}$/), only(b.t, /^g\d{1,5}$/), new Date().toISOString(), token).run();
  return reply(204);
}

function unsubPage(token) { // GET only shows a button: mail scanners that open links must not unsubscribe anyone
  return new Response('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width">' +
    '<form method="post"><button>Unsubscribe / delete my email</button></form>', { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
}

async function onUnsub(token, env) {
  await env.DB.prepare('DELETE FROM leads WHERE token=?').bind(clean(token)).run();
  return new Response('Unsubscribed. Your email was deleted.', { status: 200, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}

async function onStats(req, env) { // Bearer secret STATS_KEY; counts per utm_content for fb_seeding_manager
  if (!env.STATS_KEY || req.headers.get('Authorization') !== 'Bearer ' + env.STATS_KEY) return reply(401);
  const { results } = await env.DB.prepare(
    "SELECT content, e, SUM(n) n FROM events WHERE content != '' GROUP BY content, e").all();
  return new Response(JSON.stringify(results), { headers: { 'Content-Type': 'application/json' } });
}

export async function onRequest({ request, env }) {
  return handler.fetch(request, env);
}

const handler = {
  async fetch(req, env) {
    const url = new URL(req.url);
    url.pathname = url.pathname.replace(/^\/api/, ''); // /api/e -> /e
    try {
      if (req.method === 'OPTIONS') return reply(204);
      if (req.method === 'POST' && url.pathname === '/e') return await onEvent(req, env);
      if (req.method === 'POST' && url.pathname === '/lead') return await onLead(req, env);
      if (req.method === 'GET' && url.pathname.startsWith('/u/')) return unsubPage(url.pathname.slice(3));
      if (req.method === 'POST' && url.pathname.startsWith('/u/')) return await onUnsub(url.pathname.slice(3), env);
      if (req.method === 'GET' && url.pathname === '/stats') return await onStats(req, env);
      return reply(404);
    } catch (e) { return reply(400); }
  },
};

export { handler };
