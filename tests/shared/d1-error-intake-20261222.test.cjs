'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../../shared/client-error-reporter.js'), 'utf8');

function loadReporter(options = {}) {
  const values = new Map();
  const listeners = {};
  const timers = [];
  let timerSeq = 0;
  const window = {
    location: { href: 'https://archerlab-games.pages.dev/', pathname: '/', origin: 'https://archerlab-games.pages.dev' },
    navigator: { userAgent: 'Mozilla/5.0 Chrome/159.0.0.0 Safari/537.36', language: 'ko', onLine: true },
    localStorage: {
      getItem: (k) => (values.has(k) ? values.get(k) : null),
      setItem: (k, v) => values.set(k, v),
    },
    addEventListener: (name, fn) => { listeners[name] = fn; },
    setTimeout: (cb, delay = 0) => {
      timerSeq += 1;
      timers.push({ id: timerSeq, cb, delay, cancelled: false });
      return timerSeq;
    },
    clearTimeout: (id) => {
      const t = timers.find((x) => x.id === id);
      if (t) t.cancelled = true;
    },
    fetch: options.fetch || (async () => ({ ok: true })),
    console: { error() {} },
    crypto: global.crypto,
    innerWidth: 1536,
    innerHeight: 777,
    devicePixelRatio: 1.25,
    Promise, Date, Math, URL, Uint32Array,
  };
  window.Image = class {
    set src(_v) {
      Promise.resolve().then(() => { this.onerror?.(); });
    }
  };
  window.window = window;
  window.document = {
    currentScript: { src: '', getAttribute: (k) => (k === 'data-game-id' ? 'archerlab-games' : null) },
    documentElement: { lang: 'ko' },
    title: 'ArcherLab Games',
    visibilityState: 'visible',
    addEventListener() {},
    head: { appendChild() {} },
    createElement: (tag) => ({ tagName: tag.toUpperCase(), setAttribute() {}, getAttribute: () => null }),
  };
  vm.runInNewContext(source, window, { filename: 'client-error-reporter.js' });
  const flushTimers = (delay) => {
    const selected = timers.filter((t) => !t.cancelled && (delay === undefined || t.delay === delay));
    for (const t of selected) {
      const idx = timers.indexOf(t);
      if (idx >= 0) timers.splice(idx, 1);
      t.cb();
    }
  };
  const drain = async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); };
  return { values, listeners, flushTimers, drain };
}

test('HEAD returning image/* suppresses same-origin and sibling cross-origin IMG failures (D1 7756, 7757)', async () => {
  const r = loadReporter({
    fetch: async () => ({
      ok: true,
      headers: { get: (k) => (String(k).toLowerCase() === 'content-type' ? 'image/png' : '') },
    }),
  });
  r.listeners.error({ target: { tagName: 'IMG', currentSrc: 'https://archerlab-games.pages.dev/water-sort/og.png?v=4', id: '', className: '' } });
  await r.drain();
  r.listeners.error({ target: { tagName: 'IMG', currentSrc: 'https://archerlab.dev/assets/images/solo-leveling_link.png?v=4', id: '', className: '' } });
  await r.drain();
  r.flushTimers(3000);
  await r.drain();
  r.flushTimers(750);
  assert.equal(r.values.has('archerlab-client-error-queue:v2'), false);
});

test('404 and HTML SPA fallback responses still report resource_error', async () => {
  for (const mockResp of [
    { ok: false, status: 404, headers: { get: () => 'text/html' } },
    { ok: true, status: 200, headers: { get: () => 'text/html; charset=utf-8' } },
  ]) {
    const r = loadReporter({ fetch: async () => mockResp });
    r.listeners.error({ target: { tagName: 'IMG', currentSrc: 'https://archerlab-games.pages.dev/missing.png', id: '', className: '' } });
    await r.drain();
    r.flushTimers(3000);
    await r.drain();
    r.flushTimers(750);
    const q = JSON.parse(r.values.get('archerlab-client-error-queue:v2') || '[]');
    assert.equal(q.length, 1);
    assert.equal(q[0].body.errorType, 'resource_error');
  }
});

test('network rejection during 3s reprobe suppresses IMG resource_error', async () => {
  let calls = 0;
  const r = loadReporter({
    fetch: async () => {
      calls += 1;
      if (calls === 1) return { ok: false, status: 503, headers: { get: () => 'text/plain' } };
      throw new TypeError('Failed to fetch');
    },
  });
  r.listeners.error({ target: { tagName: 'IMG', currentSrc: 'https://archerlab-games.pages.dev/cat-tower/cat-tower_link.png?v=3', id: '', className: '' } });
  await r.drain();
  r.flushTimers(3000);
  await r.drain();
  r.flushTimers(750);
  assert.equal(r.values.has('archerlab-client-error-queue:v2'), false);
});

test('Via Browser injected stylesheet LINK error is ignored', () => {
  const r = loadReporter();
  r.listeners.error({ target: { tagName: 'LINK', href: 'https://archerlab-games.pages.dev/via_inject_blocker.css', id: 'via_inject_css_blocker', className: '', getAttribute: () => null, setAttribute() {} } });
  assert.equal(r.values.has('archerlab-client-error-queue:v2'), false);
});
