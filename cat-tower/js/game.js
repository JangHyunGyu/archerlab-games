// 고양이 타워 — 메인 게임 로직
// Matter.js 물리 기반 수박게임 메커니즘
(function () {
  'use strict';

  // -------- 디버그 로깅 --------
  // URL에 ?debug=1 붙였을 때만 일반 로그 출력 (경고/에러는 항상 출력)
  const DBG = new URLSearchParams(location.search).get('debug') === '1';
  const T0 = performance.now();
  const _ts = () => `+${((performance.now() - T0) / 1000).toFixed(2)}s`;
  const log  = (...a) => { if (DBG) console.log('[CT]', _ts(), ...a); };
  const warn = (...a) => console.warn('[CT!]', _ts(), ...a);
  const err  = (...a) => {
    console.error('[CT✖]', _ts(), ...a);
    if (!window.ArcherLabClientErrorReporter) {
      try { _remoteError('AppError', a.map(x => typeof x === 'string' ? x : (x && x.message) || String(x)).join(' '), (a.find(x => x && x.stack) || {}).stack || '', location.href); } catch (_) {}
    }
  };
  const SUPPORTS_WEBP = (() => {
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1;
      canvas.height = 1;
      return canvas.toDataURL('image/webp').startsWith('data:image/webp');
    } catch (_) {
      return false;
    }
  })();
  const imageAsset = (path) => (
    SUPPORTS_WEBP && /\.png$/i.test(path)
      ? path.replace(/\.png$/i, '.webp')
      : path
  );

  // -------- 원격 오류 로그 (harem worker /error-logs) --------
  // solo-leveling 패턴을 그대로 차용 — appId만 cat-tower로 분리
  const ERROR_ENDPOINT = 'https://chatbot-api.yama5993.workers.dev/error-logs';
  const ERROR_APP_ID_BASE = 'cat-tower';
  const _errSession = Math.random().toString(36).substring(2, 8);
  let _errLast = '';
  let _errRepeat = 0;

  function _classifyError(msg, stack, src) {
    if (!msg) return 'noise';
    if (msg === 'Script error.' && !stack) return 'noise';
    if (/ResizeObserver loop/.test(msg)) return 'noise';
    if (src && /googletagmanager|google-analytics|gtag\/js|cloudflare|chrome-extension|moz-extension|safari-extension/.test(src)) return 'external';
    if (/Loading chunk|dynamically imported module|Failed to fetch/.test(msg)) return 'network';
    return 'app';
  }

  function _remoteError(type, msg, stack, src) {
    if (!msg) return;
    if (typeof location === 'object' && location.hostname && !/(?:^|\.)(?:archerlab\.dev|archerlab-games\.pages\.dev)$/i.test(location.hostname)) return;
    const cls = _classifyError(msg, stack, src);
    if (cls === 'noise') return;
    const key = msg + '|' + src;
    if (key === _errLast) { _errRepeat++; if (_errRepeat > 5) return; }
    else { _errLast = key; _errRepeat = 1; }
    const lang = (window.I18N && window.I18N.getLang && window.I18N.getLang()) || (document.documentElement.lang || 'ko').substring(0, 2);
    const appId = lang === 'ko' ? ERROR_APP_ID_BASE : `${ERROR_APP_ID_BASE}-${lang}`;
    const ctx = `sess:${_errSession} | path:${location.pathname} | online:${navigator.onLine} | vw:${innerWidth}x${innerHeight} | running=${typeof running !== 'undefined' ? running : '?'} | score=${typeof score !== 'undefined' ? score : '?'}`;
    const payload = {
      appId, userId: '',
      message: `[${cls}:${type}] ${msg}`.substring(0, 500),
      stack: (
        '[ctx] ' + ctx +
        '\n[src] ' + (src || 'N/A') +
        '\n[ua] ' + navigator.userAgent.substring(0, 150) +
        '\n[ref] ' + (document.referrer || 'direct') +
        '\n[time] ' + new Date().toISOString() +
        '\n[trace]\n' + (stack || 'no stack')
      ).substring(0, 2000),
      url: (src || location.href).substring(0, 500),
    };
    try { navigator.sendBeacon(ERROR_ENDPOINT, JSON.stringify(payload)); } catch (_) {}
  }

  // 전역 에러 핸들러 — 게임 내 어떤 예외든 바로 캐치 + 원격 전송
  if (!window.ArcherLabClientErrorReporter) {
  window.addEventListener('error', (e) => { var __oc0, __oc1, __oc2;
    const src = (e.filename || '') + ':' + e.lineno + ':' + e.colno;
    console.error('[CT✖]', _ts(), 'uncaught:', e.message, 'at', src, (((__oc0 = e.error) === null || __oc0 === void 0 ? void 0 : __oc0.stack)) || '');
    _remoteError((((__oc1 = e.error) === null || __oc1 === void 0 ? void 0 : __oc1.name)) || 'Error', e.message, (((__oc2 = e.error) === null || __oc2 === void 0 ? void 0 : __oc2.stack)) || '', src);
  });
  window.addEventListener('unhandledrejection', (e) => {
    const reason = e.reason;
    const msg = ((reason === null || reason === void 0 ? void 0 : reason.message)) || String(reason || 'Unhandled rejection');
    console.error('[CT✖]', _ts(), 'unhandled promise:', msg, ((reason === null || reason === void 0 ? void 0 : reason.stack)) || '');
    _remoteError('UnhandledRejection', msg, ((reason === null || reason === void 0 ? void 0 : reason.stack)) || '', location.href);
  });
  }

  // NaN 바디 감지 — 물리가 터지면 즉시 알림
  let _lastNanWarnAt = 0;
  function assertBodiesFinite(label, bodiesSnapshot = null) { var __oc3;
    if (!world) return;
    const now = performance.now();
    if (now - _lastNanWarnAt < 500) return; // 중복 알림 스팸 방지
    for (const b of (bodiesSnapshot || Composite.allBodies(world))) {
      if (b.label !== 'cat') continue;
      if (!Number.isFinite(b.position.x) || !Number.isFinite(b.position.y)
          || !Number.isFinite(b.velocity.x) || !Number.isFinite(b.velocity.y)) {
        err(`NaN body detected at [${label}] tier=${(((__oc3 = b.cat) === null || __oc3 === void 0 ? void 0 : __oc3.tier))} pos=(${b.position.x}, ${b.position.y}) vel=(${b.velocity.x}, ${b.velocity.y}) mass=${b.mass} invMass=${b.inverseMass}`);
        _lastNanWarnAt = now;
        return;
      }
    }
  }

  log('boot 시작');

  // -------- 사운드 매니저 (Tone.js) --------
  const sound = (typeof SoundManager !== 'undefined') ? new SoundManager() : null;
  if (!sound) warn('SoundManager 미로드 — 무음 모드');

  const { Engine, World, Bodies, Body, Composite, Events } = Matter;
  if (!Matter) err('Matter.js 로드 실패');
  const TIERS = CatAssets.TIERS;
  if (!TIERS || TIERS.length !== 10) err('CatAssets.TIERS 비정상:', TIERS);

  // 내부 좌표계 (CSS로 스케일), 세로 비율 5:7
  const FIELD_W = 400;
  const FIELD_H = 540;
  const DANGER_LINE = 85;      // 이 선 위로 오래 머무르면 게임 오버
  const SPAWN_Y = 46;           // 대기 고양이 Y 위치
  const GAME_OVER_GRACE_MS = 2000;
  const POST_DROP_GRACE_MS = 1400;
  const DROP_COOLDOWN_MS = 550;
  const MAX_SPAWN_TIER = 4;    // 0~4 단계까지만 랜덤 스폰 (1~5단계 고양이)

  // 상태
  let engine, world;
  let canvas, ctx;
  let nextCanvas, nextCtx;
  let pixiRenderer = null;
  let usePixi = false;
  let dpr = 1;
  let fieldBgGradient = null;
  let fieldBgImage = null;
  let mergeParticleImage = null;
  let mergeBurstImage = null;
  let mergeFinalBurstImage = null;
  let landingDustImage = null;
  let running = false;
  let gameOver = false;
  let dangerActive = false;
  let score = 0;
  let bestScore = 0;
  let currentCat = null;        // 위에서 조작중인 고양이 (isStatic)
  let nextTier = 0;             // 다음에 생성될 단계
  let dropCooldown = false;
  let pointerX = FIELD_W / 2;
  let pointerActive = false;
  let comboCount = 0;
  let lastMergeAt = 0;
  let reachedFinal = false;     // 사바나(최종단계) 최초 달성 여부 — 축하 플래시 1회용
  let newRecordTimeoutId = null; // 신기록 팡파레 대기 setTimeout 핸들 (게임 전환 시 취소용)
  let dropCooldownTimeoutId = null; // 이전 게임의 드롭 쿨다운 콜백이 새 게임에 끼어들지 않도록 추적
  let saveDirty = false;
  let lastAutoSaveAt = 0;
  const AUTO_SAVE_INTERVAL_MS = 5000;
  const mergeEffects = [];      // 합성 이펙트 파티클
  const bonkCooldown = new Map(); // body.id → 마지막 bonk 시각 (ms) — 연속 충돌 스팸 방지
  const landingDustEffects = [];
  const floatingTexts = [];
  const releasePuffs = [];
  const confettiParticles = [];
  let screenShake = 0;
  let fieldFlashAlpha = 0;
  let fieldFlashColor = '#FFE6A3';
  let comboHeat = 0;
  const FLOATING_TEXT_MAX = 16;
  const RELEASE_PUFF_MAX = 12;
  const CONFETTI_MAX = 70;
  const BONK_COOLDOWN_MS = 110;
  const BONK_TRIGGER_SPEED = 1.35;
  const MERGE_PARTICLE_CELL = 64;
  const MERGE_BURST_CELL = 192;
  const MERGE_BURST_FRAMES = 16;
  const MERGE_FINAL_BURST_FRAMES = 30;
  const LANDING_DUST_CELL = 64;
  const LANDING_DUST_FRAMES = 6;
  const LANDING_DUST_MAX = 20;
  const BONK_DROP_GRACE_MS = 0;

  // DOM refs
  const $ = (id) => document.getElementById(id);
  const screens = {
    menu: $('menu'),
    game: $('game'),
  };
  const modals = {
    gameover: $('gameover-modal'),
    how: $('how-modal'),
    rank: $('rank-modal'),
  };

  // -------- 랭킹 API (blockpang과 공유하는 game-api-worker) --------
  const RANK_API_BASE = 'https://game-api.yama5993.workers.dev';
  const GAME_ID = 'cat-tower';
  const RANK_LIMIT = 20;
  const NICK_MAX = 20;
  const NICK_KEY = 'cat-tower.nick';
  const RANK_EVENT_BATCH_LIMIT = 20;
  let rankSessionId = null;
  let rankRunToken = {};
  let rankVerifiedScore = null;
  let rankSessionPromise = null;
  let rankEventQueue = [];
  let rankNextEventSeq = 1;
  let rankFlushPromise = null;
  let rankSyncFailed = false;

  function tt(key, vars) { return (window.I18N && window.I18N.t(key, vars)) || key; }
  function delay(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }

  let lastDangerSoundAt = 0;

  function setDangerActive(active) {
    if (dangerActive === active) return;
    dangerActive = active;
    const gameEl = $('game');
    if (gameEl) gameEl.classList.toggle('danger', dangerActive);
    if (active && sound && typeof sound.playDanger === 'function') {
      const now = performance.now();
      if (now - lastDangerSoundAt >= 1500) {
        lastDangerSoundAt = now;
        sound.playDanger();
      }
    }
  }

  let fitLayoutRaf = 0;
  function scheduleFitGameLayout() {
    if (fitLayoutRaf) cancelAnimationFrame(fitLayoutRaf);
    fitLayoutRaf = requestAnimationFrame(() => {
      fitLayoutRaf = 0;
      fitGameLayout();
    });
  }

  function fitGameLayout() {
    const gameEl = $('game');
    const field = document.querySelector('.field-wrap');
    if (!gameEl || !field || gameEl.classList.contains('hidden')) return;

    const fieldRect = field.getBoundingClientRect();
    const fieldHeight = Math.floor(fieldRect.height);
    if (!Number.isFinite(fieldHeight) || fieldHeight <= 0) return;

    const fitWidth = Math.max(1, Math.floor(fieldHeight * FIELD_W / FIELD_H));
    gameEl.style.setProperty('--field-fit-width', `${fitWidth}px`);
  }

  function show(el) {
    el.classList.remove('hidden');
    if (el && el.id === 'game') {
      document.body.classList.add('in-game');
      scheduleFitGameLayout();
    }
  }
  function hide(el) {
    el.classList.add('hidden');
    if (el && el.id === 'game') document.body.classList.remove('in-game');
  }

  // -------- 로컬 스토리지 --------
  const STORAGE_KEY = 'cat-tower.v1';
  const SAVE_KEY = 'cat-tower.save.v1';
  function loadBest() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return 0;
      return JSON.parse(raw).best || 0;
    } catch (_err) { return 0; }
  }
  function saveBest(v) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ best: v }));
    } catch (_err) {}
  }

  // ── 진행중 게임 스냅샷 저장/복원 ──
  // 물리 상태(위치/속도/각속도)를 직렬화하므로 이어서하기는 비결정적(재개 후 경로가 약간 달라질 수 있음).
  // 게임 체감상 문제 없음 — 중요 상태(점수/티어/필드 구성)는 완벽히 보존된다.
  function markSaveDirty() {
    saveDirty = true;
  }

  function autoSave(force = false, bodiesSnapshot = null) { var __oc4;
    if (!running || gameOver || !world) return;
    const now = performance.now();
    if (!force) {
      if (!saveDirty) return;
      if (now - lastAutoSaveAt < AUTO_SAVE_INTERVAL_MS) return;
    }
    try {
      const bodies = (bodiesSnapshot || Composite.allBodies(world))
        .filter(b => b.label === 'cat' && !b.isStatic && b.cat && !b.cat.merging);
      const snap = {
        cats: bodies.map(b => ({
          t: b.cat.tier,
          x: b.position.x, y: b.position.y,
          a: b.angle,
          vx: b.velocity.x, vy: b.velocity.y,
          av: b.angularVelocity,
        })),
        current: currentCat && currentCat.cat
          ? { t: currentCat.cat.tier, x: currentCat.position.x }
          : null,
        nextTier,
        score,
        rankSessionId: rankSessionId || (((__oc4 = window.ArcherRanking) === null || __oc4 === void 0 ? void 0 : __oc4.sessionId(GAME_ID))),
        rankEventQueue: getRankEventQueueSnapshot(),
        rankNextEventSeq,
        reachedFinal,
        ts: Date.now(),
      };
      localStorage.setItem(SAVE_KEY, JSON.stringify(snap));
      lastAutoSaveAt = now;
      saveDirty = false;
    } catch (_) { /* quota / privacy mode */ }
  }
  function clearSave() {
    try { localStorage.removeItem(SAVE_KEY); } catch (_err) {}
    saveDirty = false;
    lastAutoSaveAt = 0;
  }
  function hasSavedGame() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const data = JSON.parse(raw);
      // 진행도 없는 저장본은 이어서할 가치가 없음 — 버튼 감춤
      return (data.score > 0) || (Array.isArray(data.cats) && data.cats.length > 0);
    } catch (_err) { return false; }
  }
  function getSavedScore() {
    try {
      const data = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}');
      return data.score || 0;
    } catch (_err) { return 0; }
  }

  // -------- 캔버스 & 리사이즈 --------
  function resetRankSessionState() {
    rankRunToken = {};
    rankSessionId = null;
    rankVerifiedScore = null;
    rankSessionPromise = null;
    rankEventQueue = [];
    rankNextEventSeq = 1;
    rankFlushPromise = null;
    rankSyncFailed = false;
  }

  function toRankEventInteger(value) {
    const number = Number(value);
    return Number.isFinite(number) ? Math.floor(number) : null;
  }

  function normalizeRankScoreEvent(event) {
    if (!event || typeof event !== 'object') return null;
    const normalized = { type: String(event.type || 'merge') };
    if (event._delivery_id) normalized._delivery_id = event._delivery_id;
    ['created_tier', 'tier_created', 'tier', 'combo', 'delta', 'seq'].forEach((key) => {
      const value = toRankEventInteger(event[key]);
      if (value !== null) normalized[key] = value;
    });
    if (!Number.isFinite(normalized.delta) || normalized.delta <= 0) return null;
    if (Number.isFinite(normalized.seq) && normalized.seq < 1) delete normalized.seq;
    return normalized;
  }

  function getRankEventQueueSnapshot() {
    return rankEventQueue.map(normalizeRankScoreEvent).filter(Boolean);
  }

  function restoreRankEventQueue(events) {
    rankEventQueue = Array.isArray(events)
      ? events.map(normalizeRankScoreEvent).filter(Boolean)
      : [];
  }

  function canRestartRankSessionFromQueue() {
    if (!rankEventQueue.length) return false;
    const firstSeq = toRankEventInteger(rankEventQueue[0].seq);
    return firstSeq === 1;
  }

  async function createRankSession() {
    const token = rankRunToken;
    const res = await fetch(`${RANK_API_BASE}/score-sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({ game_id: GAME_ID }),
    });
    if (!res.ok) throw new Error('rank session HTTP ' + res.status);
    const data = await res.json();
    if (token !== rankRunToken) return null;
    if (!data || !data.session_id) throw new Error('rank session response invalid');
    rankSessionId = data.session_id;
    rankVerifiedScore = Number.isFinite(Number(data.score)) ? Number(data.score) : 0;
    markSaveDirty();
    return rankSessionId;
  }

  function ensureRankSession() {
    if (rankSessionId) return Promise.resolve(rankSessionId);
    if (!rankSessionPromise) {
      const token = rankRunToken;
      rankSessionPromise = createRankSession().catch((e) => { var __oc5, __oc6;
        (((__oc6 = (__oc5 = window.ArcherLabClientErrorReporter) === null || __oc5 === void 0 ? void 0 : __oc5.reportCodeException) === null || __oc6 === void 0 ? void 0 : __oc6.call(__oc5, e, { phase: 'rank-session' }, 'ranking_client_exception')));
        warn('rank session create failed:', e.message);
        return null;
      }).finally(() => {
        if (token === rankRunToken && !rankSessionId) rankSessionPromise = null;
      });
    }
    return rankSessionPromise;
  }

  function startRankSession() {
    resetRankSessionState();
    ensureRankSession();
  }

  function restoreRankSession(sessionId, restoredScore = 0, pendingEvents = [], nextEventSeq = 1) {
    resetRankSessionState();
    restoreRankEventQueue(pendingEvents);
    if (!sessionId && rankEventQueue.length && window.ArcherRanking) {
      const eventIds = new Set(rankEventQueue.map(event => event._delivery_id).filter(Boolean));
      const candidates = new Set(window.ArcherRanking.pending()
        .filter(entry => entry.gameId === GAME_ID && eventIds.has(entry.id)).map(entry => entry.sessionId));
      if (candidates.size === 1) sessionId = candidates.values().next().value;
    }
    const restoredNextSeq = toRankEventInteger(nextEventSeq);
    const highestQueuedSeq = rankEventQueue.reduce((max, event) => {
      const seq = toRankEventInteger(event.seq);
      return seq !== null ? Math.max(max, seq) : max;
    }, 0);
    rankNextEventSeq = Math.max(1, restoredNextSeq || 1, highestQueuedSeq + 1);
    if (sessionId) {
      rankSessionId = String(sessionId);
      rankSessionPromise = Promise.resolve(rankSessionId);
    } else if (restoredScore > 0 && rankEventQueue.length === 0) {
      rankSyncFailed = true;
    } else {
      ensureRankSession();
    }
    if (rankEventQueue.length > 0 && !rankSyncFailed) flushRankEvents();
  }

  function queueRankScoreEvent(event) { var __oc7;
    if (rankSyncFailed || !event) return;
    const normalized = normalizeRankScoreEvent(event);
    if (!normalized) return;
    if (!Number.isFinite(normalized.seq)) normalized.seq = rankNextEventSeq++;
    else rankNextEventSeq = Math.max(rankNextEventSeq, normalized.seq + 1);
    (((__oc7 = window.ArcherRanking) === null || __oc7 === void 0 ? void 0 : __oc7.track(GAME_ID, normalized, rankSessionId)));
    rankEventQueue.push(normalized);
    markSaveDirty();
    flushRankEvents();
  }

  async function flushRankEvents() {
    if (rankFlushPromise) return rankFlushPromise;
    const token = rankRunToken;
    rankFlushPromise = (async () => {
      if (rankSyncFailed) return false;
      const sessionId = await ensureRankSession();
      if (token !== rankRunToken) return false;
      if (!sessionId) throw new Error('rank session unavailable');
      while (rankEventQueue.length > 0) {
        const batch = rankEventQueue.slice(0, RANK_EVENT_BATCH_LIMIT);
        const res = await fetch(`${RANK_API_BASE}/score-events`, {
          method: 'POST',
          keepalive: true,
          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify({
            game_id: GAME_ID,
            session_id: sessionId,
            events: batch,
          }),
        });
        if (token !== rankRunToken) return false;
        if (!res.ok) {
          const text = await res.text().catch(() => '');
          const error = new Error('rank event HTTP ' + res.status + (text ? ' ' + text : ''));
          error.status = res.status;
          throw error;
        }
        const data = await res.json().catch(() => null);
        if (token !== rankRunToken) return false;
        if (!data || data.success !== true) throw new Error('rank event response invalid');
        if (Number.isFinite(Number(data.score))) rankVerifiedScore = Number(data.score);
        rankEventQueue.splice(0, batch.length);
        markSaveDirty();
      }
      return true;
    })().catch((e) => { var __oc8, __oc9;
      if (token !== rankRunToken) return false;
      if ((e.status === 404 || e.status === 410) && canRestartRankSessionFromQueue()) {
        rankSessionId = null;
        rankSessionPromise = null;
      } else if (e.status && e.status >= 400 && e.status < 500 && e.status !== 429) {
        rankSyncFailed = true;
      }
      (((__oc9 = (__oc8 = window.ArcherLabClientErrorReporter) === null || __oc8 === void 0 ? void 0 : __oc8.reportCodeException) === null || __oc9 === void 0 ? void 0 : __oc9.call(__oc8, e, { phase: 'rank-sync' }, 'ranking_client_exception')));
      warn('rank event sync failed:', e.message);
      return false;
    }).finally(() => {
      if (token === rankRunToken) rankFlushPromise = null;
    });
    return rankFlushPromise;
  }

  function setupCanvas() {
    canvas = $('canvas');
    nextCanvas = $('next-cat');
    if (!canvas || typeof canvas.getContext !== 'function' || !nextCanvas || typeof nextCanvas.getContext !== 'function') {
      err('required canvas elements missing');
      return false;
    }

    nextCtx = nextCanvas.getContext('2d');
    if (!nextCtx) {
      err('next-cat 2d context 획득 실패');
      return false;
    }

    const onAssetLoaded = () => {
      if (pixiRenderer && pixiRenderer.ready) pixiRenderer.refreshAssets();
    };
    fieldBgImage = new Image();
    fieldBgImage.addEventListener('load', onAssetLoaded, { once: true });
    fieldBgImage.src = 'assets/ui/cushion-field.webp';
    mergeParticleImage = new Image();
    mergeParticleImage.addEventListener('load', onAssetLoaded, { once: true });
    mergeParticleImage.src = imageAsset('assets/ui/merge-particles.png');
    mergeBurstImage = new Image();
    mergeBurstImage.addEventListener('load', onAssetLoaded, { once: true });
    mergeBurstImage.src = imageAsset('assets/ui/merge-burst-sheet-16.png');
    mergeFinalBurstImage = new Image();
    mergeFinalBurstImage.addEventListener('load', onAssetLoaded, { once: true });
    mergeFinalBurstImage.src = imageAsset('assets/ui/merge-burst-final-sheet-30.png');
    landingDustImage = new Image();
    landingDustImage.addEventListener('load', onAssetLoaded, { once: true });
    landingDustImage.src = imageAsset('assets/ui/landing-dust-sheet.png');

    resizeCanvas();
    window.addEventListener('resize', () => {
      scheduleFitGameLayout();
      resizeCanvas();
      drawNextPreview();
    });
    window.addEventListener('orientationchange', scheduleFitGameLayout);
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', scheduleFitGameLayout);
    }
    log('setupCanvas 완료');
    return true;
  }

  // PixiJS 8 WebGL 필드 렌더러 초기화 (실패 시 Canvas 2D 자동 폴백)
  async function initFieldRenderer() {
    if (usePixi && pixiRenderer && pixiRenderer.ready) {
      pixiRenderer.setAssetImages({
        fieldBg: fieldBgImage,
        mergeParticle: mergeParticleImage,
        mergeBurst: mergeBurstImage,
        mergeFinalBurst: mergeFinalBurstImage,
        landingDust: landingDustImage,
      });
      return true;
    }

    if (typeof window.CatTowerPixiRenderer === 'function' && window.PIXI) {
      try {
        const renderer = new window.CatTowerPixiRenderer(canvas, {
          width: FIELD_W,
          height: FIELD_H,
          dangerLine: DANGER_LINE,
          graceMs: GAME_OVER_GRACE_MS,
          tiers: TIERS,
        });
        await renderer.init();
        renderer.setAssetImages({
          fieldBg: fieldBgImage,
          mergeParticle: mergeParticleImage,
          mergeBurst: mergeBurstImage,
          mergeFinalBurst: mergeFinalBurstImage,
          landingDust: landingDustImage,
        });
        pixiRenderer = renderer;
        usePixi = true;
        canvas.dataset.renderer = 'pixi8';
        log('PixiJS 8 WebGL 렌더러 활성화');
        return true;
      } catch (e) {
        warn('PixiJS 8 초기화 실패 — Canvas 2D 폴백 전환:', e.message);
      }
    }

    usePixi = false;
    pixiRenderer = null;
    ctx = canvas.getContext('2d');
    if (!ctx) {
      err('canvas 2d context 획득 실패');
      return false;
    }
    canvas.dataset.renderer = 'canvas2d';
    resizeCanvas();
    return true;
  }

  function resizeCanvas() {
    dpr = window.devicePixelRatio || 1;
    if (usePixi && pixiRenderer && pixiRenderer.ready) {
      pixiRenderer.resize(Math.min(dpr, 2));
    } else if (ctx) {
      canvas.width = FIELD_W * dpr;
      canvas.height = FIELD_H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      fieldBgGradient = ctx.createLinearGradient(0, 0, 0, FIELD_H);
      fieldBgGradient.addColorStop(0, '#FBF4E8');
      fieldBgGradient.addColorStop(1, '#E3E8CE');
    }

    const ndpr = window.devicePixelRatio || 1;
    nextCanvas.width = 72 * ndpr;
    nextCanvas.height = 72 * ndpr;
    nextCtx.setTransform(ndpr, 0, 0, ndpr, 0, 0);
    log(`resizeCanvas dpr=${dpr} renderer=${usePixi ? 'pixi8' : 'canvas2d'}`);
  }

  // -------- 엔진 초기화 --------
  function initEngine() {
    log('initEngine: Matter 엔진/월드 생성');
    engine = Engine.create({
      gravity: { x: 0, y: 1, scale: 0.0012 },
      enableSleeping: false,
    });
    world = engine.world;

    const wallT = 60;
    World.add(world, [
      // 바닥
      Bodies.rectangle(FIELD_W / 2, FIELD_H + wallT / 2, FIELD_W + wallT * 2, wallT, {
        isStatic: true, label: 'wall',
        friction: 0.8, restitution: 0.02,
      }),
      // 좌벽
      Bodies.rectangle(-wallT / 2, FIELD_H / 2, wallT, FIELD_H * 2, {
        isStatic: true, label: 'wall',
      }),
      // 우벽
      Bodies.rectangle(FIELD_W + wallT / 2, FIELD_H / 2, wallT, FIELD_H * 2, {
        isStatic: true, label: 'wall',
      }),
    ]);

    Events.on(engine, 'collisionStart', handleCollision);
    // 접촉 유지 중에도 체크: 최초 접촉 시 merging 플래그로 스킵된 쌍이
    // 이후 정착 상태로 붙어있기만 하면 영원히 합쳐지지 않는 문제 방지
    Events.on(engine, 'collisionActive', handleCollision);
    // bonk(부딪힘)는 start에만: Active에서 쏘면 매 프레임 중첩 재생됨
    Events.on(engine, 'collisionStart', handleBonk);
    log('initEngine 완료: 벽/바닥 추가 + collisionStart/Active 핸들러 등록');
  }

  // -------- 고양이 생성/충돌/합성 --------
  function createCat(tierIdx, x, y, asStatic) {
    if (tierIdx < 0 || tierIdx >= TIERS.length) {
      err(`createCat: 잘못된 tierIdx=${tierIdx}`);
      return null;
    }
    if (!Number.isFinite(x) || !Number.isFinite(y)) {
      err(`createCat: NaN 좌표로 생성 시도 tier=${tierIdx} x=${x} y=${y}`);
      return null;
    }
    const tier = TIERS[tierIdx];
    // 반드시 dynamic으로 먼저 생성: Matter.js v0.20의 Body.setStatic은
    // _original 속성(mass/inertia 등)이 저장돼 있어야 static→dynamic 복구가 가능한데,
    // isStatic:true로 바로 생성하면 _original이 저장되지 않아 드롭 시 mass가 undefined가 되고
    // 이어지는 물리 스텝에서 position이 NaN으로 터진다.
    const body = Bodies.circle(x, y, tier.radius, {
      restitution: 0.08,
      friction: 0.55,
      frictionStatic: 0.6,
      frictionAir: 0.005,
      density: 0.0012 + tierIdx * 0.00015,
      slop: 0.03,
      label: 'cat',
    });
    body.cat = {
      tier: tierIdx,
      merging: false,
      spawnedAt: simNowMs,
      aboveSince: 0,
      popScale: 1,
      popVel: 0,
      squash: 0,
      squashVel: 0,
    };
    World.add(world, body);
    if (asStatic) Body.setStatic(body, true);
    log(`createCat tier=${tierIdx}(${tier.name}) pos=(${x.toFixed(1)}, ${y.toFixed(1)}) ${asStatic ? 'STATIC' : 'dynamic'}`);
    return body;
  }

  function randomBetween(min, max) {
    return min + Math.random() * (max - min);
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function prefersReducedMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function getCollisionPoint(pair) {
    const supports = pair.collision && pair.collision.supports;
    if (supports && supports.length) {
      const validSupports = supports.filter((p) => (
        p && Number.isFinite(p.x) && Number.isFinite(p.y)
      ));
      if (!validSupports.length) {
        return {
          x: (pair.bodyA.position.x + pair.bodyB.position.x) / 2,
          y: (pair.bodyA.position.y + pair.bodyB.position.y) / 2,
        };
      }
      const sum = validSupports.reduce((acc, p) => {
        acc.x += p.x;
        acc.y += p.y;
        return acc;
      }, { x: 0, y: 0 });
      return {
        x: sum.x / validSupports.length,
        y: sum.y / validSupports.length,
      };
    }
    return {
      x: (pair.bodyA.position.x + pair.bodyB.position.x) / 2,
      y: (pair.bodyA.position.y + pair.bodyB.position.y) / 2,
    };
  }

  function createLandingDustEffect(pair, intensity, tierIdx) {
    if (prefersReducedMotion()) return;
    const p = getCollisionPoint(pair);
    const tierScale = typeof tierIdx === 'number' ? tierIdx * 0.035 : 0;
    const tierColor = (typeof tierIdx === 'number' && TIERS[tierIdx] && TIERS[tierIdx].fill) || '#FFE0A3';
    landingDustEffects.push({
      x: clamp(p.x, 8, FIELD_W - 8),
      y: clamp(p.y, 12, FIELD_H - 4),
      age: 0,
      max: 16,
      scale: clamp(0.62 + intensity * 0.82 + tierScale, 0.72, 1.48),
      flip: Math.random() < 0.5 ? -1 : 1,
      intensity: intensity || 0,
      color: tierColor,
    });
    if (landingDustEffects.length > LANDING_DUST_MAX) landingDustEffects.shift();
  }

  function createMergeEffect(x, y, r, color, isFinal, tierIdx = 0, combo = 1) {
    const count = isFinal ? 32 : 16;
    const radiusScale = clamp(r / 55, 0.62, isFinal ? 1.85 : 1.45);
    const particleMin = (isFinal ? 15 : 9) * radiusScale;
    const particleMax = (isFinal ? 30 : 20) * radiusScale;
    const particles = [];
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i / count) + randomBetween(-0.18, 0.18);
      const finalFrame = isFinal ? 5 : (i % 5);
      particles.push({
        frame: finalFrame,
        angle,
        distance: randomBetween(r * 0.30, r * (isFinal ? 2.15 : 1.45)),
        size: randomBetween(particleMin, particleMax),
        spin: randomBetween(-1.8, 1.8),
        rot: randomBetween(-Math.PI, Math.PI),
        delay: randomBetween(0, 0.16),
      });
    }
    const accentColor = (TIERS[tierIdx] && TIERS[tierIdx].fill) || color;
    return {
      x, y, r, color,
      accentColor,
      tier: tierIdx,
      combo: combo || 1,
      age: 0,
      max: isFinal ? 64 : 34,
      isFinal,
      particles,
    };
  }

  function triggerShake(amount) {
    if (prefersReducedMotion()) return;
    screenShake = Math.max(screenShake, amount);
  }

  function spawnFloatingText(x, y, text, opts = {}) {
    if (prefersReducedMotion()) return;
    floatingTexts.push({
      x: clamp(x, 42, FIELD_W - 42),
      y: clamp(y, 28, FIELD_H - 24),
      text,
      subtext: opts.subtext || '',
      color: opts.color || '#FFF7DA',
      stroke: opts.stroke || '#4A2B16',
      size: opts.size || 16,
      age: 0,
      max: opts.max || 46,
    });
    if (floatingTexts.length > FLOATING_TEXT_MAX) floatingTexts.shift();
  }

  function spawnReleasePuff(x, y, r) {
    if (prefersReducedMotion()) return;
    releasePuffs.push({
      x,
      y,
      r: Math.max(12, r * 0.9),
      age: 0,
      max: 16,
    });
    if (releasePuffs.length > RELEASE_PUFF_MAX) releasePuffs.shift();
  }

  function spawnConfetti(x, y, count = 44) {
    if (prefersReducedMotion()) return;
    const colors = ['#FFD166', '#FF6B6B', '#6EC6FF', '#95E06C', '#F7A8D8', '#FFF3B0'];
    for (let i = 0; i < count; i++) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.5;
      const speed = randomBetween(2.2, 6.2);
      confettiParticles.push({
        x: clamp(x, 20, FIELD_W - 20),
        y: clamp(y, 20, FIELD_H - 20),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.4,
        w: randomBetween(5, 9),
        h: randomBetween(3, 5.5),
        rot: randomBetween(0, Math.PI * 2),
        vr: randomBetween(-0.24, 0.24),
        color: colors[i % colors.length],
        age: 0,
        max: randomBetween(54, 86),
      });
      if (confettiParticles.length > CONFETTI_MAX) confettiParticles.shift();
    }
  }

  function clearTransientEffects() {
    mergeEffects.length = 0;
    landingDustEffects.length = 0;
    floatingTexts.length = 0;
    releasePuffs.length = 0;
    confettiParticles.length = 0;
    screenShake = 0;
    fieldFlashAlpha = 0;
    comboHeat = 0;
  }

  function mergePair(a, b, now) {
    const tier = a.cat.tier;
    a.cat.merging = true;
    b.cat.merging = true;

    const midX = (a.position.x + b.position.x) / 2;
    const midY = (a.position.y + b.position.y) / 2;

    World.remove(world, a);
    World.remove(world, b);
    bonkCooldown.delete(a.id);
    bonkCooldown.delete(b.id);

    if (tier < TIERS.length - 1) {
      // 진화
      const next = createCat(tier + 1, midX, midY, false);
      if (!next) { err('merge: createCat가 null 반환 — tier 체인 손상'); return; }
      // 합성 직후는 살짝 튀어오르는 느낌 (위로 소폭 임펄스) + 탄성 팝
      Body.setVelocity(next, { x: 0, y: -0.8 });
      if (!prefersReducedMotion()) {
        next.cat.popScale = 0.56;
        next.cat.popVel = 0.24;
      }

      const mergeScore = TIERS[tier + 1].score;
      let scoreDelta = mergeScore;
      score += mergeScore;

      // 콤보 (0.7초 이내 연쇄 시 배수)
      if (now - lastMergeAt < 700) comboCount += 1;
      else comboCount = 1;
      lastMergeAt = now;
      if (comboCount >= 2) {
        const bonus = Math.floor(mergeScore * 0.25 * (comboCount - 1));
        scoreDelta += bonus;
        score += bonus;
        showComboFlash(comboCount);
        ((sound === null || sound === void 0 ? void 0 : sound.playCombo(comboCount)));
        log(`콤보! ${comboCount}연쇄 +${bonus}pt`);
      } else {
        ((sound === null || sound === void 0 ? void 0 : sound.playMerge(tier + 1)));
      }

      mergeEffects.push(createMergeEffect(midX, midY, TIERS[tier + 1].radius, '#FFB84D', false, tier + 1, comboCount));
      triggerShake(Math.min(7, 1.4 + tier * 0.55 + Math.max(0, comboCount - 1) * 1.1));
      if (comboCount >= 2) {
        comboHeat = Math.min(1, Math.max(comboHeat, 0.55 + (comboCount - 1) * 0.22));
        fieldFlashColor = '#FFE1A3';
        fieldFlashAlpha = Math.max(fieldFlashAlpha, 0.14);
      }
      const isLegendNow = tier + 1 === TIERS.length - 1 && !reachedFinal;
      spawnFloatingText(midX, midY - TIERS[tier + 1].radius * 0.45, `+${scoreDelta.toLocaleString()}${isLegendNow ? ' ★' : ''}`, {
        subtext: comboCount >= 2 ? `x${comboCount} COMBO!` : '',
        color: isLegendNow ? '#FFD95E' : (comboCount >= 2 ? '#FFE599' : '#FFF8E7'),
        size: Math.min(24, 15 + tier * 0.8 + (comboCount >= 2 ? 2 : 0)),
      });
      queueRankScoreEvent({ type: 'merge', created_tier: tier + 1, combo: comboCount, delta: scoreDelta });
      log(`merge tier ${tier}→${tier + 1}(${TIERS[tier + 1].name}) at (${midX.toFixed(1)}, ${midY.toFixed(1)}) score=${score}`);

      // 최종단계(사바나) 최초 달성 축하 — 1게임당 한 번만
      if (isLegendNow) {
        reachedFinal = true;
        showFlash(tt('flash.legend'), true);
        ((sound === null || sound === void 0 ? void 0 : sound.playLegend()));
        triggerShake(10);
        fieldFlashColor = '#FFD966';
        fieldFlashAlpha = 0.32;
        spawnConfetti(midX, midY, 48);
        log('사바나 최초 달성!');
      }
    } else {
      // 최종 단계 끼리 붙음 → 소멸 + 보너스
      const scoreDelta = TIERS[tier].score * 2;
      score += scoreDelta;
      mergeEffects.push(createMergeEffect(midX, midY, TIERS[tier].radius * 1.3, '#F2B43A', true, tier, comboCount));
      comboHeat = 1;
      triggerShake(10);
      fieldFlashColor = '#FFD966';
      fieldFlashAlpha = 0.32;
      spawnConfetti(midX, midY, 52);
      spawnFloatingText(midX, midY - TIERS[tier].radius * 0.3, `+${scoreDelta.toLocaleString()} ★`, {
        color: '#FFD95E',
        size: 25,
        max: 58,
      });
      queueRankScoreEvent({ type: 'final_merge', tier, delta: scoreDelta });
      ((sound === null || sound === void 0 ? void 0 : sound.playFinalMerge()));
      log(`최종단계 소멸 (tier ${tier}) +${TIERS[tier].score * 2}pt score=${score}`);
    }
    updateScoreUI();
    markSaveDirty();
  }

  function handleCollision(evt) {
    const now = performance.now();
    for (const pair of evt.pairs) {
      const a = pair.bodyA, b = pair.bodyB;
      if (a.label !== 'cat' || b.label !== 'cat') continue;
      if (!a.cat || !b.cat) continue;
      if (a.isStatic || b.isStatic) continue;
      if (a.cat.merging || b.cat.merging) continue;
      if (a.cat.tier !== b.cat.tier) continue;
      mergePair(a, b, now);
    }
  }

  // Matter.js의 collision 이벤트는 두 바디가 slop 이상 겹쳐야 발사된다.
  // 마찰로 천천히 미끄러져 들어와 "접촉 거리에 정착"하면 영원히 안 합쳐지는
  // 케이스가 발생 — 주기적으로 같은 tier 인접쌍을 직접 검사해서 강제 merge.
  function scanStuckMerges(bodiesSnapshot = null) {
    if (!world) return false;
    const now = performance.now();
    const cats = (bodiesSnapshot || Composite.allBodies(world)).filter(
      (b) => b.label === 'cat' && !b.isStatic && b.cat && !b.cat.merging
    );
    const byTier = new Map();
    let merged = false;
    for (const c of cats) {
      if (!byTier.has(c.cat.tier)) byTier.set(c.cat.tier, []);
      byTier.get(c.cat.tier).push(c);
    }
    for (const [tier, group] of byTier) {
      if (group.length < 2) continue;
      const threshold = TIERS[tier].radius * 2 + 1.0; // 접촉 + 1px slack
      const t2 = threshold * threshold;
      for (let i = 0; i < group.length; i++) {
        const a = group[i];
        if (a.cat.merging) continue;
        for (let j = i + 1; j < group.length; j++) {
          const b = group[j];
          if (b.cat.merging) continue;
          const dx = a.position.x - b.position.x;
          const dy = a.position.y - b.position.y;
          if (dx * dx + dy * dy < t2) {
            log(`stuck merge 감지 tier=${tier} dist=${Math.sqrt(dx * dx + dy * dy).toFixed(2)}`);
            mergePair(a, b, now);
            merged = true;
            break;
          }
        }
      }
    }
    return merged;
  }

  // merge 아닌 충돌(바닥/벽/다른 티어)에만 짧은 "톡" 재생
  function handleBonk(evt) { var __oc10, __oc11, __oc12, __oc13;
    if (gameOver) return;
    const now = performance.now();
    for (const pair of evt.pairs) {
      const a = pair.bodyA, b = pair.bodyB;
      const aIsCat = a.label === 'cat' && !a.isStatic && a.cat;
      const bIsCat = b.label === 'cat' && !b.isStatic && b.cat;
      if (!aIsCat && !bIsCat) continue;
      // 같은 티어 쌍은 merge로 처리됨 — bonk 스킵
      if (aIsCat && bIsCat && a.cat.tier === b.cat.tier) continue;
      // 드롭 직후는 drop 사운드와 겹침 방지
      if (aIsCat && now - a.cat.spawnedAt < BONK_DROP_GRACE_MS) continue;
      if (bIsCat && now - b.cat.spawnedAt < BONK_DROP_GRACE_MS) continue;

      const vax = (((__oc10 = a.velocity) === null || __oc10 === void 0 ? void 0 : __oc10.x)) || 0, vay = (((__oc11 = a.velocity) === null || __oc11 === void 0 ? void 0 : __oc11.y)) || 0;
      const vbx = (((__oc12 = b.velocity) === null || __oc12 === void 0 ? void 0 : __oc12.x)) || 0, vby = (((__oc13 = b.velocity) === null || __oc13 === void 0 ? void 0 : __oc13.y)) || 0;
      const dvx = vax - vbx, dvy = vay - vby;
      const speed = Math.sqrt(dvx * dvx + dvy * dvy);
      if (speed < BONK_TRIGGER_SPEED) continue;

      const keyA = aIsCat ? a.id : -1;
      const keyB = bIsCat ? b.id : -1;
      const lastA = keyA >= 0 ? (bonkCooldown.get(keyA) || 0) : 0;
      const lastB = keyB >= 0 ? (bonkCooldown.get(keyB) || 0) : 0;
      if (now - lastA < BONK_COOLDOWN_MS && now - lastB < BONK_COOLDOWN_MS) continue;
      if (keyA >= 0) bonkCooldown.set(keyA, now);
      if (keyB >= 0) bonkCooldown.set(keyB, now);

      // 1.35 ~ 10.35 -> 0.2 ~ 1.0
      const intensity = Math.min(1, (speed - BONK_TRIGGER_SPEED) / 9 + 0.2);
      const tier = aIsCat ? a.cat.tier : b.cat.tier;
      if (!prefersReducedMotion()) {
        const squashImpulse = -clamp(intensity * 0.16, 0.04, 0.16);
        if (aIsCat && a.cat) a.cat.squashVel = squashImpulse;
        if (bIsCat && b.cat) b.cat.squashVel = squashImpulse;
      }
      createLandingDustEffect(pair, intensity, tier);
      ((sound === null || sound === void 0 ? void 0 : sound.playBonk(intensity, tier)));
    }
  }

  function pruneBonkCooldown(bodiesSnapshot = null) {
    if (!world || bonkCooldown.size === 0) return;
    const activeCatIds = new Set(
      (bodiesSnapshot || Composite.allBodies(world))
        .filter((b) => b.label === 'cat' && b.cat)
        .map((b) => b.id)
    );
    for (const id of bonkCooldown.keys()) {
      if (!activeCatIds.has(id)) bonkCooldown.delete(id);
    }
  }

  function showComboFlash(n) {
    showFlash(tt('flash.combo', { n }), false);
  }

  function showFlash(text, isLegend) {
    const el = $('combo-flash');
    if (!el) return;
    el.textContent = text;
    el.classList.remove('pop', 'legend');
    if (isLegend) el.classList.add('legend');
    // reflow
    void el.offsetWidth;
    el.classList.add('pop');
  }

  function catLabel(tierIdx) {
    if (typeof tierIdx !== 'number') return '';
    return `${tierIdx + 1}. ${tt('cat.' + tierIdx)}`;
  }

  function updateCurrentCatLabel(tierIdx) {
    const el = $('current-cat-name');
    if (!el) return;
    if (typeof tierIdx !== 'number') {
      el.textContent = '';
      el.classList.add('hidden');
      return;
    }
    el.textContent = `${tt('hud.current')}: ${catLabel(tierIdx)}`;
    el.classList.remove('hidden');
  }

  function updateNextCatLabel() {
    const el = $('next-cat-name');
    if (!el) return;
    el.textContent = (typeof nextTier === 'number') ? catLabel(nextTier) : '';
  }

  // -------- 스폰 로직 --------
  function pickNextTier() {
    // 가중치: 원작 수박게임처럼 균등 분포 (5종 각 ~20%)
    const weights = [20, 20, 20, 20, 20];
    const total = weights.reduce((s, w) => s + w, 0);
    let r = Math.random() * total;
    for (let i = 0; i <= MAX_SPAWN_TIER; i++) {
      r -= weights[i];
      if (r <= 0) return i;
    }
    return 0;
  }

  function spawnCurrent() {
    if (gameOver) { log('spawnCurrent skip: gameOver'); return; }
    if (nextTier == null) nextTier = pickNextTier();
    const tier = nextTier;
    const r = TIERS[tier].radius;
    const x = Math.min(FIELD_W - r, Math.max(r, pointerX));
    currentCat = createCat(tier, x, SPAWN_Y, true);
    if (!currentCat) { err('spawnCurrent: currentCat 생성 실패'); return; }
    updateCurrentCatLabel(tier);
    nextTier = pickNextTier();
    drawNextPreview();
    log(`spawnCurrent tier=${tier}(${TIERS[tier].name}) next=${nextTier}`);
  }

  function spawnCircleHitsCat(tier, x) { var __oc14, __oc15;
    const radius = TIERS[tier].radius;
    const bodies = Composite.allBodies(world).filter(b => b.label === 'cat' && !b.isStatic);
    for (const body of bodies) {
      const other = (((__oc15 = TIERS[(__oc14 = body.cat) === null || __oc14 === void 0 ? void 0 : __oc14.tier]) === null || __oc15 === void 0 ? void 0 : __oc15.radius)) || body.circleRadius || 0;
      const dx = body.position.x - x;
      const dy = body.position.y - SPAWN_Y;
      const reach = radius + other;
      if (dx * dx + dy * dy < reach * reach) return true;
    }
    return false;
  }

  // 드롭 직후 저장을 이어서 열면 다음 고양이가 아직 안 내려온 고양이 안에 생긴다.
  // 스폰 원이 비울 때까지 기다렸다가, 800ms가 지나도 비지 않으면 그대로 꺼낸다.
  function spawnCurrentWhenClear() {
    const started = performance.now();
    const attempt = () => {
      dropCooldownTimeoutId = null;
      if (!running || gameOver || currentCat) {
        dropCooldown = false;
        return;
      }
      if (nextTier == null) nextTier = pickNextTier();
      const radius = TIERS[nextTier].radius;
      const x = Math.min(FIELD_W - radius, Math.max(radius, pointerX));
      if (spawnCircleHitsCat(nextTier, x) && performance.now() - started < 800) {
        dropCooldown = true;
        dropCooldownTimeoutId = setTimeout(attempt, 50);
        return;
      }
      dropCooldown = false;
      spawnCurrent();
    };
    dropCooldown = true;
    if (dropCooldownTimeoutId) clearTimeout(dropCooldownTimeoutId);
    attempt();
  }

  function dropCurrent() {
    if (!currentCat) { log('dropCurrent skip: currentCat 없음'); return; }
    if (dropCooldown) { log('dropCurrent skip: cooldown'); return; }
    if (gameOver) { log('dropCurrent skip: gameOver'); return; }
    const tier = currentCat.cat.tier;
    const pos = { x: currentCat.position.x, y: currentCat.position.y };
    Body.setStatic(currentCat, false);
    // 복구가 정상인지 즉시 검증 (Matter.js v0.20 setStatic 회귀 조기 감지)
    if (!Number.isFinite(currentCat.mass) || currentCat.inverseMass === 0) {
      err(`dropCurrent: setStatic(false) 후 mass 이상 mass=${currentCat.mass} invMass=${currentCat.inverseMass} — _original이 누락됐을 가능성 (createCat 수정 회귀?)`);
    }
    currentCat.cat.spawnedAt = simNowMs;
    if (!prefersReducedMotion()) {
      currentCat.cat.squash = 0.14;
      currentCat.cat.squashVel = -0.02;
    }
    spawnReleasePuff(pos.x, pos.y, TIERS[tier].radius);
    ((sound === null || sound === void 0 ? void 0 : sound.playDrop(tier)));
    markSaveDirty();
    log(`dropCurrent tier=${tier} at (${pos.x.toFixed(1)}, ${pos.y.toFixed(1)})`);
    currentCat = null;
    updateCurrentCatLabel(null);
    dropCooldown = true;
    if (dropCooldownTimeoutId) clearTimeout(dropCooldownTimeoutId);
    dropCooldownTimeoutId = setTimeout(() => {
      dropCooldownTimeoutId = null;
      dropCooldown = false;
      // running 체크 추가: 메뉴 이탈 후 stray 고양이 생성 방지
      if (running && !gameOver) spawnCurrent();
    }, DROP_COOLDOWN_MS);
  }

  // -------- 입력 --------
  let activePointerId = null;
  function setupInput() {
    const onPointer = (e) => {
      if (!running || gameOver) return;
      const rect = canvas.getBoundingClientRect();
      if (!rect.width) return;
      const xInCss = (e.clientX - rect.left);
      const scale = FIELD_W / rect.width;
      pointerX = Math.max(0, Math.min(FIELD_W, xInCss * scale));
      if (currentCat && currentCat.isStatic) {
        const r = TIERS[currentCat.cat.tier].radius;
        Body.setPosition(currentCat, {
          x: Math.max(r, Math.min(FIELD_W - r, pointerX)),
          y: SPAWN_Y,
        });
      }
    };
    canvas.addEventListener('pointerdown', (e) => {
      if (!running || gameOver) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (pointerActive && activePointerId !== null && activePointerId !== e.pointerId) return;
      pointerActive = true;
      activePointerId = e.pointerId;
      try { canvas.setPointerCapture(e.pointerId); } catch (_err) {}
      onPointer(e);
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!running || gameOver) return;
      if (pointerActive) {
        if (activePointerId !== null && e.pointerId !== activePointerId) return;
      } else if (e.pointerType !== 'mouse') {
        return;
      }
      onPointer(e);
    });
    // 마우스도 움직임 추적 (탭 아니어도)
    canvas.addEventListener('mousemove', (e) => { if (running && !gameOver) onPointer(e); });
    canvas.addEventListener('pointerup', (e) => {
      if (!running || gameOver) return;
      if (!pointerActive || (activePointerId !== null && e.pointerId !== activePointerId)) return;
      onPointer(e);
      pointerActive = false;
      activePointerId = null;
      try { canvas.releasePointerCapture(e.pointerId); } catch (_err) {}
      dropCurrent();
    });
    canvas.addEventListener('pointercancel', (e) => {
      if (activePointerId !== null && e.pointerId !== activePointerId) return;
      pointerActive = false;
      activePointerId = null;
    });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  // -------- 게임 오버 판정 --------
  function checkGameOver(bodiesSnapshot = null) {
    if (gameOver) return false;
    const now = simNowMs;
    const bodies = bodiesSnapshot || Composite.allBodies(world);
    let changed = false;
    let anyDanger = false;
    for (const b of bodies) {
      if (b.label !== 'cat' || b.isStatic || !b.cat) continue;
      if (now - b.cat.spawnedAt < POST_DROP_GRACE_MS) continue;
      // 캔버스를 벗어난 바디(물리 이탈) 감지
      if (b.position.y > FIELD_H + 200 || b.position.x < -100 || b.position.x > FIELD_W + 100) {
        warn(`off-canvas 바디 tier=${b.cat.tier} pos=(${b.position.x.toFixed(1)}, ${b.position.y.toFixed(1)}) — 제거`);
        World.remove(world, b);
        bonkCooldown.delete(b.id);
        changed = true;
        continue;
      }
      const r = TIERS[b.cat.tier].radius;
      const top = b.position.y - r;
      if (top < DANGER_LINE) {
        anyDanger = true;
        if (!b.cat.aboveSince) {
          b.cat.aboveSince = now;
          log(`danger 진입 tier=${b.cat.tier} top=${top.toFixed(1)} (DANGER_LINE=${DANGER_LINE})`);
        }
        if (now - b.cat.aboveSince > GAME_OVER_GRACE_MS) {
          triggerGameOver();
          return true;
        }
      } else {
        b.cat.aboveSince = 0;
      }
    }
    setDangerActive(anyDanger);
    return changed;
  }

  function triggerGameOver() {
    const isNew = score > bestScore;
    log(`triggerGameOver score=${score} best=${bestScore} newRecord=${isNew}`);
    gameOver = true;
    running = false;
    setDangerActive(false);
    updateCurrentCatLabel(null);
    if (dropCooldownTimeoutId) { clearTimeout(dropCooldownTimeoutId); dropCooldownTimeoutId = null; }
    clearSave();
    if (isNew) { bestScore = score; saveBest(bestScore); }
    $('final-score').textContent = score.toLocaleString();
    flushRankEvents();
    const nr = $('new-record');
    if (isNew) nr.classList.remove('hidden'); else nr.classList.add('hidden');
    resetRankSubmit();
    show(modals.gameover);
    ((sound === null || sound === void 0 ? void 0 : sound.playGameOver()));
    if (isNew) {
      if (newRecordTimeoutId) clearTimeout(newRecordTimeoutId);
      newRecordTimeoutId = setTimeout(() => {
        newRecordTimeoutId = null;
        if (sound && typeof sound.stopAll === 'function') sound.stopAll();
        ((sound === null || sound === void 0 ? void 0 : sound.playNewRecord()));
      }, 1600);
    }
  }

  function drawFallbackParticle(frame, size, color) {
    ctx.save();
    ctx.fillStyle = frame === 3 ? '#FF8FA3' : color;
    ctx.strokeStyle = 'rgba(58, 41, 32, 0.70)';
    ctx.lineWidth = Math.max(1.2, size * 0.09);
    if (frame === 1 || frame === 5) {
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const r = (i % 2 === 0) ? size * 0.50 : size * 0.20;
        const a = -Math.PI / 2 + i * Math.PI / 5;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.35, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawMergeParticle(frame, x, y, size, rotation, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rotation);
    ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
    if (mergeParticleImage && mergeParticleImage.complete && mergeParticleImage.naturalWidth > 0) {
      ctx.drawImage(
        mergeParticleImage,
        frame * MERGE_PARTICLE_CELL, 0, MERGE_PARTICLE_CELL, MERGE_PARTICLE_CELL,
        -size / 2, -size / 2, size, size
      );
    } else {
      drawFallbackParticle(frame, size, '#FFB84D');
    }
    ctx.restore();
  }

  function drawMergeBurst(effect, t) {
    const useFinalSheet = effect.isFinal
      && mergeFinalBurstImage
      && mergeFinalBurstImage.complete
      && mergeFinalBurstImage.naturalWidth > 0;
    const burstImage = useFinalSheet ? mergeFinalBurstImage : mergeBurstImage;
    if (!burstImage || !burstImage.complete || burstImage.naturalWidth <= 0) return;
    const frameCount = useFinalSheet ? MERGE_FINAL_BURST_FRAMES : MERGE_BURST_FRAMES;
    const frame = Math.min(frameCount - 1, Math.floor(t * frameCount));
    const baseSize = effect.isFinal
      ? clamp(effect.r * 2.18 + 46, 172, 326)
      : clamp(effect.r * 2.28 + 24, 68, 232);
    const pulse = 0.92 + Math.sin(Math.min(1, t) * Math.PI) * (effect.isFinal ? 0.18 : 0.14);
    const fadeStart = effect.isFinal ? 0.80 : 0.72;
    const lateFade = t < fadeStart ? 1 : Math.max(0, 1 - (t - fadeStart) / (1 - fadeStart));
    const size = baseSize * pulse;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, lateFade * (effect.isFinal ? 0.96 : 0.88)));
    ctx.drawImage(
      burstImage,
      frame * MERGE_BURST_CELL, 0, MERGE_BURST_CELL, MERGE_BURST_CELL,
      effect.x - size / 2, effect.y - size / 2, size, size
    );
    ctx.restore();
  }

  // -------- 렌더링 --------
  function drawFallbackLandingDust(effect, t) {
    const fade = 1 - t;
    const spread = effect.scale * (0.84 + t * 0.42);
    ctx.save();
    ctx.globalAlpha = 0.55 * fade;
    ctx.fillStyle = '#E0A55D';
    ctx.beginPath();
    ctx.ellipse(effect.x - 14 * spread, effect.y - 2, 10 * spread, 5 * spread, 0, 0, Math.PI * 2);
    ctx.ellipse(effect.x + 1 * spread, effect.y - 5, 14 * spread, 7 * spread, 0, 0, Math.PI * 2);
    ctx.ellipse(effect.x + 16 * spread, effect.y - 2, 9 * spread, 5 * spread, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.38 * fade;
    ctx.fillStyle = '#FFF0C8';
    ctx.beginPath();
    ctx.ellipse(effect.x - 6 * spread, effect.y - 7, 11 * spread, 5 * spread, 0, 0, Math.PI * 2);
    ctx.ellipse(effect.x + 10 * spread, effect.y - 7, 10 * spread, 5 * spread, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawLandingDustEffect(effect) {
    const t = clamp(effect.age / effect.max, 0, 1);
    if (!landingDustImage || !landingDustImage.complete || landingDustImage.naturalWidth <= 0) {
      drawFallbackLandingDust(effect, t);
      return;
    }
    const frame = Math.min(LANDING_DUST_FRAMES - 1, Math.floor(t * LANDING_DUST_FRAMES));
    const size = LANDING_DUST_CELL * effect.scale * (0.9 + t * 0.12);
    ctx.save();
    ctx.translate(effect.x, effect.y);
    ctx.scale(effect.flip, 1);
    ctx.globalAlpha = Math.max(0, Math.min(1, (1 - t) * 0.78));
    ctx.drawImage(
      landingDustImage,
      frame * LANDING_DUST_CELL, 0, LANDING_DUST_CELL, LANDING_DUST_CELL,
      -size / 2, -size * 0.72, size, size
    );
    ctx.restore();
  }

  function stepVisualEffects(bodies, frameStep, reduced) {
    let shakeX = 0;
    let shakeY = 0;
    if (screenShake > 0.2 && !reduced) {
      shakeX = (Math.random() - 0.5) * screenShake * 2;
      shakeY = (Math.random() - 0.5) * screenShake * 2;
      screenShake *= Math.pow(0.82, frameStep);
    } else {
      screenShake = 0;
    }

    let aimGuide = null;
    if (currentCat && currentCat.isStatic && currentCat.cat) {
      const dropX = currentCat.position.x;
      const dropR = TIERS[currentCat.cat.tier].radius;
      let landY = FIELD_H - dropR;
      for (const b of bodies) {
        if (b === currentCat || b.label !== 'cat' || b.isStatic || !b.cat) continue;
        const otherR = TIERS[b.cat.tier].radius;
        const dx = Math.abs(b.position.x - dropX);
        const reach = dropR + otherR;
        if (dx < reach) {
          const hitY = b.position.y - Math.sqrt(Math.max(0, reach * reach - dx * dx));
          if (hitY > currentCat.position.y && hitY < landY) landY = hitY;
        }
      }
      aimGuide = { dropX, catY: currentCat.position.y, dropR, landY };
    }

    for (let i = releasePuffs.length - 1; i >= 0; i--) {
      releasePuffs[i].age += frameStep;
      if (releasePuffs[i].age >= releasePuffs[i].max) releasePuffs.splice(i, 1);
    }
    for (let i = landingDustEffects.length - 1; i >= 0; i--) {
      landingDustEffects[i].age += frameStep;
      if (landingDustEffects[i].age >= landingDustEffects[i].max) landingDustEffects.splice(i, 1);
    }

    const cats = [];
    for (const b of bodies) {
      if (b.label !== 'cat' || !b.cat) continue;
      let sx = 1;
      let sy = 1;
      if (!reduced) {
        b.cat.popVel = ((b.cat.popVel || 0) + (1 - (b.cat.popScale ?? 1)) * 0.24 * frameStep) * Math.pow(0.74, frameStep);
        b.cat.popScale = clamp((b.cat.popScale ?? 1) + b.cat.popVel * frameStep, 0.45, 1.32);
        b.cat.squashVel = ((b.cat.squashVel || 0) - (b.cat.squash || 0) * 0.22 * frameStep) * Math.pow(0.76, frameStep);
        b.cat.squash = clamp((b.cat.squash || 0) + b.cat.squashVel * frameStep, -0.22, 0.22);
        const scaleY = clamp(1 + b.cat.squash, 0.80, 1.22);
        sx = b.cat.popScale / Math.sqrt(scaleY);
        sy = b.cat.popScale * scaleY;
      }
      cats.push({
        id: b.id,
        tier: b.cat.tier,
        x: b.position.x,
        y: b.position.y,
        vx: b.velocity ? b.velocity.x : 0,
        vy: b.velocity ? b.velocity.y : 0,
        isStatic: !!b.isStatic,
        angle: b.angle,
        sx,
        sy,
        aboveSince: b.cat.aboveSince,
      });
    }

    for (let i = mergeEffects.length - 1; i >= 0; i--) {
      mergeEffects[i].age += frameStep;
      if (mergeEffects[i].age >= mergeEffects[i].max) mergeEffects.splice(i, 1);
    }

    for (let i = confettiParticles.length - 1; i >= 0; i--) {
      const c = confettiParticles[i];
      c.age += frameStep;
      if (c.age >= c.max) { confettiParticles.splice(i, 1); continue; }
      c.vx *= Math.pow(0.985, frameStep);
      c.vy = (c.vy + 0.14 * frameStep) * Math.pow(0.985, frameStep);
      c.x += c.vx * frameStep;
      c.y += c.vy * frameStep;
      c.rot += c.vr * frameStep;
    }

    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      floatingTexts[i].age += frameStep;
      if (floatingTexts[i].age >= floatingTexts[i].max) floatingTexts.splice(i, 1);
    }

    const flashAlpha = (fieldFlashAlpha > 0.005 && !reduced) ? fieldFlashAlpha : 0;
    if (flashAlpha > 0) fieldFlashAlpha = Math.max(0, fieldFlashAlpha - 0.018 * frameStep);
    else fieldFlashAlpha = 0;

    if (!reduced && comboHeat > 0) {
      comboHeat = Math.max(0, comboHeat - 0.014 * frameStep);
    } else if (reduced) {
      comboHeat = 0;
    }

    return {
      shakeX,
      shakeY,
      frameStep,
      comboHeat,
      dangerActive,
      dangerPulse: dangerActive ? (0.65 + Math.sin(performance.now() * 0.012) * 0.35) : 0,
      aimGuide,
      releasePuffs,
      landingDustEffects,
      cats,
      mergeEffects,
      confettiParticles,
      floatingTexts,
      fieldFlashAlpha: flashAlpha,
      fieldFlashColor,
      simNowMs,
      nowMs: performance.now(),
      reduced,
    };
  }

  function render(bodiesSnapshot = null, frameStep = 1) {
    const reduced = prefersReducedMotion();
    const bodies = bodiesSnapshot || Composite.allBodies(world);
    const frameState = stepVisualEffects(bodies, frameStep, reduced);

    if (usePixi && pixiRenderer && pixiRenderer.ready) {
      pixiRenderer.render(frameState);
      return;
    }
    if (!ctx) return;

    const { shakeX, shakeY, dangerPulse, aimGuide, cats } = frameState;

    // 배경 — 은은한 베이지 + 경계선
    ctx.save();
    ctx.clearRect(0, 0, FIELD_W, FIELD_H);
    ctx.translate(shakeX, shakeY);
    ctx.fillStyle = fieldBgGradient || '#F5F0DF';
    ctx.fillRect(-12, -12, FIELD_W + 24, FIELD_H + 24);
    if (fieldBgImage && fieldBgImage.complete && fieldBgImage.naturalWidth > 0) {
      const iw = fieldBgImage.naturalWidth;
      const ih = fieldBgImage.naturalHeight;
      const scale = Math.max(FIELD_W / iw, FIELD_H / ih);
      const sw = FIELD_W / scale;
      const sh = FIELD_H / scale;
      ctx.save();
      ctx.globalAlpha = 0.16;
      ctx.drawImage(fieldBgImage, (iw - sw) / 2, (ih - sh) / 2, sw, sh, 0, 0, FIELD_W, FIELD_H);
      ctx.restore();
    }

    // 위험선
    if (dangerActive) {
      ctx.save();
      const dangerWash = ctx.createLinearGradient(0, 0, 0, DANGER_LINE + 36);
      dangerWash.addColorStop(0, `rgba(232, 90, 79, ${0.10 + dangerPulse * 0.05})`);
      dangerWash.addColorStop(1, 'rgba(232, 90, 79, 0)');
      ctx.fillStyle = dangerWash;
      ctx.fillRect(0, 0, FIELD_W, DANGER_LINE + 36);
      ctx.restore();
    }

    ctx.save();
    ctx.strokeStyle = dangerActive
      ? `rgba(232, 90, 79, ${0.70 + dangerPulse * 0.25})`
      : 'rgba(232, 90, 79, 0.55)';
    ctx.setLineDash(dangerActive ? [10, 5] : [9, 7]);
    ctx.lineWidth = dangerActive ? 2.5 : 2;
    ctx.beginPath();
    ctx.moveTo(6, DANGER_LINE);
    ctx.lineTo(FIELD_W - 6, DANGER_LINE);
    ctx.stroke();
    ctx.restore();

    // 벽/바닥 라인 (내부 아트)
    ctx.strokeStyle = 'rgba(58, 41, 32, 0.12)';
    ctx.lineWidth = 3;
    ctx.strokeRect(1.5, 1.5, FIELD_W - 3, FIELD_H - 3);

    // 드롭 조준 가이드라인 & 예상 착지 링
    if (aimGuide) {
      const { dropX, catY, dropR, landY } = aimGuide;
      const lineStart = catY + dropR * 0.72;
      if (landY > lineStart + 6) {
        ctx.save();
        const guideGrad = ctx.createLinearGradient(0, lineStart, 0, landY);
        guideGrad.addColorStop(0, 'rgba(195, 130, 70, 0.42)');
        guideGrad.addColorStop(1, 'rgba(195, 130, 70, 0.10)');
        ctx.strokeStyle = guideGrad;
        ctx.setLineDash([5, 6]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(dropX, lineStart);
        ctx.lineTo(dropX, landY);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = 'rgba(218, 148, 72, 0.18)';
        ctx.beginPath();
        ctx.ellipse(dropX, landY, Math.max(8, dropR * 0.45), 4, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      if (!reduced) {
        const haloPulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.006);
        ctx.save();
        ctx.strokeStyle = `rgba(242, 180, 58, ${0.22 + haloPulse * 0.18})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(dropX, catY, dropR + 4 + haloPulse * 2, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 드롭 해제 에어 링
    for (const p of releasePuffs) {
      const t = p.age / p.max;
      ctx.save();
      ctx.globalAlpha = (1 - t) * 0.45;
      ctx.strokeStyle = '#E8A85B';
      ctx.lineWidth = 2.2 * (1 - t * 0.5);
      ctx.beginPath();
      ctx.ellipse(p.x, p.y - t * 6, p.r * (0.7 + t * 0.65), p.r * 0.38 * (1 + t * 0.4), 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    for (const e of landingDustEffects) {
      drawLandingDustEffect(e);
    }

    // 고양이 (탄성 스쿼시/스트레치 + 팝 스케일 + 위험 고양이 경고 링)
    for (const c of cats) {
      const r = TIERS[c.tier].radius;
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.scale(c.sx, c.sy);
      CatAssets.drawCat(ctx, c.tier, 0, 0, c.angle, r);
      ctx.restore();

      if (c.aboveSince > 0) {
        const ratio = clamp((simNowMs - c.aboveSince) / GAME_OVER_GRACE_MS, 0, 1);
        const warnPulse = 0.55 + 0.45 * Math.sin(performance.now() * 0.018);
        ctx.save();
        ctx.strokeStyle = `rgba(232, 70, 62, ${0.42 + warnPulse * 0.42})`;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(c.x, c.y, r + 4, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#FF4D4D';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(c.x, c.y, r + 4, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * ratio);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 합성 이펙트
    for (const e of mergeEffects) {
      const t = e.age / e.max;
      const ease = 1 - Math.pow(1 - t, 2);
      const alpha = 1 - t;

      ctx.save();
      const bloomR = e.r * (1.1 + ease * (e.isFinal ? 1.8 : 1.25));
      const bloom = ctx.createRadialGradient(e.x, e.y, 0, e.x, e.y, bloomR);
      bloom.addColorStop(0, `rgba(255, 245, 200, ${alpha * (e.isFinal ? 0.55 : 0.36)})`);
      bloom.addColorStop(0.55, `rgba(255, 194, 92, ${alpha * (e.isFinal ? 0.28 : 0.16)})`);
      bloom.addColorStop(1, 'rgba(255, 184, 77, 0)');
      ctx.fillStyle = bloom;
      ctx.beginPath();
      ctx.arc(e.x, e.y, bloomR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      drawMergeBurst(e, t);
      ctx.save();
      ctx.globalAlpha = alpha * (e.isFinal ? 0.78 : 0.62);
      ctx.strokeStyle = e.isFinal ? '#F2B43A' : e.color;
      ctx.lineWidth = e.isFinal ? 4 + (1 - t) * 3 : 3 + (1 - t) * 2;
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r * (0.74 + ease * (e.isFinal ? 1.45 : 1.05)), 0, Math.PI * 2);
      ctx.stroke();
      if (t < 0.75) {
        const innerT = t / 0.75;
        ctx.globalAlpha = (1 - innerT) * 0.55;
        ctx.strokeStyle = '#FFFDF2';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r * (0.45 + innerT * 0.95), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      for (const p of e.particles || []) {
        const localT = Math.max(0, Math.min(1, (t - p.delay) / (1 - p.delay)));
        if (localT <= 0) continue;
        const particleEase = 1 - Math.pow(1 - localT, 2);
        const wobble = Math.sin(localT * Math.PI) * (e.isFinal ? 8 : 5);
        const dist = p.distance * particleEase;
        const px = e.x + Math.cos(p.angle) * dist + Math.cos(p.angle + Math.PI / 2) * wobble;
        const py = e.y + Math.sin(p.angle) * dist + Math.sin(p.angle + Math.PI / 2) * wobble - e.r * 0.12 * localT;
        const size = p.size * (0.72 + Math.sin(localT * Math.PI) * 0.36);
        drawMergeParticle(p.frame, px, py, size, p.rot + p.spin * localT, alpha * (1 - p.delay * 0.5));
      }
    }

    // 사바나/콤보 축하 컨페티
    for (const c of confettiParticles) {
      const alpha = Math.min(1, (c.max - c.age) / 18);
      ctx.save();
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rot);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = c.color;
      ctx.fillRect(-c.w / 2, -c.h / 2, c.w, c.h);
      ctx.restore();
    }

    // 플로팅 점수 & 콤보 팝업
    for (const f of floatingTexts) {
      const t = f.age / f.max;
      const pop = t < 0.18 ? (0.65 + (t / 0.18) * 0.50) : (t < 0.34 ? (1.15 - ((t - 0.18) / 0.16) * 0.15) : 1);
      const alpha = t < 0.65 ? 1 : Math.max(0, 1 - (t - 0.65) / 0.35);
      const lift = (1 - Math.pow(1 - t, 2)) * 34;
      ctx.save();
      ctx.translate(f.x, f.y - lift);
      ctx.scale(pop, pop);
      ctx.globalAlpha = alpha;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `800 ${Math.round(f.size)}px Pretendard, sans-serif`;
      ctx.lineWidth = 4;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = f.stroke;
      ctx.strokeText(f.text, 0, 0);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, 0, 0);
      if (f.subtext) {
        ctx.font = '800 12px Pretendard, sans-serif';
        ctx.lineWidth = 3.5;
        ctx.strokeText(f.subtext, 0, -Math.round(f.size * 0.95));
        ctx.fillStyle = '#FF9F43';
        ctx.fillText(f.subtext, 0, -Math.round(f.size * 0.95));
      }
      ctx.restore();
    }

    // 필드 플래시
    if (frameState.fieldFlashAlpha > 0.005) {
      ctx.save();
      ctx.globalAlpha = frameState.fieldFlashAlpha;
      ctx.fillStyle = frameState.fieldFlashColor;
      ctx.fillRect(-12, -12, FIELD_W + 24, FIELD_H + 24);
      ctx.restore();
    }

    ctx.restore();
  }

  function drawNextPreview() {
    nextCtx.clearRect(0, 0, 72, 72);
    updateNextCatLabel();
    if (nextTier == null) return;
    const r = Math.min(24, TIERS[nextTier].radius);
    CatAssets.drawCat(nextCtx, nextTier, 36, 36, 0, r);
  }

  function updateScoreUI() {
    $('score').textContent = score.toLocaleString();
  }

  // -------- 메인 루프 --------
  let lastTs = 0;
  let simNowMs = 0;
  let loopToken = 0; // 중복 RAF 체인 방지: restart 시 이전 루프를 무효화
  let _frameCount = 0;
  let _lastFpsAt = 0;
  let _framesSinceFps = 0;
  let _stuckAccMs = 0;
  let _assertAccMs = 0;
  let _saveAccMs = 0;

  function makeTick(myToken) {
    return function tick(ts) {
      if (!running || myToken !== loopToken) {
        if (myToken !== loopToken) log(`loop #${myToken} 종료 (현재 활성=${loopToken})`);
        return;
      }
      try {
        const rawDt = lastTs ? (ts - lastTs) : 16.666;
        if (rawDt > 50) warn(`프레임 지연 감지 dt=${rawDt.toFixed(1)}ms (탭 백그라운드?)`);
        const dt = Math.min(16.666, Math.max(0, rawDt));
        simNowMs += dt;
        const frameStep = dt / 16.666;
        Engine.update(engine, dt);
        let bodies = Composite.allBodies(world);
        if (checkGameOver(bodies)) bodies = Composite.allBodies(world);
        _frameCount++;
        _stuckAccMs += dt;
        _assertAccMs += dt;
        _saveAccMs += dt;
        if (_stuckAccMs >= 500) {
          _stuckAccMs = 0;
          if (scanStuckMerges(bodies)) bodies = Composite.allBodies(world);
        }
        if (_assertAccMs >= 1000) {
          _assertAccMs = 0;
          assertBodiesFinite('tick', bodies);
          pruneBonkCooldown(bodies);
          _lastFpsAt = ts;
          _framesSinceFps = 0;
        }
        if (_saveAccMs >= 3000) {
          _saveAccMs = 0;
          autoSave(false, bodies);
        }
        _framesSinceFps++;
        render(bodies, frameStep);
      } catch (e) {
        err('loop tick 예외:', e.message, e.stack);
        running = false;
        setDangerActive(false);
        return;
      }
      lastTs = ts;
      requestAnimationFrame(tick);
    };
  }

  // -------- 게임 제어 --------
  function startGame() {
    log('startGame 진입');
    // 이전 게임의 pending 사운드/타이머 취소
    if (newRecordTimeoutId) { clearTimeout(newRecordTimeoutId); newRecordTimeoutId = null; }
    if (dropCooldownTimeoutId) { clearTimeout(dropCooldownTimeoutId); dropCooldownTimeoutId = null; }
    lastDangerSoundAt = 0;
    ((sound === null || sound === void 0 ? void 0 : sound.stopAll()));
    clearSave();
    score = 0;
    comboCount = 0;
    lastMergeAt = 0;
    reachedFinal = false;
    gameOver = false;
    setDangerActive(false);
    running = true;
    dropCooldown = false;
    pointerActive = false;
    activePointerId = null;
    pointerX = FIELD_W / 2;
    simNowMs = 0;
    _stuckAccMs = 0;
    _assertAccMs = 0;
    _saveAccMs = 0;
    saveDirty = false;
    lastAutoSaveAt = 0;
    clearTransientEffects();
    if (pixiRenderer && pixiRenderer.ready) pixiRenderer.resetScene();
    bonkCooldown.clear();
    nextTier = null;
    _frameCount = 0;
    _lastFpsAt = 0;
    _framesSinceFps = 0;
    startRankSession();

    // 기존 월드 초기화
    if (world) {
      const bodies = Composite.allBodies(world).filter((b) => b.label === 'cat');
      bodies.forEach((b) => World.remove(world, b));
      log(`월드 재사용: 이전 cat 바디 ${bodies.length}개 제거`);
    } else {
      initEngine();
    }
    updateScoreUI();
    spawnCurrent();
    scheduleFitGameLayout();
    lastTs = 0;
    loopToken++;
    log(`새 루프 시작 (token=${loopToken})`);
    requestAnimationFrame(makeTick(loopToken));
  }

  // 저장된 스냅샷에서 게임 복원. 실패 시 새 게임으로 폴백.
  function resumeGame() {
    let raw = null;
    try {
      raw = localStorage.getItem(SAVE_KEY);
      if (!raw) { log('resumeGame: 저장 데이터 없음 → 새 게임'); startGame(); return; }
      const data = JSON.parse(raw);
      if (!data || !Array.isArray(data.cats)) throw new Error('invalid save format');

      // 이전 게임 상태 정리 (startGame과 동일한 루틴)
      if (newRecordTimeoutId) { clearTimeout(newRecordTimeoutId); newRecordTimeoutId = null; }
      if (dropCooldownTimeoutId) { clearTimeout(dropCooldownTimeoutId); dropCooldownTimeoutId = null; }
      lastDangerSoundAt = 0;
      ((sound === null || sound === void 0 ? void 0 : sound.stopAll()));
      score = data.score || 0;
      comboCount = 0;      // 콤보 체인은 performance.now 기반이라 리로드 후 의미 없음
      lastMergeAt = 0;
      reachedFinal = !!data.reachedFinal;
      gameOver = false;
      setDangerActive(false);
      running = true;
      dropCooldown = false;
      pointerActive = false;
      activePointerId = null;
      simNowMs = 0;
      _stuckAccMs = 0;
      _assertAccMs = 0;
      _saveAccMs = 0;
      saveDirty = false;
      lastAutoSaveAt = 0;
      clearTransientEffects();
      bonkCooldown.clear();
      _frameCount = 0;
      _lastFpsAt = 0;
      _framesSinceFps = 0;
      restoreRankSession(data.rankSessionId, score, data.rankEventQueue, data.rankNextEventSeq);

      if (world) {
        const existing = Composite.allBodies(world).filter(b => b.label === 'cat');
        existing.forEach(b => World.remove(world, b));
        log(`resumeGame: 기존 cat 바디 ${existing.length}개 제거`);
      } else {
        initEngine();
      }

      // 필드 고양이 복원 (위치/속도/각속도)
      let restored = 0;
      for (const c of data.cats) {
        if (typeof c.t !== 'number' || !Number.isFinite(c.x) || !Number.isFinite(c.y)) continue;
        const body = createCat(c.t, c.x, c.y, false);
        if (!body) continue;
        body.cat.spawnedAt = simNowMs - POST_DROP_GRACE_MS - 1;
        Body.setAngle(body, Number.isFinite(c.a) ? c.a : 0);
        Body.setVelocity(body, {
          x: Number.isFinite(c.vx) ? c.vx : 0,
          y: Number.isFinite(c.vy) ? c.vy : 0,
        });
        Body.setAngularVelocity(body, Number.isFinite(c.av) ? c.av : 0);
        restored++;
      }

      // 상단 대기 고양이 복원 (없으면 새로 스폰)
      nextTier = (Number.isInteger(data.nextTier) && data.nextTier >= 0 && data.nextTier <= MAX_SPAWN_TIER) ? data.nextTier : pickNextTier();
      if (data.current && Number.isInteger(data.current.t) && data.current.t >= 0 && data.current.t < TIERS.length) {
        const curX = Number.isFinite(data.current.x) ? data.current.x : FIELD_W / 2;
        const r = TIERS[data.current.t].radius;
        const clampedX = Math.min(FIELD_W - r, Math.max(r, curX));
        pointerX = clampedX;
        currentCat = createCat(data.current.t, clampedX, SPAWN_Y, true);
        updateCurrentCatLabel(data.current.t);
        drawNextPreview();
      } else {
        spawnCurrentWhenClear();
      }

      updateScoreUI();
      scheduleFitGameLayout();
      lastTs = 0;
      loopToken++;
      log(`resumeGame 완료 score=${score} restored=${restored} next=${nextTier} token=${loopToken}`);
      requestAnimationFrame(makeTick(loopToken));
    } catch (e) {
      err('resumeGame 예외:', e.message, e.stack);
      clearSave();
      startGame();
    }
  }

  // 메뉴의 '이어서 하기' 버튼 표시/갱신
  function updateMenuResumeButton() {
    const btn = $('resume-btn-menu');
    if (!btn) return;
    if (hasSavedGame()) {
      const saved = getSavedScore();
      const label = tt('menu.resume') + (saved > 0 ? `  ·  ${saved.toLocaleString()}` : '');
      btn.textContent = label;
      btn.classList.remove('hidden');
    } else {
      btn.classList.add('hidden');
    }
  }

  // 사운드 토글 버튼 UI 반영
  function updateSoundBtn() {
    const btn = $('sound-btn');
    if (!btn || !sound) return;
    btn.textContent = '';
    btn.classList.toggle('muted', !sound.enabled);
  }

  function exitToMenu() {
    log('exitToMenu');
    // 게임 오버가 아니라 홈 이탈한 경우 한 번 flush — 주기 저장(1.5s) 사이 이탈해도 보존
    if (running && !gameOver) autoSave(true);
    running = false;
    gameOver = false;
    pointerActive = false;
    activePointerId = null;
    setDangerActive(false);
    currentCat = null; // 이전 게임 참조 정리
    updateCurrentCatLabel(null);
    if (newRecordTimeoutId) { clearTimeout(newRecordTimeoutId); newRecordTimeoutId = null; }
    if (dropCooldownTimeoutId) { clearTimeout(dropCooldownTimeoutId); dropCooldownTimeoutId = null; }
    lastDangerSoundAt = 0;
    ((sound === null || sound === void 0 ? void 0 : sound.stopAll()));
    landingDustEffects.length = 0;
    clearTransientEffects();
    if (pixiRenderer && pixiRenderer.ready) pixiRenderer.resetScene();
    hide(modals.gameover);
    hide(screens.game);
    show(screens.menu);
    $('best-score').textContent = bestScore.toLocaleString();
    updateMenuResumeButton();
  }

  // -------- 조작법 모달 티어 프리뷰 --------
  function buildTierPreview() {
    const wrap = $('tier-preview');
    if (!wrap) return;
    wrap.innerHTML = '';
    TIERS.forEach((_tier, i) => {
      const cell = document.createElement('div');
      cell.className = 'tier-cell';
      const c = document.createElement('canvas');
      c.width = 128; c.height = 128;
      const cctx = c.getContext('2d');
      cctx.scale(2, 2);
      CatAssets.drawCat(cctx, i, 32, 32, 0, 22);
      cell.appendChild(c);
      const label = document.createElement('div');
      label.className = 'tier-name';
      label.textContent = (i + 1) + '. ' + tt('cat.' + i);
      cell.appendChild(label);
      wrap.appendChild(cell);
    });
  }

  function buildGameTierStrip() {
    const wrap = $('game-tier-strip');
    if (!wrap) return;
    wrap.innerHTML = '';
    wrap.setAttribute('role', 'list');
    TIERS.forEach((_tier, i) => {
      const cell = document.createElement('div');
      cell.className = 'game-tier-cell';
      cell.title = catLabel(i);
      cell.setAttribute('role', 'listitem');
      cell.setAttribute('aria-label', catLabel(i));

      const c = document.createElement('canvas');
      c.setAttribute('aria-hidden', 'true');
      c.width = 72;
      c.height = 72;
      const cctx = c.getContext('2d');
      cctx.scale(2, 2);
      CatAssets.drawCat(cctx, i, 18, 18, 0, 12);
      cell.appendChild(c);

      const text = document.createElement('div');
      text.className = 'game-tier-text';
      const num = document.createElement('div');
      num.className = 'game-tier-num';
      num.textContent = `${i + 1}`;
      const name = document.createElement('div');
      name.className = 'game-tier-name';
      name.textContent = tt('cat.' + i);
      text.appendChild(num);
      text.appendChild(name);
      cell.appendChild(text);
      wrap.appendChild(cell);
    });
    scheduleFitGameLayout();
  }

  // -------- 랭킹 API --------
  async function fetchTopRanks(limit) {
    const url = `${RANK_API_BASE}/rankings?game_id=${encodeURIComponent(GAME_ID)}&limit=${limit || RANK_LIMIT}`;
    const res = await fetch(url, { method: 'GET', headers: { 'Accept': 'application/json' } });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    if (!Array.isArray(data.rankings)) throw new Error('invalid response');
    return data.rankings;
  }

  async function submitScore(playerName, finalScore) {
    const res = await fetch(`${RANK_API_BASE}/rankings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        game_id: GAME_ID,
        player_name: playerName,
        score: finalScore,
        session_id: rankSessionId,
        extra_data: {
          session_id: rankSessionId,
        },
      }),
    });
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error('HTTP ' + res.status + ' ' + text);
    }
    return res.json();
  }

  async function openRankModal() {
    const content = $('rank-content');
    content.innerHTML = `<div class="rank-loading">${tt('rank.loading')}</div>`;
    show(modals.rank);
    try {
      const rows = await fetchTopRanks(RANK_LIMIT);
      renderRankRows(rows);
    } catch (e) {
      const msg = String((e && e.message) || e || '');
      if (/Failed to fetch|Load failed|NetworkError|AbortError/i.test(msg)) warn('랭킹 조회 실패:', msg);
      else err('랭킹 조회 실패:', msg);
      content.innerHTML = `<div class="rank-error">${tt('rank.error')}</div>`;
    }
  }

  function renderRankRows(rows) {
    const content = $('rank-content');
    if (!rows || rows.length === 0) {
      content.innerHTML = `<div class="rank-empty">${tt('rank.empty')}</div>`;
      return;
    }
    const myName = (function () { try { return localStorage.getItem(NICK_KEY) || ''; } catch (_err) { return ''; } })();
    const html = rows.map((r, i) => {
      const pos = r.rank || (i + 1);
      const isMe = myName && r.player_name === myName;
      const cls = ['rank-row'];
      if (pos === 1) cls.push('top1');
      else if (pos === 2) cls.push('top2');
      else if (pos === 3) cls.push('top3');
      if (isMe) cls.push('me');
      const nameEsc = String(r.player_name || '').replace(/[<>&"]/g, c => ({ '<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;' }[c]));
      return `<div class="${cls.join(' ')}"><div class="rank-pos">${pos}</div><div class="rank-name">${nameEsc}</div><div class="rank-score">${Number(r.score).toLocaleString()}</div></div>`;
    }).join('');
    content.innerHTML = html;
  }

  async function handleSubmitRank() {
    const inp = $('nickname-input');
    const btn = $('submit-rank-btn');
    const skipBtn = $('skip-rank-btn');
    const status = $('submit-status');
    const name = (inp.value || '').trim().slice(0, NICK_MAX);
    if (!name) {
      status.className = 'submit-status fail';
      status.textContent = tt('over.nicknamePh');
      inp.focus();
      return;
    }
    btn.disabled = true;
    if (skipBtn) skipBtn.disabled = true;
    inp.disabled = true;
    status.className = 'submit-status';
    status.textContent = tt('over.submitting');
    setRankSubmitLoading(true);
    try {
      let res;
      if (window.ArcherRanking) {
        rankEventQueue.forEach(event => window.ArcherRanking.track(GAME_ID, event, rankSessionId));
        res = await window.ArcherRanking.submit({ game_id: GAME_ID, player_name: name,
          score, session_id: rankSessionId, extra_data: { session_id: rankSessionId } });
      } else {
        const synced = await flushRankEvents();
        if (!rankSessionId || !synced || rankSyncFailed) throw new Error('rank score sync failed');
        res = await submitScore(name, score);
      }
      try { localStorage.setItem(NICK_KEY, name); } catch (_err) {}
      status.className = 'submit-status ok';
      status.textContent = ((res === null || res === void 0 ? void 0 : res.pending)) ? tt('over.submitPending') : tt('over.submitOk') + (res && res.rank ? ` (#${res.rank})` : '');
      setRankSubmitLoading(false);
      log(`랭킹 등록 성공: ${name} = ${score} rank=${res && res.rank}`);
    } catch (e) {
      err('랭킹 등록 실패:', e.message);
      status.className = 'submit-status fail';
      status.textContent = tt('over.submitFail');
      setRankSubmitLoading(false);
      btn.disabled = false;
      if (skipBtn) skipBtn.disabled = false;
      inp.disabled = false;
    }
  }

  function setRankSubmitLoading(isLoading) {
    const row = $('rank-submit-row');
    const progress = $('rank-submit-progress');
    if (row) row.classList.toggle('is-submitting', isLoading);
    if (progress) {
      progress.classList.toggle('hidden', !isLoading);
      progress.setAttribute('aria-hidden', String(!isLoading));
    }
  }

  function handleSkipRank() {
    const row = $('rank-submit-row');
    setRankSubmitLoading(false);
    if (row) row.style.display = 'none';
    log('UI: 랭킹 등록 Skip');
  }

  function resetRankSubmit() {
    const row = $('rank-submit-row');
    const inp = $('nickname-input');
    const btn = $('submit-rank-btn');
    const skipBtn = $('skip-rank-btn');
    const status = $('submit-status');
    if (!row || !inp || !btn || !status) return;
    inp.disabled = false;
    btn.disabled = false;
    if (skipBtn) skipBtn.disabled = false;
    setRankSubmitLoading(false);
    status.textContent = '';
    status.className = 'submit-status';
    try { inp.value = localStorage.getItem(NICK_KEY) || ''; } catch (_err) { inp.value = ''; }
    // 점수 0은 등록 의미 없음 — 입력 영역 숨김
    row.style.display = score > 0 ? '' : 'none';
  }

  function updateLangButtons() {
    const cur = window.I18N ? window.I18N.getLang() : 'ko';
    document.querySelectorAll('.lang-btn').forEach(b => {
      b.classList.toggle('active', b.dataset.lang === cur);
    });
    document.documentElement.lang = cur;
  }

  // -------- 초기화 --------
  async function boot() {
    try {
      log('DOM 준비됨, boot() 실행');

      if (window.__CAT_TOWER_EXTERNAL_BROWSER_REQUIRED) {
        log('external browser guide active; skip game boot');
        return;
      }

      // i18n 초기 적용 — DOM 문자열을 현재 언어로 스왑
      if (window.I18N) window.I18N.applyDom();

      if (!setupCanvas()) return;
      setupInput();
      bestScore = loadBest();
      $('best-score').textContent = bestScore.toLocaleString();
      log(`best 로드: ${bestScore}`);

      // 필수 DOM 엘리먼트 검증 — 하나라도 누락되면 게임 자체가 동작 안 함
      const required = ['play-btn', 'resume-btn-menu', 'how-btn', 'how-close', 'home-btn',
        'replay-btn', 'menu-btn', 'rank-btn', 'rank-close',
        'rank-content', 'submit-rank-btn', 'skip-rank-btn', 'nickname-input', 'submit-status', 'rank-submit-progress',
        'lang-ko', 'lang-en', 'score', 'best-score',
        'final-score', 'new-record', 'combo-flash', 'tier-preview',
        'current-cat-name', 'next-cat-name', 'game-tier-strip'];
      for (const id of required) {
        if (!$(id)) err(`필수 엘리먼트 #${id} 누락`);
      }

      // 버튼 바인딩
      const playBtn = $('play-btn');
      const resumeMenuInitBtn = $('resume-btn-menu');
      let playLabelState = 'loading';
      playBtn.disabled = true;
      if (resumeMenuInitBtn) resumeMenuInitBtn.disabled = true;
      playBtn.textContent = tt('menu.loading');

      $('how-btn').addEventListener('click', () => { ((sound === null || sound === void 0 ? void 0 : sound.playButton())); log('UI: how 열기'); show(modals.how); });
      $('how-close').addEventListener('click', () => { ((sound === null || sound === void 0 ? void 0 : sound.playButton())); log('UI: how 닫기'); hide(modals.how); });

      // 홈 버튼 (HUD) — 바로 메인 메뉴로. 진행중이면 자동저장이 걸려있어 '이어서 하기'로 복귀 가능
      $('home-btn').addEventListener('click', () => { log('UI: 홈 클릭'); exitToMenu(); ((sound === null || sound === void 0 ? void 0 : sound.playButton())); });
      $('replay-btn').addEventListener('click', () => { log('UI: 다시도전 클릭'); hide(modals.gameover); startGame(); ((sound === null || sound === void 0 ? void 0 : sound.playButton())); });
      $('menu-btn').addEventListener('click', () => { exitToMenu(); ((sound === null || sound === void 0 ? void 0 : sound.playButton())); });

      // 사운드 토글
      const soundBtn = $('sound-btn');
      if (soundBtn && sound) {
        soundBtn.addEventListener('click', () => {
          sound.ensureContext();
          const wasOff = !sound.enabled;
          sound.toggle();
          updateSoundBtn();
          // 켠 순간에만 피드백 — 끌 때는 무음이 자연스러움
          if (wasOff && sound.enabled) sound.playButton();
        });
        updateSoundBtn();
      }

      // 랭킹 모달
      $('rank-btn').addEventListener('click', () => { ((sound === null || sound === void 0 ? void 0 : sound.playButton())); log('UI: 랭킹 클릭'); openRankModal(); });
      $('rank-close').addEventListener('click', () => { ((sound === null || sound === void 0 ? void 0 : sound.playButton())); hide(modals.rank); });

      // 게임오버 랭킹 등록 / Skip
      $('submit-rank-btn').addEventListener('click', () => { ((sound === null || sound === void 0 ? void 0 : sound.playButton())); handleSubmitRank(); });
      $('skip-rank-btn').addEventListener('click', () => { ((sound === null || sound === void 0 ? void 0 : sound.playButton())); handleSkipRank(); });
      $('nickname-input').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') { e.preventDefault(); handleSubmitRank(); }
      });

      // 언어 토글 — 버튼 전체 클릭 시 ko ↔ en 토글
      const langToggle = $('lang-toggle');
      if (langToggle) {
        langToggle.addEventListener('click', () => {
          const cur = window.I18N ? window.I18N.getLang() : 'ko';
          const next = cur === 'ko' ? 'en' : 'ko';
          log(`UI: 언어 전환 → ${next}`);
          if (window.I18N) window.I18N.setLang(next);
        });
      }
      updateLangButtons();
      window.addEventListener('cattower:langchange', () => { var __oc16;
        updateLangButtons();
        // 티어 프리뷰는 텍스트에 언어별 고양이 이름이 들어있어 재생성 필요
        buildTierPreview();
        buildGameTierStrip();
        const pb = $('play-btn');
        pb.textContent = tt(playLabelState === 'failed' ? 'menu.loadFail' : playLabelState === 'loading' ? 'menu.loading' : 'menu.play');
        // 이어서 버튼은 점수 suffix가 붙어있어 applyDom 대신 직접 재갱신
        updateMenuResumeButton();
        updateCurrentCatLabel((((__oc16 = currentCat === null || currentCat === void 0 ? void 0 : currentCat.cat) === null || __oc16 === void 0 ? void 0 : __oc16.tier)));
        updateNextCatLabel();
      });

      // 메뉴 진입 시 이어서 버튼 상태 반영
      updateMenuResumeButton();

      // 탭 숨김/종료 시 마지막 한 번 flush — 주기 저장 사이에 이탈해도 진행도 보존
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) autoSave(true);
      });
      window.addEventListener('pagehide', () => { autoSave(true); });

      playBtn.addEventListener('click', () => {
        // 첫 user gesture에서 AudioContext 초기화 (iOS/Safari 대응)
        ((sound === null || sound === void 0 ? void 0 : sound.ensureContext()));
        log('UI: 플레이 클릭');
        hide(screens.menu);
        show(screens.game);
        startGame();
        ((sound === null || sound === void 0 ? void 0 : sound.playButton()));
        ((sound === null || sound === void 0 ? void 0 : sound.playMeow()));
      });

      // 이어서 하기 버튼
      const resumeMenuBtn = $('resume-btn-menu');
      if (resumeMenuBtn) {
        resumeMenuBtn.addEventListener('click', () => {
          ((sound === null || sound === void 0 ? void 0 : sound.ensureContext()));
          log('UI: 이어서 하기 클릭');
          hide(screens.menu);
          show(screens.game);
          resumeGame();
          ((sound === null || sound === void 0 ? void 0 : sound.playButton()));
        });
      }

      // 에셋 프리로드
      try {
        log('에셋 프리로드 시작');
        await CatAssets.preloadAll();
        log('에셋 프리로드 완료');
        await initFieldRenderer();
        buildTierPreview();
        buildGameTierStrip();
        // 사운드 합성 그래프 선행 구축 — AudioContext는 suspended지만 노드/reverb IR 생성은 가능.
        // 첫 플레이 시 Tone.js 초기화 블로킹으로 인한 100ms+ 히치 제거.
        try { ((sound === null || sound === void 0 ? void 0 : sound.init())); log('SoundManager pre-init 완료'); } catch (e) { warn('SoundManager pre-init 실패:', e.message); }
        playLabelState = 'ready';
        playBtn.disabled = false;
        if (resumeMenuInitBtn) resumeMenuInitBtn.disabled = false;
        playBtn.textContent = tt('menu.play');
      } catch (e) {
        err('에셋 로드 실패:', e.message, e.stack);
        playLabelState = 'failed';
        playBtn.textContent = tt('menu.loadFail');
      }

      // 키보드 접근성
      window.addEventListener('keydown', (e) => { var __oc17;
        if (running && !gameOver && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')
            && (((__oc17 = document.activeElement) === null || __oc17 === void 0 ? void 0 : __oc17.tagName)) !== 'INPUT') {
          e.preventDefault();
          pointerX = Math.max(0, Math.min(FIELD_W, pointerX + (e.key === 'ArrowLeft' ? -18 : 18)));
          if (((currentCat === null || currentCat === void 0 ? void 0 : currentCat.isStatic))) {
            const r = TIERS[currentCat.cat.tier].radius;
            Body.setPosition(currentCat, { x: Math.max(r, Math.min(FIELD_W - r, pointerX)), y: SPAWN_Y });
          }
        }
        if (e.key === 'Escape') {
          if (!modals.how.classList.contains('hidden')) hide(modals.how);
          else if (!modals.rank.classList.contains('hidden')) hide(modals.rank);
        }
        if (e.key === ' ' && running && !gameOver) {
          // 닉네임 입력 중 스페이스는 그대로 허용
          if (document.activeElement && document.activeElement.id === 'nickname-input') return;
          e.preventDefault();
          dropCurrent();
        }
      });
      log('boot 완료');
    } catch (e) {
      err('boot 예외:', e.message, e.stack);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
