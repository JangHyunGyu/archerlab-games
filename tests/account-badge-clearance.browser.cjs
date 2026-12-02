// The floating account badge must not cover the controls that share its top row,
// and those controls must not cover each other or run off screen. When the row is
// too narrow they may wrap to a line under the badge, 8px below it.
// Covers every language page that loads shared/account-badge-clearance.js, at phone,
// tablet, desktop and phone-landscape sizes, logged out and with a widened (signed-in) badge.
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { chromium } = require('playwright-core');

const root = path.resolve(__dirname, '..');
const types = {
  '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.woff2': 'font/woff2', '.woff': 'font/woff',
  '.ttf': 'font/ttf', '.jpg': 'image/jpeg', '.wasm': 'application/wasm',
};
const VIEWPORTS = [
  { width: 320, height: 700 },
  { width: 360, height: 800 },
  { width: 390, height: 844 },
  { width: 412, height: 915 },
  { width: 480, height: 850 },
  { width: 520, height: 850 },
  { width: 521, height: 850 },
  { width: 600, height: 900 },
  { width: 768, height: 1024 },
  { width: 834, height: 1112 },
  { width: 1024, height: 768 },
  { width: 1280, height: 800 },
  { width: 667, height: 375 },
  { width: 844, height: 390 },
  { width: 915, height: 412 },
];
const GAMES = [
  { id: 'blockpang', pages: ['index.html', 'index-en.html'], targets: ['#archerlab-link'] },
  { id: 'cat-tower', pages: ['index.html', 'index-en.html'], targets: ['.archerlab-btn'], row: ['#lang-toggle'] },
  { id: 'parking-escape', pages: ['index.html', 'index-en.html'], targets: ['.archerlab-link'], row: ['#sound-toggle-btn'] },
  { id: 'jelly-pang-2048', pages: ['index.html', 'index-en.html'], targets: ['.title-brand'], row: ['.title-lang button'], play: '#play-game', hud: ['.home-command', '.title-lockup'] },
  { id: 'solo-leveling', pages: ['index.html', 'index-en.html', 'index-ja.html'], targets: ['#archerlab-link'] },
  { id: 'jewelria', pages: ['index.html', 'index-en.html', 'index-ja.html'], targets: ['#sound-toggle-title', '.archerlab-link'], row: ['#rank-open-title'] },
  { id: 'slimevolley', pages: ['index.html', 'index-en.html'], targets: ['#header-back', '.header-archerlab-link'], row: ['#btn-sound'] },
];
const only = process.argv.find((a) => a.startsWith('--game='));
const selected = only ? GAMES.filter((g) => g.id === only.slice(7)) : GAMES;

function makeCert() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'badge-clearance-'));
  const r = spawnSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-sha256', '-days', '1', '-nodes',
    '-keyout', path.join(dir, 'k.pem'), '-out', path.join(dir, 'c.pem'), '-subj', '/CN=game.archerlab.dev',
    '-addext', 'subjectAltName=DNS:game.archerlab.dev'], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`openssl failed: ${r.stderr || r.stdout}`);
  return { dir, key: fs.readFileSync(path.join(dir, 'k.pem')), cert: fs.readFileSync(path.join(dir, 'c.pem')) };
}

