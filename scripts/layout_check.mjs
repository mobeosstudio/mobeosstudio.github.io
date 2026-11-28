// Проверка вёрстки собранного сайта (dist/): нет горизонтальной прокрутки на 360, 375 и 1280 px.
// Запуск: npm run build && node scripts/layout_check.mjs [--all]   (headless Edge через CDP, ничего не ставится)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';

const DIST = path.resolve('dist');
const EDGE = process.env.EDGE ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const SHOT = process.env.SHOT_DIR ?? '';
if (SHOT) fs.mkdirSync(SHOT, { recursive: true });
const WIDTHS = [360, 375, 1280];
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.md': 'text/plain' };

const server = http.createServer((req, res) => {
  const p = decodeURIComponent(req.url.split('?')[0]);
  let f = path.join(DIST, p);
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  else if (!fs.existsSync(f) && fs.existsSync(f + '.html')) f += '.html';
  if (!f.startsWith(DIST) || !fs.existsSync(f)) { res.writeHead(404); res.end('404'); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)] ?? 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(4410, '127.0.0.1', r));

function pagesList() {
  const out = [];
  (function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const f = path.join(d, e.name);
      if (e.isDirectory()) walk(f);
      else if (e.name === 'index.html') out.push(('/' + path.relative(DIST, d).replaceAll('\\', '/') + '/').replace('//', '/'));
    }
  })(DIST);
  if (process.argv.includes('--all')) return out;
  // выборка: каждый тип страницы на en, ru, de, pl (длинные слова), плюс карточки изделий
  const types = ['', 'knitmetry/', 'about/', 'contact/', 'knitmetry/tools/', 'knitmetry/pieces/', 'knitmetry/pieces/hat/', 'knitmetry/pieces/raglan-sweater/', 'knitmetry/articles/', 'knitmetry/news/', 'knitmetry/support/'];
  const want = new Set();
  for (const pre of ['/', '/ru/', '/de/', '/pl/']) for (const t of types) want.add(pre + t);
  return out.filter((u) => want.has(u));
}

const edge = spawn(EDGE, ['--headless=new', '--disable-gpu', '--remote-debugging-port=9333', '--user-data-dir=' + path.resolve('node_modules/.cache/edge-profile'), 'about:blank'], { stdio: 'ignore' });
let ws;
for (let i = 0; i < 50 && !ws; i++) {
  await new Promise((r) => setTimeout(r, 200));
  try {
    const tabs = await (await fetch('http://127.0.0.1:9333/json')).json();
    const page = tabs.find((t) => t.type === 'page');
    if (page) ws = new WebSocket(page.webSocketDebuggerUrl);
  } catch { /* Edge ещё стартует */ }
}
if (!ws) { edge.kill(); server.close(); console.error('Edge did not start'); process.exit(2); }
await new Promise((r) => (ws.onopen = r));
let id = 0;
const waiting = new Map();
ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id && waiting.has(d.id)) { waiting.get(d.id)(d); waiting.delete(d.id); } };
const send = (method, params = {}) => new Promise((r) => { const i = ++id; waiting.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });

let bad = 0, n = 0;
for (const u of pagesList()) {
  for (const w of WIDTHS) {
    await send('Emulation.setDeviceMetricsOverride', { width: w, height: 800, deviceScaleFactor: 1, mobile: w < 800 });
    await send('Page.navigate', { url: 'http://127.0.0.1:4410' + u });
    await new Promise((r) => setTimeout(r, 700));
    const r = await send('Runtime.evaluate', { expression: 'JSON.stringify([document.documentElement.scrollWidth, innerWidth])', returnByValue: true });
    const [sw, iw] = JSON.parse(r.result.result.value);
    n++;
    if (SHOT && w === 375) {
      const png = await send('Page.captureScreenshot', { format: 'png' });
      fs.writeFileSync(path.join(SHOT, u.replace(/\//g, '_') + '.png'), Buffer.from(png.result.data, 'base64'));
    }
    if (sw > iw) { bad++; console.log(`OVERFLOW ${u} @${w}: scrollWidth ${sw} > ${iw}`); }
  }
}
console.log(`checked ${n} page x width combinations, ${bad} overflow`);
edge.kill();
server.close();
process.exit(bad ? 1 : 0);
