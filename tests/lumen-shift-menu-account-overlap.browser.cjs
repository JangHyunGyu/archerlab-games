// Title-screen clearance: the floating account badge must not overlap the ARCHERLAB link.
const https = require('node:https');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');

const root = path.resolve(__dirname, '..');
const types = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.jpg': 'image/jpeg',
};

const VIEWPORTS = [
  { width: 360, height: 800 },
  { width: 390, height: 844 },
  { width: 412, height: 915 },
  { width: 768, height: 1024 },
  { width: 1280, height: 800 },
];
const PAGES = [
  { lang: 'ko', path: '/lumen-shift/' },
  { lang: 'en', path: '/lumen-shift/index-en.html' },
];
const MIN_GAP = 8;
const MIN_TOUCH = 44;

function makeCert() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lumen-overlap-'));
  const keyPath = path.join(dir, 'key.pem');
  const certPath = path.join(dir, 'cert.pem');
  const result = spawnSync('openssl', [
    'req', '-x509', '-newkey', 'rsa:2048', '-sha256', '-days', '1', '-nodes',
    '-keyout', keyPath, '-out', certPath,
    '-subj', '/CN=game.archerlab.dev',
    '-addext', 'subjectAltName=DNS:game.archerlab.dev',
  ], { encoding: 'utf8' });
  if (result.status !== 0) {
    throw new Error(`openssl failed: ${result.stderr || result.stdout}`);
  }
  return { dir, key: fs.readFileSync(keyPath), cert: fs.readFileSync(certPath) };
}

function serve(tls) {
  const server = https.createServer({ key: tls.key, cert: tls.cert }, (req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'https://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    const file = path.join(root, p);
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404);
      res.end();
      return;
    }
    res.writeHead(200, { 'content-type': types[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

function rectsOverlap(a, b) {
  return a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
}

async function measure(page) {
  await page.waitForSelector('archerlab-account-badge', { timeout: 10000 });
  await page.waitForSelector('.menu-archerlab-link', { timeout: 5000 });
  await page.evaluate(() => (document.fonts ? document.fonts.ready : null));
  await page.waitForTimeout(200);
  return page.evaluate(() => {
    const badge = document.querySelector('archerlab-account-badge');
    const link = document.querySelector('.menu-archerlab-link');
    if (!badge || !link) return { error: 'missing elements' };
    const br = badge.getBoundingClientRect();
    const lr = link.getBoundingClientRect();
    const cx = (lr.left + lr.right) / 2;
    const cy = (lr.top + lr.bottom) / 2;
    const hit = document.elementFromPoint(cx, cy);
    return {
      badge: { left: br.left, top: br.top, right: br.right, bottom: br.bottom, width: br.width, height: br.height },
      link: { left: lr.left, top: lr.top, right: lr.right, bottom: lr.bottom, width: lr.width, height: lr.height },
      hitIsLink: !!(hit && (hit === link || link.contains(hit))),
      hitTag: hit ? `${hit.tagName.toLowerCase()}${hit.className ? '.' + String(hit.className).trim().replace(/\s+/g, '.') : ''}` : null,
    };
  });
}

function assertClearance(label, info) {
  assert.ok(info.badge && info.badge.width > 0 && info.badge.height > 0, `${label}: badge visible`);
  assert.ok(info.link && info.link.width > 0 && info.link.height > 0, `${label}: ARCHERLAB link visible`);
  assert.ok(info.link.height >= MIN_TOUCH - 0.5, `${label}: link height ${info.link.height} is below ${MIN_TOUCH}px`);
  assert.equal(
    rectsOverlap(info.badge, info.link),
    false,
    `${label}: badge ${JSON.stringify(info.badge)} overlaps link ${JSON.stringify(info.link)}`,
  );
  const gap = info.link.left - info.badge.right;
  assert.ok(
    gap >= MIN_GAP - 0.5,
    `${label}: horizontal gap ${gap.toFixed(2)}px is below ${MIN_GAP}px`,
  );
  const midBadge = (info.badge.top + info.badge.bottom) / 2;
  const midLink = (info.link.top + info.link.bottom) / 2;
  const vDelta = Math.abs(midBadge - midLink);
  assert.ok(vDelta <= 3, `${label}: vertical centers differ by ${vDelta.toFixed(2)}px`);
  assert.ok(info.hitIsLink, `${label}: elementFromPoint at link center hit ${info.hitTag}, not the ARCHERLAB link`);
}

(async () => {
  const tls = makeCert();
  const server = await serve(tls);
  const port = server.address().port;
  const base = `https://game.archerlab.dev:${port}`;
  const executablePath = process.env.CHROMIUM_PATH || '/usr/bin/google-chrome';
  const browser = await chromium.launch({
    executablePath,
    args: [
      '--host-resolver-rules=MAP game.archerlab.dev 127.0.0.1',
      '--ignore-certificate-errors',
      '--disable-features=Translate',
    ],
  });
  const failures = [];
  try {
    const context = await browser.newContext({ ignoreHTTPSErrors: true });
    for (const pageDef of PAGES) {
      for (const viewport of VIEWPORTS) {
        const label = `${pageDef.lang} ${viewport.width}x${viewport.height}`;
        const page = await context.newPage();
        await page.setViewportSize(viewport);
        page.on('pageerror', (err) => {
          failures.push(`${label} pageerror: ${err}`);
        });
        await page.route(/./, (route) => {
          const url = route.request().url();
          if (url.startsWith(base) || url.startsWith('https://127.0.0.1:' + port)) return route.continue();
          return route.abort();
        });
        await page.goto(`${base}${pageDef.path}`, { waitUntil: 'load' });
        const info = await measure(page);
        try {
          assertClearance(label, info);
          console.log(`ok  ${label}  badge=${Math.round(info.badge.width)}x${Math.round(info.badge.height)} @${Math.round(info.badge.left)},${Math.round(info.badge.top)}  link=${Math.round(info.link.width)}x${Math.round(info.link.height)} @${Math.round(info.link.left)},${Math.round(info.link.top)}  gap=${(info.link.left - info.badge.right).toFixed(1)}`);
        } catch (err) {
          failures.push(String(err.message || err));
          console.error(`FAIL ${label}: ${err.message || err}`);
        }

        const wideLabel = `${label} wide-badge`;
        await page.evaluate(() => {
          const badge = document.querySelector('archerlab-account-badge');
          if (badge) badge.style.minWidth = '200px';
        });
        await page.waitForTimeout(150);
        const wide = await measure(page);
        try {
          assert.ok(wide.badge.width >= 199, `${wideLabel}: host did not widen (${wide.badge && wide.badge.width})`);
          assertClearance(wideLabel, wide);
          console.log(`ok  ${wideLabel}  badge=${Math.round(wide.badge.width)}x${Math.round(wide.badge.height)}  link@${Math.round(wide.link.left)},${Math.round(wide.link.top)}  gap=${(wide.link.left - wide.badge.right).toFixed(1)}`);
        } catch (err) {
          failures.push(String(err.message || err));
          console.error(`FAIL ${wideLabel}: ${err.message || err}`);
        }
        await page.close();
      }
    }

    if (failures.length) {
      console.error(`\n${failures.length} assertion(s) failed`);
      failures.forEach((item) => console.error('-', item));
      process.exitCode = 1;
    } else {
      console.log('lumen-shift menu account overlap: ok');
    }
  } finally {
    await browser.close();
    server.close();
    fs.rmSync(tls.dir, { recursive: true, force: true });
  }
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
