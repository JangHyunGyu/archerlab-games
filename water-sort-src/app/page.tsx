'use client';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { complete, hasMove, sharedBottom, won } from '../lib/game';
import { timeLimit, pourDuration, CLEAR_DELAY, type RunView, type RankRow } from '../lib/challenge-rules';
import { copy as c, uiLang } from './copy';
import { Timer } from './Timer';
import { PourAnimation, measurePour, type PourMotion } from './PourAnimation';
import { useBottleDrag } from './useBottleDrag';
import { useGameAudio } from './useGameAudio';
import { useGameHaptics } from './useGameHaptics';
import { BottleVisual } from './BottleVisual';
import { BottleCompletion } from './BottleCompletion';
import { RewardEffects, type RewardHandle } from './RewardEffects';
import { AlchemySeal } from './AlchemySeal';
import { liquidSurface } from '../lib/glass-renderer';
import { FLOW_START, FLOW_END, type PourImpactPhase } from '../lib/pour-motion';
import { endCue, menuState, stayOnBoard } from '../lib/menu-state';
import { turnstileToken } from './turnstile';
import { MAX_QUEUED_POURS, PourController, type ActivePour } from '../lib/pour-controller';
import type { InspectionResult } from '../lib/dead-end.worker';

const API = import.meta.env.DEV ? '/water-sort/api/challenge' : 'https://game-api.yama5993.workers.dev/water-sort/challenge';
const SESSION = 'water-sort-challenge-v2';
const PLAYER_TOKEN_KEY = 'water-sort-player-v1';
const PLAYER_TOKEN_PATTERN = /^[a-f0-9]{64}$/;
let memoryPlayerToken: string | null = null;
function getPlayerToken(): string | null {
  if (PLAYER_TOKEN_PATTERN.test(memoryPlayerToken ?? '')) return memoryPlayerToken;
  try {
    const saved = localStorage.getItem(PLAYER_TOKEN_KEY);
    if (PLAYER_TOKEN_PATTERN.test(saved ?? '')) { memoryPlayerToken = saved; return saved; }
  } catch { /* Continue with cookie/in-memory token. */ }
  try {
    if (typeof crypto === 'undefined' || typeof crypto.getRandomValues !== 'function') return null;
    const bytes = new Uint8Array(32);
    crypto.getRandomValues(bytes);
    const generated = Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('');
    memoryPlayerToken = generated;
    try { localStorage.setItem(PLAYER_TOKEN_KEY, generated); } catch { /* Keep in memory for this session. */ }
    return generated;
  } catch { return null; }
}
type Credentials = { id: string; token: string };
// Only ApiError text reaches the screen. Network, JSON and runtime failures use the generic copy.
const API_MESSAGES: Record<string, string> = { nickname: c.nicknameError, rate_limited: c.rateLimited, bot: c.botBlocked, conflict: c.syncChanged, missing: c.sessionMissing, legacy: c.sessionMissing, unavailable: c.unavailable, origin: c.originError };
class ApiError extends Error {
  code: string;
  constructor(code: string) { super(API_MESSAGES[code] ?? c.error); this.code = code; }
  // The saved credentials can never work again; retrying the same sync would loop forever.
  get stale() { return this.code === 'missing' || this.code === 'legacy'; }
  get retryable() { return !this.stale && this.code !== 'origin'; }
}
type ErrorReporter = { reportClientException?: (error: unknown, context: object, errorType: string) => boolean };
// The shared reporter itself drops real network failures and AbortError.
const reportException = (e: unknown) => {
  try { (window as unknown as { ArcherLabClientErrorReporter?: ErrorReporter }).ArcherLabClientErrorReporter?.reportClientException?.(e, { area: 'challenge' }, 'water_sort_client_exception'); }
  catch { /* Reporting must never break the game. */ }
};
const errorMessage = (e: unknown) => e instanceof ApiError ? e.message : c.error;
const nextWake = (run: RunView | null, now: number) => {
  if (!run) return Infinity;
  const times = [run.deadline, run.availableAt, run.availableAt + CLEAR_DELAY, run.availableAt + CLEAR_DELAY + timeLimit(run.level + 1) * 1000, ...(run.bottleAvailableAt ?? [])].filter(time => time > now);
  return times.length ? Math.min(...times) : Infinity;
};
function Modal({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) {
      try { dialog.showModal(); } catch { /* Already open or detached externally. */ }
    }
  }, []);
  return <dialog ref={ref} onCancel={onClose} onClick={e => { if (e.target === e.currentTarget) onClose(); }} aria-labelledby="modal-title"><div className="modal-inner"><button className="icon-button modal-close" onClick={onClose} aria-label={c.close}>×</button><h2 id="modal-title">{title}</h2>{children}</div></dialog>;
}
function Results({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) {
      try { dialog.showModal(); } catch { /* Already open or detached externally. */ }
    }
  }, []);
  return <dialog ref={ref} className="result-dialog" onCancel={e => e.preventDefault()} aria-labelledby="result-title"><section className="result-card">{children}</section></dialog>;
}
export default function Home() {
  const [run, setRun] = useState<RunView | null>(null), runRef = useRef<RunView | null>(null);
  const [atHome, setAtHome] = useState(true);
  const credentials = useRef<Credentials | null>(null);
  const requestEpoch = useRef(0), pendingRequest = useRef<AbortController | null>(null);
  const inspectionWorker = useRef<Worker | null>(null);
  const [ready, setReady] = useState(false), [busy, setBusy] = useState(false), lock = useRef(false);
  const [selected, setSelected] = useState<number | null>(null);
  const { audio, soundOn, toggleSound } = useGameAudio();
  const { haptics, supported: vibrationSupported, vibrationOn, toggleVibration } = useGameHaptics();
  const lastSoundCue = useRef('');
  const rewardEffects = useRef<RewardHandle>(null);
  const awardedScore = useRef(0);
  const celebrateBottle = useCallback((node: HTMLElement, color: number) => rewardEffects.current?.bottle(node, color), []);
  const [notice, setNotice] = useState<string>(c.choose), [error, setError] = useState(''), [canRetry, setCanRetry] = useState(true);
  const [modal, setModal] = useState<'help' | 'ranking' | 'register' | 'exit' | 'restart' | null>(null);
  const [motions, setMotions] = useState<PourMotion[]>([]);
  const [, redrawPours] = useState(0);
  const tubes = useRef<(HTMLSpanElement | null)[]>([]), settleTimers = useRef(new Map<number, ReturnType<typeof setTimeout>>());
  const [now, setNow] = useState(0), clockOffset = useRef(0), nowRef = useRef(0), wakeAt = useRef(Infinity);
  const [pageHidden, setPageHidden] = useState(() => typeof document !== 'undefined' && document.hidden);
  const clock = useRef(() => Date.now() + clockOffset.current).current;
  const [nickname, setNickname] = useState(''), [rows, setRows] = useState<RankRow[]>([]), [rankState, setRankState] = useState('');
  const retry = useRef<() => void>(() => {});
  const controllerRef = useRef<PourController | null>(null);
  if (!controllerRef.current) controllerRef.current = new PourController({
    getRun: () => runRef.current,
    clock: () => Date.now() + clockOffset.current,
    send: (from, to) => call('pour', { from, to }),
    accept,
    start: startMotion,
    change: () => redrawPours(value => value + 1),
    reset: () => { rewardEffects.current?.cancelPours(); setMotions([]); for (const timer of settleTimers.current.values()) clearTimeout(timer); settleTimers.current.clear(); },
    abandon: (ids) => {
      const drop = new Set(ids);
      setMotions(items => items.filter(item => !drop.has(item.id)));
      for (const id of ids) {
        const timer = settleTimers.current.get(id);
        if (timer) clearTimeout(timer);
        settleTimers.current.delete(id);
      }
    },
    error: e => { audio.stop(); fail(e); },
    invalid: () => { setNotice(c.invalid); audio.play('invalid'); },
  });
  const pours = controllerRef.current;
  function refreshNow(time = clock()) { nowRef.current = time; setNow(time); }
  function accept(next: RunView) {
    awardedScore.current = next.id === runRef.current?.id ? Math.max(awardedScore.current, next.score - runRef.current.score) : 0;
    runRef.current = next; setRun(next); clockOffset.current = next.serverNow - Date.now(); refreshNow(next.serverNow);
  }
  function forgetSession() {
    credentials.current = null; runRef.current = null;
    try { localStorage.removeItem(SESSION); } catch { /* Nothing else to clear. */ }
    pours.clear(); setRun(null); setAtHome(true); setModal(null); setSelected(null); setNotice(c.choose);
  }
  function fail(e: unknown) {
    // ApiError is a server/transport result (a failed fetch becomes ApiError('network')). Any other
    // exception here is a code bug: send it to the D1 client error log instead of hiding it.
    if (!(e instanceof ApiError)) reportException(e);
    if (e instanceof ApiError && e.stale) forgetSession();
    setCanRetry(!(e instanceof ApiError) || e.retryable); setError(errorMessage(e));
  }
  async function call(type: string, extra: Record<string, unknown> = {}, retryTransition = true): Promise<RunView> {
    const epoch = requestEpoch.current, controller = new AbortController();
    pendingRequest.current = controller;
    const abandoned = () => new DOMException('Abandoned game', 'AbortError');
    try {
      let response: Response;
      // Bot check only where a run begins or a score is submitted. No key configured: no token, no delay.
      const human = type === 'start' || type === 'register' ? await turnstileToken(API, type) : undefined;
      const playerToken = type === 'register' ? getPlayerToken() : null;
      if (epoch !== requestEpoch.current) throw abandoned();
      try { response = await fetch(API, { method: 'POST', signal: controller.signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type, ...credentials.current, version: runRef.current?.version, ...extra, ...(human ? { turnstile: human } : {}), ...(playerToken ? { playerToken } : {}) }) }); }
      catch { throw epoch !== requestEpoch.current || controller.signal.aborted ? abandoned() : new ApiError('network'); }
      // A proxy error page is not JSON; keep the status and never surface the parser's message.
      const data = await response.json().catch(() => null) as { error?: string; run?: RunView; token?: string } | null;
      if (epoch !== requestEpoch.current) throw abandoned();
      if (!response.ok) {
        if (data?.run) accept(data.run);
        // A pour may finish on the server while Home aborts its response.
        // Retry the transition once against that authoritative version.
        if ((type === 'resume' || type === 'leave') && retryTransition && data?.error === 'conflict' && data.run) return await call(type, extra, false);
        throw new ApiError(data?.error ?? (response.status >= 500 ? 'unavailable' : 'unknown'));
      }
      if (!data?.run) throw new ApiError('invalid');
      if (data.token) { credentials.current = { id: data.run.id, token: data.token }; try { localStorage.setItem(SESSION, JSON.stringify(credentials.current)); } catch { /* In-memory credentials still allow this run to finish. */ } }
      return data.run;
    } finally { if (pendingRequest.current === controller) pendingRequest.current = null; }
  }
  async function perform(type: string, extra: Record<string, unknown> = {}, showGame = true) {
    if (lock.current) return;
    const epoch = requestEpoch.current;
    lock.current = true; setBusy(true); setError(''); retry.current = () => { void perform(type, extra, showGame); };
    try {
      let next = await call(type, extra);
      if (epoch !== requestEpoch.current) return;
      cancelPreview();
      accept(next);
      // Reload opens the start screen too; save that interruption before enabling Continue.
      if (type === 'sync' && !showGame && !next.registered && next.status !== 'ended' && !next.suspended) {
        next = await call('leave');
        if (epoch !== requestEpoch.current) return;
        accept(next);
      }
      if (stayOnBoard(showGame, next)) setAtHome(false);
      setSelected(null); setNotice(c.choose);
      if (type !== 'register') setModal(null);
      if (type === 'start') audio.play('start');
    }
    catch (e) { if (epoch === requestEpoch.current) fail(e); }
    finally { if (epoch === requestEpoch.current) { lock.current = false; setBusy(false); setReady(true); } }
  }
  useEffect(() => {
    try { const raw = localStorage.getItem(SESSION); if (raw) { const saved = JSON.parse(raw); if (typeof saved.id === 'string' && typeof saved.token === 'string') credentials.current = saved; } } catch { /* A new run remains available. */ }
    if (credentials.current) void perform('sync', {}, false); else setReady(true);
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setSelected(null); pours.cancelQueued(); setNotice(c.choose); } };
    const hidden = () => { setPageHidden(document.hidden); if (document.hidden) pours.cancelQueued(); else refreshNow(); };
    const resized = () => pours.cancelQueued();
    window.addEventListener('keydown', key);
    window.addEventListener('resize', resized);
    document.addEventListener('visibilitychange', hidden);
    return () => { window.removeEventListener('keydown', key); window.removeEventListener('resize', resized); document.removeEventListener('visibilitychange', hidden); requestEpoch.current++; pendingRequest.current?.abort(); pours.clear(); };
  }, []);
  // Pour scheduling needs a fast clock only while a run is on screen. Home re-renders on
  // state changes and at the next timing boundary; the Timer owns the per-second display.
  const ticking = !atHome && !!run && run.status !== 'ended' && !pageHidden;
  useEffect(() => {
    if (!ticking) return;
    const ticker = setInterval(() => {
      const time = clock();
      pours.tick();
      // Keep the short clear-to-next-stage hand-off as prompt as before; otherwise update once a second.
      if (time >= wakeAt.current || time - nowRef.current >= 1000 || runRef.current?.status === 'cleared') refreshNow(time);
    }, 50);
    return () => clearInterval(ticker);
  }, [ticking]);
  useEffect(() => {
    // Start screen: no interval, only a wake-up when Continue could expire.
    if (!atHome || pageHidden || wakeAt.current === Infinity) return;
    const timer = setTimeout(() => refreshNow(), Math.max(50, wakeAt.current - clock()) + 20);
    return () => clearTimeout(timer);
  }, [atHome, pageHidden, run, now]);
  useEffect(() => { if (modal) pours.cancelQueued(); }, [modal]);
  useEffect(() => {
    // Warm one reusable worker on the menu, before the first pour needs it.
    try {
      const worker = new Worker(new URL('../lib/dead-end.worker.ts', import.meta.url), { type: 'module' });
      worker.onerror = () => { worker.terminate(); inspectionWorker.current = null; };
      inspectionWorker.current = worker;
    }
    catch { /* Unsupported/blocked workers use the nonblocking server fallback. */ }
    return () => { inspectionWorker.current?.terminate(); inspectionWorker.current = null; };
  }, []);
  useEffect(() => {
    if (atHome || !run || run.status !== 'playing' || run.suspended || !run.moves || !credentials.current) return;
    const controller = new AbortController(), examined = run;
    let requested = false;
    // Only a local proof needs a network request. The server still owns the
    // final decision and independently inspects its saved, versioned board.
    const verify = () => {
      if (requested || controller.signal.aborted) return;
      requested = true;
      void fetch(API, { method: 'POST', signal: controller.signal, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'inspect', ...credentials.current, version: examined.version }) })
      .then(async response => {
        const data = await response.json() as { run?: RunView };
        if (controller.signal.aborted || !data.run || data.run.status !== 'ended') return;
        const current = runRef.current;
        if (!current || current.id !== examined.id || current.level !== examined.level || current.version !== examined.version || data.run.id !== current.id || data.run.version < current.version) return;
        accept(data.run); pours.clear(); setSelected(null);
      }).catch(() => { /* Inspection failure must not freeze input or end an unproven game. */ });
    };
    const worker = inspectionWorker.current;
    if (worker) {
      worker.onmessage = ({ data }: MessageEvent<InspectionResult>) => {
        if (data.id === examined.id && data.version === examined.version && data.outcome === 'blocked') verify();
      };
      worker.onerror = () => { worker.terminate(); inspectionWorker.current = null; verify(); };
      try { worker.postMessage({ id: examined.id, version: examined.version, board: examined.board }); }
      catch { worker.terminate(); inspectionWorker.current = null; verify(); }
    } else verify();
    return () => { controller.abort(); if (worker) { worker.onmessage = null; worker.onerror = null; } };
  }, [atHome, run?.id, run?.version, run?.status]);
  const expired = run?.status === 'playing' && !run.suspended && now >= run.deadline;
  useEffect(() => {
    if (atHome || !expired) return;
    cancelPreview();
    if (!busy && !error) void perform('sync');
  }, [atHome, expired, busy, error]);
  useEffect(() => {
    if (!atHome && run?.status === 'cleared' && now >= run.availableAt + CLEAR_DELAY && !motions.length && !pours.entries.length && !busy && !error && !modal) void perform('sync');
  }, [atHome, run, now, motions, busy, error, modal]);
  function home() {
    requestEpoch.current++;
    pendingRequest.current?.abort(); pendingRequest.current = null;
    lock.current = false; setBusy(false); setReady(true); retry.current = () => {};
    audio.stop();
    cancelPreview();
    setAtHome(true); setModal(null); setError(''); setSelected(null);
    setNotice(c.choose); lastSoundCue.current = '';
    if (runRef.current && runRef.current.status !== 'ended' && !runRef.current.registered) void perform('leave', {}, false);
  }
  function cancelPreview() {
    pours.clear();
  }
  function finishMotion(id: number) {
    setMotions(items => items.filter(m => m.id !== id));
    const timer = settleTimers.current.get(id);
    if (timer) clearTimeout(timer);
    settleTimers.current.delete(id);
    pours.finish(id);
  }
  async function choose(index: number) {
    if (!pours.enabled) return;
    if (selected === index) { setSelected(null); setNotice(c.choose); return; }
    if (selected === null) { if (!pours.canStart(index)) { setNotice(c.empty); audio.play('invalid'); return; } setSelected(index); setNotice(c.target); audio.play('select'); haptics.play('select'); return; }
    await pourFrom(selected, index);
  }
  async function pourFrom(from: number, index: number) {
    if (!pours.enabled) return;
    retry.current = () => { void perform('sync'); };
    const result = pours.request(from, index);
    setSelected(null);
    if (result === 'full') { setNotice(c.queueFull); audio.play('invalid'); }
    else if (result !== 'invalid') setNotice(result === 'queued' ? c.queued : hasMove(pours.board) ? c.choose : c.blocked);
  }
  function startMotion(entry: ActivePour) {
    const { id, from, to, before, amount } = entry;
    const source = tubes.current[from], destination = tubes.current[to];
    const others = tubes.current.filter((node, i): node is HTMLSpanElement => !!node && i !== from && i !== to);
    const geometry = source && destination ? measurePour(source, destination, others) : null;
    // The run's own pace: a run started before the faster pour keeps its slower animation.
    const duration = pourDuration(amount, runRef.current?.pace), seconds = duration / 1000;
    audio.play('pour', seconds * FLOW_START, seconds * (FLOW_END - FLOW_START));
    const h = window.visualViewport?.height ?? innerHeight;
    if (geometry && !matchMedia('(prefers-reduced-motion: reduce)').matches && geometry.source.y > 30 && geometry.destination.y > 48 && Math.max(geometry.source.y + geometry.source.height, geometry.destination.y + geometry.destination.height) < h - 6) {
      const motion = { id, from, to, before, amount, duration, started: performance.now(), ...geometry };
      setMotions(items => [...items, motion]); impactMotion(motion, 'launch');
    } else {
      const color = before[from].at(-1);
      if (color !== undefined && !complete([...before[to], ...Array(amount).fill(color)])) {
        audio.play('target', seconds * FLOW_END);
      }
      settleTimers.current.set(id, setTimeout(() => { finishMotion(id); refreshNow(); }, duration));
    }
  }
  function impactMotion(motion: PourMotion, phase: PourImpactPhase) {
    const entry = pours.entries.find(item => item.id === motion.id);
    if (!entry) return;
    const color = motion.before[motion.from].at(-1)!;
    const result = [...motion.before[motion.to], ...Array(motion.amount).fill(color)];
    const completes = complete(result), node = tubes.current[motion.to]?.parentElement;
    if (phase === 'filled' && completes && entry.confirmed && node) {
      rewardEffects.current?.bottle(node, color, motion.id);
    } else {
      const b = motion.destination;
      const point = { x: b.x + b.width / 2, y: liquidSurface(motion.targetWater, phase === 'filled' ? result.length : motion.before[motion.to].length) };
      rewardEffects.current?.pour(motion.id, motion.to, { x: point.x, y: b.y, width: b.width, height: b.height, color }, point, phase, completes);
    }
  }
  async function loadRanks() {
    setRankState(c.rankLoading);
    try { const response = await fetch(API); if (!response.ok) throw new Error(); const data = await response.json() as { rows: RankRow[] }; setRows(data.rows); setRankState(''); }
    catch { setRankState(c.rankError); }
  }
  function openRanks() { setModal('ranking'); void loadRanks(); }
  function chooseLang(next: 'ko' | 'en') {
    try { localStorage.setItem('water-sort-lang', next); } catch { /* The next URL still selects the language. */ }
    const target = next === 'en' ? './index-en.html' : './index.html';
    const nextUrl = new URL(target, window.location.href);
    if (nextUrl.pathname === window.location.pathname && window.location.search === '') window.location.reload();
    else window.location.assign(target);
  }
  const level = run?.level ?? 1, active = run?.status === 'playing' && !run.suspended && !expired;
  const animating = !!motions.length || !!pours.entries.length || !!run && now < run.availableAt;
  const ended = run?.status === 'ended' || expired;
  const blockedEnd = run?.status === 'ended' && run.endReason === 'blocked';
  const board = pours.board;
  // A lifted bottle leaves a faded ghost in its slot showing where it ends up after this pour and
  // every queued reservation. Recomputed on each controller change, so adding or cancelling a
  // reservation updates it at once.
  const lifted = new Set(motions.map(m => m.from));
  const projected = pours.plannedBoard;
  const planned = lifted.size ? projected : board;
  // Correct board, but the final pour animation ran past the deadline: the server (unchanged) does not count it.
  const lateClear = !!run && ended && !blockedEnd && run.cleared < 100 && won(run.board);
  const timerFrozenAt = run && ended ? (blockedEnd ? run.endedAt ?? run.deadline : run.deadline) : null;
  wakeAt.current = nextWake(run, now);
  const disabled = !active || busy || !!error || won(board);
  pours.enabled = !atHome && !disabled && !modal;
  const clockKey = run ? `${run.id}:${run.level}` : null;
  const clockRunning = !atHome && !!run && !ended && (run.status === 'playing' || now < run.availableAt);
  useEffect(() => {
    if (atHome || !run) return;
    const cue = endCue(run, ended, animating);
    const key = `${run.id}:${run.level}:${cue}`;
    if (!cue || lastSoundCue.current === key) return;
    lastSoundCue.current = key;
    if (cue === 'timeout' || cue === 'invalid') audio.stop();
    audio.play(cue);
    if (cue === 'clear') { rewardEffects.current?.clear(awardedScore.current); awardedScore.current = 0; }
  }, [atHome, run, ended, animating, audio]);
  const drag = useBottleDrag({
    disabled: atHome || disabled || !!modal,
    canStart: from => pours.canStart(from),
    canPour: (from, to) => pours.canRequest(from, to),
    onDragStart: () => { audio.play('select'); haptics.play('select'); },
    onTargetEnter: () => audio.play('target'),
    onDrop: (from, to) => { setSelected(null); void pourFrom(from, to); },
  });
  const savedRun = !!run && !run.registered;
  const { canContinue } = menuState(run, now);
  return <div className={'lab-app ' + (!atHome && run ? 'in-game' : 'at-home')} onPointerDownCapture={() => { audio.unlock(); haptics.unlock(); }} onKeyDownCapture={e => { if (e.key === 'Enter' || e.key === ' ') { audio.unlock(); haptics.unlock(); } }}>
    <div className="lab-scenery" aria-hidden="true"/><div className="lab-haze" aria-hidden="true"/>
    <main id="game" className="lab-main">
      {atHome || !run ? <section className="start-screen">
        <div className="start-topbar">
          <div className="lab-badge"><span aria-hidden="true">✦</span> {c.badge}</div>
          <span data-archerlab-account-slot="" className="water-sort-account-slot" />
        </div>
        <h1 className={'game-title' + (uiLang === 'en' ? ' game-title-en' : '')} aria-label={c.title}>{uiLang === 'en' ? <><span>Bubbly</span><span>Lab<span className="title-bubble" aria-hidden="true">✧</span></span></> : <><span>보글보글</span><span>실험실<span className="title-bubble" aria-hidden="true">✧</span></span></>}</h1>
        <p className="start-tagline">{c.tagline}</p>
        <div className="hero-art"><img src="/water-sort/lab-hero.webp?v=2" width="600" height="400" decoding="async" alt="" fetchPriority="high"/><span className="hero-spark spark-a" aria-hidden="true">✦</span><span className="hero-spark spark-b" aria-hidden="true">✧</span></div>
        <div className="start-actions">
          <button className="primary-button play-button" disabled={!ready || busy} onClick={() => { if (savedRun) setModal('restart'); else void perform('start'); }}><span aria-hidden="true">▶</span>{c.newGame}</button>
          <button className="secondary-button continue-button" disabled={!ready || busy || !canContinue} onClick={() => { void perform('resume'); }}><span aria-hidden="true">▶</span>{c.continueGame}</button>
          <div className="start-secondary"><button className="secondary-button" onClick={openRanks}><span aria-hidden="true">♛</span><span>{c.ranking}</span></button><button className="secondary-button" onClick={() => setModal('help')}><span aria-hidden="true">?</span><span>{c.how}</span></button></div>
        </div>
        <p className="start-caption">{c.readyBody}</p>
        <div className="start-footer">
          <div className="lang-switch" role="group" aria-label={c.language}><button type="button" aria-pressed={uiLang === 'ko'} onClick={() => chooseLang('ko')}>KO</button><button type="button" aria-pressed={uiLang === 'en'} onClick={() => chooseLang('en')}>EN</button></div>
          <button className="sound-toggle" aria-pressed={soundOn} onClick={toggleSound}><svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/>{soundOn ? <path d="M16 8q5 4 0 8M19 5q8 7 0 14"/> : <path d="m17 9 5 6m0-6-5 6"/>}</svg><span>{soundOn ? c.soundOn : c.soundOff}</span></button>
          {vibrationSupported && <button type="button" className="sound-toggle vibration-toggle" aria-pressed={vibrationOn} title={c.vibrationHint} onClick={toggleVibration}><svg aria-hidden="true" viewBox="0 0 24 24"><rect x="8" y="3" width="8" height="18" rx="2"/><path d="M5 7q-3 5 0 10m14-10q3 5 0 10M11 17h2"/></svg><span>{vibrationOn ? c.vibrationOn : c.vibrationOff}</span></button>}
          <a className="archerlab-link" href="https://archerlab.dev/"><span aria-hidden="true">↗</span>{c.archerlab}</a>
        </div>
      </section> : <section className="play-screen" aria-label={c.title}>
        <div className="game-hud"><div className="hud-stat stage-stat"><span>{c.stage}</span><strong>{level.toString().padStart(2, '0')}</strong></div><button type="button" className="hud-home" onClick={() => setModal('exit')} aria-label={c.home} title={c.home}><span aria-hidden="true">🏠</span></button><div className="hud-stat score-stat"><span>{c.score}</span><strong data-testid="score">{run.score.toLocaleString()}</strong></div><span data-archerlab-account-slot="" data-account-density="compact" className="water-sort-account-slot hud-account-slot" /></div>
        <Timer key={`${run.id}:${run.level}:${run.deadline}`} deadline={run.deadline} limit={timeLimit(level)} clock={clock} frozenAt={timerFrozenAt} active={active} running={clockRunning} audio={audio} clockKey={clockKey}/>
        <div className="experiment-tray">
          {!!pours.queued.length && <div className="queue-count" role="status">{`${c.queueBadge} ${pours.queued.length}/${MAX_QUEUED_POURS}`}</div>}
          <div className="tray-spark tray-spark-one" aria-hidden="true">✦</div><div className="tray-spark tray-spark-two" aria-hidden="true">✧</div>
          <div className={'board ' + (board.length > 7 ? 'many-tubes' : '')} role="group" aria-label={c.play}>
            {board.map((tube, i) => {
              // Each reservation this bottle is in, with its direction: 1↑ sends, ↓2 receives.
              const orders = pours.queued.flatMap((intent, index) => intent.from === i ? [{ n: index + 1, out: true }] : intent.to === i ? [{ n: index + 1, out: false }] : []);
              const queued = orders.length > 0;
              // A resting bottle that queued pours will fill shows the projected result: what stays is
              // solid and what is still to come is faded. Liquid it will hand on first is left out, so
              // the faded part sits where it will end up.
              const target = projected[i] ?? [], keep = sharedBottom(tube, target);
              const incoming = !lifted.has(i) && target.length > keep ? target.slice(keep) : [];
              const pouring = pours.busy(i);
              const settled = !pouring && complete(tube) && complete(run.board[i] ?? []);
              const ghost = lifted.has(i) ? planned[i] ?? [] : null;
              return <button key={i} data-testid={`bottle-${i}`} data-bottle-index={i} data-reward-color={tube[0]} data-pouring={pouring || undefined} data-queued={queued || undefined} data-ghost={ghost ? ghost.join(',') : undefined} data-incoming={incoming.length ? incoming.join(',') : undefined} disabled={disabled} aria-pressed={selected === i} aria-label={`${uiLang === 'en' ? `Bottle ${i + 1}` : `${i + 1}${c.bottle}`}, ${tube.length ? c.bottomUp + ' ' + tube.map(n => c.colorNames[n]).join(', ') : c.emptyBottle}${settled ? ', ' + c.filled : ''}${incoming.length ? ', ' + c.queueIncoming.replace('{colors}', incoming.map(n => c.colorNames[n]).join(', ')) : ''}${queued ? ', ' + orders.map(o => (o.out ? c.queueSource : c.queueTarget).replace('{n}', String(o.n))).join(', ') : ''}`} className={'bottle-button ' + (selected === i ? 'selected ' : '') + (complete(tube) ? 'complete ' : '') + (motions.some(m => m.from === i) ? 'pour-source ' : '') + (motions.some(m => m.to === i) ? 'pour-target ' : '') + (queued ? 'pour-queued ' : '') + (pouring ? 'in-flight' : '')} onPointerDown={e => drag.onPointerDown(e, i)} onPointerMove={drag.onPointerMove} onPointerUp={drag.onPointerUp} onPointerCancel={drag.onPointerCancel} onLostPointerCapture={drag.onLostPointerCapture} onClick={e => { if (drag.allowClick(e.detail)) void choose(i); }}>
                <span className="tube" ref={node => { tubes.current[i] = node; }}>{incoming.length ? <BottleVisual colors={target} solid={keep} selected={selected === i}/> : <BottleVisual colors={tube} selected={selected === i}/>}{ghost && <span className="bottle-ghost" data-testid={`bottle-ghost-${i}`} aria-hidden="true"><BottleVisual colors={ghost} selected={selected === i} ghost/></span>}</span>
                <AlchemySeal/>
                <span className="drop-cue" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M12 5v14m-6-6 6 6 6-6"/></svg></span>
                <span className={'bottle-status ' + (queued ? 'queue-label' : '') + (orders.length > 2 ? ' queue-many' : '')} aria-hidden="true">{orders.map((o, k) => <span key={o.n} className="queue-entry" data-dir={o.out ? 'out' : 'in'}>{o.out ? `${o.n}↑` : `↓${o.n}`}{k < orders.length - 1 ? '·' : ''}</span>)}</span>
                <BottleCompletion key={`${run.level}:${i}`} ready={settled} color={tube[0]} hideLabel={queued} onCelebrate={celebrateBottle}/>
              </button>;
            })}
          </div>
          {run.status === 'cleared' && !animating && <div className="clear-burst" role="status"><span className="clear-emblem" aria-hidden="true"><svg viewBox="0 0 64 64"><path d="M24 9h16m-12 0v18L14 48q-4 8 6 8h24q10 0 6-8L36 27V9"/><path d="M21 39h22l6 11q2 4-5 4H20q-6 0-4-4z"/><path d="m28 40 4 4 8-9"/></svg></span><strong>{`✦ ${c.success} ✦`}</strong></div>}
        </div>
        <p className={'board-notice ' + ([c.invalid, c.empty, c.blocked, c.queueFull].includes(notice as typeof c.invalid) ? 'visible' : 'sr-only')} role="status">{notice}</p>
      </section>}
      {error && modal !== 'register' && <div className="connection-error" role="alert"><p>{error}</p><button className="secondary-button" disabled={busy} onClick={() => { if (canRetry) retry.current(); else setError(''); }}>{canRetry ? c.retry : c.confirm}</button></div>}
    </main>
    {!!motions.length && <PourAnimation motions={motions} onFinish={finishMotion} onImpact={impactMotion}/>}
    <RewardEffects ref={rewardEffects} audio={audio} haptics={haptics} active={!atHome && !modal && !error && !ended} scope={run ? `${run.id}:${run.level}` : ''}/>
    {!atHome && ended && run && !modal && <Results><span className="result-sticker" aria-hidden="true">{run.cleared === 100 ? '★' : blockedEnd ? '⛔' : '⌛'}</span><p className="result-eyebrow">{run.cleared === 100 ? c.eyebrowAllClear : blockedEnd ? c.eyebrowBlocked : c.eyebrowTimeout}</p><h2 id="result-title">{run.cleared === 100 ? c.allClear : blockedEnd ? c.blockedTitle : c.ended}</h2>{blockedEnd && <p className="blocked-explanation" role="alert">{c.blockedBody}</p>}{lateClear && <p className="late-explanation" role="status">{c.lateClearBody}</p>}<div className="result-score">{run.score.toLocaleString()}<small>{c.point}</small></div><p className="result-stage">{`${c.stage} ${run.level} · ${c.cleared} ${run.cleared}`}</p>{run.registered && <p role="status">{c.registered}</p>}<button className="primary-button" disabled={busy || run.status !== 'ended'} onClick={() => run.registered ? openRanks() : setModal('register')}>{run.registered ? c.ranking : c.register}</button><button className="secondary-button" disabled={busy} onClick={home}>{c.home}</button></Results>}
    {modal === 'exit' && <Modal title={c.homeTitle} onClose={() => setModal(null)}><p>{c.homeBody}</p><div className="confirmation-actions"><button className="secondary-button" onClick={() => setModal(null)}>{c.keepPlaying}</button><button className="primary-button" onClick={home}>{c.leaveGame}</button></div></Modal>}
    {modal === 'restart' && <Modal title={c.restartTitle} onClose={() => setModal(null)}><p>{c.restartBody}</p><div className="confirmation-actions"><button className="secondary-button" onClick={() => setModal(null)}>{c.cancel}</button><button className="primary-button" disabled={busy} onClick={() => { void perform('start'); }}>{c.newGame}</button></div></Modal>}
    {modal === 'help' && <Modal title={c.rulesTitle} onClose={() => setModal(null)}><ol className="rules">{c.rules.map(rule => <li key={rule}>{rule}</li>)}</ol><p className="modal-note">{c.recordRule}</p><p className="keyboard-note">{c.keyboard}</p></Modal>}
    {modal === 'register' && run && <Modal title={c.register} onClose={() => setModal(null)}>{run.registered ? <div className="registration-done"><span aria-hidden="true">★</span><p role="status">{c.registered}</p><button className="primary-button" onClick={openRanks}>{c.ranking}</button><button className="secondary-button" onClick={home}>{c.home}</button></div> : <form className="ranking-form" onSubmit={e => { e.preventDefault(); void perform('register', { nickname }); }}><p>{`${run.score.toLocaleString()}${c.point} · ${c.cleared} ${run.cleared}`}</p><label htmlFor="nickname">{c.nickname}</label><input id="nickname" value={nickname} onChange={e => setNickname(e.target.value)} maxLength={16} required autoComplete="nickname" aria-describedby="nickname-help"/><small id="nickname-help">{c.nicknameHelp}</small><button className="primary-button" disabled={busy}>{busy ? c.submitting : c.register}</button>{error && <p className="form-error" role="alert">{error}</p>}</form>}</Modal>}
    {modal === 'ranking' && <Modal title={c.ranking} onClose={() => setModal(null)}><p>{c.rankRule}</p>{rankState ? <p role="status">{rankState}</p> : rows.length ? <ol className="rank-list">{rows.map((row, i) => <li key={row.id} className={row.id === run?.id ? 'my-rank' : ''}><span className="rank-number">{i + 1}</span><strong>{row.nickname}</strong><span><span>{uiLang === 'en' ? `${row.cleared} ${c.level}` : `${row.cleared}${c.level}`}</span><small>{`${row.score.toLocaleString()}${c.point}`}</small></span></li>)}</ol> : <p>{c.rankEmpty}</p>}{rankState === c.rankError && <button className="secondary-button" onClick={() => { void loadRanks(); }}>{c.retry}</button>}</Modal>}
  </div>;
}