function serve(tls) {
  const server = https.createServer({ key: tls.key, cert: tls.cert }, (req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'https://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const file = path.join(root, p);
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404); res.end(); return;
    }
    res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

// Returns the problems found (empty when the row is clear) plus a readable layout line.
function probe(sels) {
  const vis = (e) => {
    if (!e) return null;
    const cs = getComputedStyle(e);
    if (cs.display === 'none' || cs.visibility === 'hidden') return null;
    const r = e.getBoundingClientRect();
    return r.width > 1 && r.height > 1 ? r : null;
  };
  const badge = document.querySelector('archerlab-account-badge');
  const b = vis(badge);
  if (!b) return { problems: ['badge not visible'], rows: [] };
  const problems = [];
  const rows = [`badge ${Math.round(b.left)},${Math.round(b.top)}-${Math.round(b.right)},${Math.round(b.bottom)}`];
  const items = [];
  for (const sel of sels) {
    for (const el of document.querySelectorAll(sel)) {
      const r = vis(el);
      if (r && !items.some((it) => it.el === el)) items.push({ sel, el, r });
    }
  }
  const own = (h, el) => h && (h === el || el.contains(h));
  for (const { sel, el, r } of items) {
    const ix = Math.min(b.right, r.right) - Math.max(b.left, r.left);
    const iy = Math.min(b.bottom, r.bottom) - Math.max(b.top, r.top);
    const sameRow = iy > 2;
    const gap = r.left - b.right;
    const under = r.top - b.bottom;
    rows.push(`${sel} ${Math.round(r.left)},${Math.round(r.top)}-${Math.round(r.right)},${Math.round(r.bottom)}${sameRow ? ` gap=${gap.toFixed(1)}` : ''}`);
    if (ix > 0.5 && iy > 0.5) problems.push(`${sel} overlaps badge`);
    else if (sameRow && r.right > b.left && gap < 7.5) problems.push(`${sel} gap ${gap.toFixed(1)} < 8`);
    else if (!sameRow && r.left < b.right && r.right > b.left && under > -2 && under < 7.5) problems.push(`${sel} only ${under.toFixed(1)}px under the badge`);
    if (r.left < -0.5 || r.right > innerWidth + 0.5) problems.push(`${sel} runs off screen`);
    // The centre must reach the control itself, not the badge or another control.
    const cx = Math.min(Math.max((r.left + r.right) / 2, 0), innerWidth - 1);
    const cy = Math.min(Math.max((r.top + r.bottom) / 2, 0), innerHeight - 1);
    const hit = document.elementFromPoint(cx, cy);
    if (hit && (hit === badge || badge.contains(hit))) problems.push(`${sel} centre is under the badge`);
    else if (!own(hit, el) && items.some((o) => o.el !== el && own(hit, o.el))) problems.push(`${sel} centre is under another control`);
  }
  for (let i = 0; i < items.length; i += 1) {
    for (let j = i + 1; j < items.length; j += 1) {
      const a = items[i];
      const c = items[j];
      if (a.el.contains(c.el) || c.el.contains(a.el)) continue;
      const ix = Math.min(a.r.right, c.r.right) - Math.max(a.r.left, c.r.left);
      const iy = Math.min(a.r.bottom, c.r.bottom) - Math.max(a.r.top, c.r.top);
      if (ix > 0.5 && iy > 0.5) problems.push(`${a.sel} overlaps ${c.sel}`);
    }
  }
  return { problems, rows };
}

async function settle(page, sels) {
  let last = null;
  for (let i = 0; i < 30; i += 1) {
    last = await page.evaluate(probe, sels);
    if (!last.problems.length) return last;
    await page.waitForTimeout(150);
  }
  return last;
}

(async () => {
  const tls = makeCert();
  const server = await serve(tls);
  const port = server.address().port;
  const base = `https://game.archerlab.dev:${port}`;
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || '/usr/bin/google-chrome',
    args: ['--host-resolver-rules=MAP game.archerlab.dev 127.0.0.1', '--ignore-certificate-errors', '--disable-features=Translate'],
  });
  const failures = [];
  try {
    for (const game of selected) {
      for (const file of game.pages) {
        for (const vp of VIEWPORTS) {
          const label = `${game.id}/${file} ${vp.width}x${vp.height}`;
          const context = await browser.newContext({
            ignoreHTTPSErrors: true, viewport: vp, isMobile: vp.width < 800 || vp.height < 500, hasTouch: vp.width < 800 || vp.height < 500,
          });
          const page = await context.newPage();
          page.on('pageerror', (err) => failures.push(`${label} pageerror: ${err}`));
          await page.route(/./, (route) => (route.request().url().startsWith(base) ? route.continue() : route.abort()));
          await page.goto(`${base}/${game.id}/${file}`, { waitUntil: 'load' });
          await page.waitForSelector('archerlab-account-badge', { timeout: 10000, state: 'attached' });
          const check = async (name, sels) => {
            const res = await settle(page, sels);
            if (res.problems.length) {
              failures.push(`${label} ${name}: ${res.problems.join('; ')} [${res.rows.join(' | ')}]`);
              console.error(`FAIL ${label} ${name}: ${res.problems.join('; ')}`);
            } else {
              console.log(`ok  ${label} ${name}  ${res.rows.join(' | ')}`);
            }
          };
          const rowSels = [...game.targets, ...(game.row || [])];
          await check('title', rowSels);
          await page.evaluate(() => { document.querySelector('archerlab-account-badge').style.minWidth = '204px'; });
          await check('wide-badge', rowSels);
          await page.evaluate(() => { document.querySelector('archerlab-account-badge').style.minWidth = ''; });
          if (game.play) {
            await page.click(game.play);
            await page.waitForTimeout(2500);
            await check('gameplay-hud', game.hud);
          }
          await context.close();
        }
      }
    }
  } finally {
    await browser.close();
    server.close();
    fs.rmSync(tls.dir, { recursive: true, force: true });
  }
  if (failures.length) {
    console.error(`\n${failures.length} failure(s)`);
    failures.forEach((f) => console.error('-', f));
    process.exitCode = 1;
  } else {
    console.log('account badge clearance: ok');
  }
})().catch((err) => { console.error(err); process.exit(1); });
