// Lighthouse (mobile по умолчанию) по собранному dist/: главная студии, инструмент, статья/изделие.
// Запуск: npm run build && node scripts/lighthouse_check.mjs   (Edge вместо Chrome; lighthouse стоит локально в devDependencies, на D:)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
// spawn (не spawnSync): иначе цикл событий занят и встроенный сервер не отвечает Lighthouse (PROTOCOL_TIMEOUT).
const run = (args) => new Promise((res) => { const c = spawn(process.execPath, args, { stdio: ['ignore', 'ignore', 'pipe'] }); let err = ''; c.stderr.on('data', (d) => { err += d; }); const t = setTimeout(() => c.kill(), 170000); c.on('close', () => { clearTimeout(t); res(err); }); });

const DIST = path.resolve('dist');
const EDGE = process.env.EDGE ?? 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
const TYPES = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webp': 'image/webp' };
const server = http.createServer((req, res) => {
  let f = path.join(DIST, decodeURIComponent(req.url.split('?')[0]));
  if (fs.existsSync(f) && fs.statSync(f).isDirectory()) f = path.join(f, 'index.html');
  if (!f.startsWith(DIST) || !fs.existsSync(f)) { res.writeHead(404); res.end('404'); return; }
  res.writeHead(200, { 'content-type': TYPES[path.extname(f)] ?? 'application/octet-stream' });
  fs.createReadStream(f).pipe(res);
});
await new Promise((r) => server.listen(4411, '127.0.0.1', r));

const URLS = (process.argv[2] ? process.argv[2].split(',') : ['/', '/knitmetry/', '/knitmetry/tools/', '/knitmetry/pieces/hat/', '/knitmetry/pieces/']);
const out = path.resolve('node_modules/.cache/lh');
fs.mkdirSync(out, { recursive: true });
for (const u of URLS) {
  const file = path.join(out, u.replace(/\//g, '_') + '.json');
  const err = await run([
    path.resolve('node_modules/lighthouse/cli/index.js'), 'http://127.0.0.1:4411' + u,
    '--chrome-path=' + EDGE, '--chrome-flags=--headless=new --no-sandbox',
    '--output=json', '--output-path=' + file,
    '--only-categories=performance,accessibility,best-practices,seo',
  ]);
  if (!fs.existsSync(file)) { console.log(u, 'FAILED', err.slice(-300)); continue; }
  const c = JSON.parse(fs.readFileSync(file, 'utf8')).categories;
  console.log(u.padEnd(26), Object.entries(c).map(([k, v]) => `${k.slice(0, 4)} ${Math.round(v.score * 100)}`).join('  '));
}
server.close();
