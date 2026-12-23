const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const read = (relativePath) => fs.readFileSync(path.join(__dirname, relativePath), 'utf8');

const html = read('index.html');
const main = read('assets/js/main.js');
const serviceWorker = read('service-worker.js');
const version = JSON.parse(read('version.json'));

assert.match(html, /main\.js\?v=20260913-crafted-ui-v1/);
assert.match(main, /let resolving = false;/);
assert.match(main, /let playGeneration = 0;/);
assert.match(main, /function samePlay\(generation\)/);
assert.match(main, /if \(!samePlay\(generation\)\) return;/);
assert.match(main, /function pauseGame\(\{ playSound = true \} = \{\}\)/);
assert.match(main, /function resumeGame\(\)/);
assert.match(main, /document\.addEventListener\('visibilitychange'/);
assert.match(main, /if \(document\.hidden\) pauseGame\(\{ playSound: false \}\)/);
assert.match(main, /window\.addEventListener\('pagehide', \(\) => pauseGame/);
assert.match(main, /if \((?:state\?\.status|\(\(state === null \|\| state === void 0 \? void 0 : state\.status\)\)) === 'paused'\)/);
assert.match(main, /input\.setEnabled\(!resolving\)/);
assert.match(serviceWorker, /jewelria-20261223-account-session-v1/);
// error_logs 7080-7082: a stale cache-first audio.js lacked suspend(); keep the import versioned.
assert.match(main, /from '\.\/audio\.js\?v=20261128-audio-cache-v1'/);
const audioSource = read('assets/js/audio.js');
for (const method of ['suspend', 'resume']) {
  assert.match(main, new RegExp(`audio\\.${method}\\(\\)`));
  assert.match(audioSource, new RegExp(`\\n  ${method}\\(\\) \\{`), `AudioManager must define ${method}()`);
}
assert.match(serviceWorker, /CORE_ASSETS\.map/);
assert.doesNotMatch(serviceWorker, /CORE_ASSETS\.flatMap/);
const coreBlock = serviceWorker.match(/const CORE_ASSETS = \[([\s\S]*?)\];/)?.[1] || '';
const coreAssets = Array.from(coreBlock.matchAll(/'\.\/([^']+)'/g), match => match[1]);
const preferredAssets = [...new Set(coreAssets.map(asset => (
  asset.endsWith('.png') ? asset.replace(/\.png$/i, '.webp') : asset
)))];
let precacheBytes = 0;
for (const asset of preferredAssets) {
  const target = path.join(__dirname, asset);
  assert.ok(fs.existsSync(target), `missing preferred precache asset ${asset}`);
  precacheBytes += fs.statSync(target).size;
}
assert.ok(precacheBytes < 15 * 1024 * 1024, 'Jewelria install precache must stay below 15 MiB');
assert.equal(version.version, '0.3.3');
assert.equal(version.build, '2026-09-13');

console.log('jewelria pause lifecycle quality tests passed');
