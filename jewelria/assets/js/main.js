import { BoardModel } from './board.js';
import { scoreBatch } from './score.js';
import { TIME_ATTACK, TIME_LIMIT, BOARD_SIZE } from './stage.js';
import {
  getBestScore,
  loadLocalRanks,
  loadNickname,
  saveLocalRank,
  saveNickname,
  updateBestScore
} from './storage.js';
import { AudioManager } from './audio.js?v=20261128-audio-cache-v1';
import { UI, delay } from './ui.js?v=20260913-crafted-ui-v1&locale=20261103-ja-v1&vfx=20261221-gsap-destroy-v1';
import { trackEvent } from './ga.js';
import { checkBrowserSupport } from './browser-check.js';

const GAME_ID = 'jewelria';
const RANK_API_BASE = 'https://game-api.yama5993.workers.dev';
const RANK_LIMIT = 20;

const query = new URLSearchParams(location.search);
const lang = /\/index-en(?:\.html)?\/?$/.test(location.pathname)
  ? 'en' : query.get('lang') || document.documentElement.lang || 'ko';
document.documentElement.lang = lang.slice(0, 2);

const audio = new AudioManager();
const ui = new UI(lang);
let ranking = null;
let input = null;
let state = null;
let selected = null;
let keyboardGrabbed = false;
let locked = false;
let resolving = false;
let playGeneration = 0;
let timerId = null;
let idleHintTimer = null;
let rankSubmitInFlight = false;
let pausedByRanks = false;

function clearIdleHint() {
  if (idleHintTimer) {
    clearTimeout(idleHintTimer);
    idleHintTimer = null;
  }
  ui.setHintCells(null);
}

function scheduleIdleHint() {
  clearIdleHint();
  if (!canPlay() || resolving || !(state && state.board)) return;
  idleHintTimer = setTimeout(() => {
    idleHintTimer = null;
    if (!canPlay() || resolving || !(state && state.board)) return;
    const move = state.board.findPossibleMove();
    if (move) ui.setHintCells([move.from, move.to]);
  }, 4500);
}

queueMicrotask(boot);

async function boot() {
  ranking = new RankingClient();
  if (!checkBrowserSupport()) ui.showToast(ui.text('이 브라우저에서는 일부 기능이 제한될 수 있습니다.', 'Some features may be limited in this browser.', 'このブラウザでは一部の機能が制限される場合があります。'), 2600);
  let startRequested = query.get('start') === '1';
  on('play-btn', 'click', () => {
    audio.play('button');
    if (input) startGame();
    else startRequested = true;
  });
  on('rank-open-title', 'click', () => {
    startRequested = false;
    openRanks();
  });
  on('rank-close', 'click', closeRanks);
  on('sound-toggle-title', 'click', toggleSound);
  await ui.initBoard();
  input = ui.createInput({
    tap: handleTap,
    swipe: handleSwipe,
    keyboardMove: handleKeyboardMove,
    keyboardConfirm: handleKeyboardConfirm
  });
  input.setEnabled(false);
  bindButtons();
  ui.updateSoundButtons(audio.enabled);
  renderTitle();
  audio.startAmbient('main');
  const unlockFirstGesture = () => {
    audio.unlock().then(() => {
      if (audio.desiredMusic && !audio.music) audio.startAmbient(audio.desiredMusic);
      if (audio.ctx && audio.ctx.state === 'running') {
        document.removeEventListener('pointerdown', unlockFirstGesture, true);
        document.removeEventListener('keydown', unlockFirstGesture, true);
      }
    }).catch(() => {});
  };
  document.addEventListener('pointerdown', unlockFirstGesture, { capture: true, passive: true });
  document.addEventListener('keydown', unlockFirstGesture, { capture: true });
  if (startRequested) startGame();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('./service-worker.js').catch(() => {});
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) pauseGame({ playSound: false });
    if (document.hidden) audio.suspend(); else audio.resume();
  });
  window.addEventListener('pagehide', () => pauseGame({ playSound: false }));
  window.addEventListener('pagehide', () => audio.suspend());
}

function bindButtons() {
  on('home-btn', 'click', goTitle);
  on('pause-btn', 'click', () => {
    pauseGame();
  });
  on('resume-btn', 'click', () => {
    resumeGame();
  });
  on('pause-sound-btn', 'click', toggleSound);
  on('pause-restart-btn', 'click', () => {
    audio.play('button');
    ui.hidePause();
    startGame();
  });
  on('pause-home-btn', 'click', goTitle);
  on('restart-btn', 'click', () => {
    audio.play('button');
    startGame();
  });
  on('rank-open-game', 'click', openRanks);
  on('retry-btn', 'click', () => {
    audio.play('button');
    ui.hideResult();
    startGame();
  });
  on('result-home-btn', 'click', goTitle);
  on('submit-rank-btn', 'click', submitRank);
  on('skip-rank-btn', 'click', () => {
    if (rankSubmitInFlight) return;
    ui.setRankSubmitLoading(false);
    ui.refs.rankSubmit.classList.add('hidden');
    // 등록을 건너뛰었으니 재도전/타이틀 버튼을 노출한다.
    ui.revealResultActions();
  });
}

function renderTitle() {
  ui.renderTitle({ bestScore: getBestScore() });
}

function startGame() {
  playGeneration += 1;
  clearTimer();
  clearIdleHint();
  const board = new BoardModel(BOARD_SIZE);
  board.generateInitial();
  selected = null;
  keyboardGrabbed = false;
  pausedByRanks = false;
  locked = false;
  resolving = false;
  state = {
    status: 'playing',
    stage: TIME_ATTACK,
    board,
    score: 0,
    timeLeft: TIME_LIMIT
  };
  ranking.startSession();
  audio.startAmbient('game');
  ui.setScreen('game');
  ui.updateHUD(state);
  ui.renderBoard(board.grid, selected);
  repairPlayableBoard({ announce: false });
  input.setEnabled(true);
  startTimer();
  scheduleIdleHint();
  trackEvent('jewelria_game_start', { mode: 'time_attack' });
}

function startTimer() {
  clearTimer();
  state.lastTick = Date.now();
  timerId = setInterval(tickTimer, 250);
}

function tickTimer() {
  if (!state || state.status !== 'playing') return;
  const now = Date.now();
  const elapsed = (now - state.lastTick) / 1000;
  state.lastTick = now;
  state.timeLeft = Math.max(0, state.timeLeft - elapsed);
  ui.updateTime(state.timeLeft);
  if (state.timeLeft <= 0) {
    clearTimer();
    if (!locked) endGame();
    else state.timeUp = true; // 보드 연쇄 처리 중이면 처리 완료 후 종료
  }
}

function pauseTimer() {
  if (state && state.status === 'playing') tickTimer();
  clearTimer();
}

function pauseGame({ playSound = true } = {}) {
  if (!state || state.status !== 'playing') return false;
  if (playSound) audio.play('button');
  clearIdleHint();
  locked = true;
  input.setEnabled(false);
  pauseTimer();
  if (state.timeUp || state.timeLeft <= 0) {
    endGame();
    return false;
  }
  state.status = 'paused';
  ui.showPause();
  return true;
}

function resumeGame() {
  if (!state || state.status !== 'paused') return false;
  audio.play('button');
  state.status = 'playing';
  ui.hidePause();
  locked = resolving;
  input.setEnabled(!resolving);
  resumeTimer();
  if (!resolving) scheduleIdleHint();
  return true;
}

function resumeTimer() {
  if (!state || state.status !== 'playing') return;
  startTimer();
}

function clearTimer() {
  if (timerId) {
    clearInterval(timerId);
    timerId = null;
  }
}

function goTitle() {
  playGeneration += 1;
  audio.play('button');
  clearTimer();
  clearIdleHint();
  ui.setLowTimeRatio(0);
  locked = false;
  resolving = false;
  selected = null;
  keyboardGrabbed = false;
  pausedByRanks = false;
  state = null;
  input.setEnabled(false);
  ui.hidePause();
  ui.hideResult();
  ui.setScreen('title');
  renderTitle();
  audio.startAmbient('main');
  const unlockFirstGesture = () => {
    audio.unlock().then(() => {
      if (audio.desiredMusic && !audio.music) audio.startAmbient(audio.desiredMusic);
      if (audio.ctx && audio.ctx.state === 'running') {
        document.removeEventListener('pointerdown', unlockFirstGesture, true);
        document.removeEventListener('keydown', unlockFirstGesture, true);
      }
    }).catch(() => {});
  };
  document.addEventListener('pointerdown', unlockFirstGesture, { capture: true, passive: true });
  document.addEventListener('keydown', unlockFirstGesture, { capture: true });
}

function handleTap(cell) {
  if (!canPlay() || !state.board.inBounds(cell.row, cell.col)) return;
  audio.unlock();
  clearIdleHint();
  keyboardGrabbed = false;
  if (!selected) {
    selected = cell;
    ui.renderBoard(state.board.grid, selected);
    scheduleIdleHint();
    return;
  }
  if (selected.row === cell.row && selected.col === cell.col) {
    selected = null;
    ui.renderBoard(state.board.grid, selected);
    scheduleIdleHint();
    return;
  }
  if (state.board.areAdjacent(selected, cell)) {
    attemptSwap(selected, cell);
    return;
  }
  selected = cell;
  ui.renderBoard(state.board.grid, selected);
  scheduleIdleHint();
}

function handleSwipe(from, to) {
  if (!canPlay() || !state.board.inBounds(to.row, to.col)) return;
  audio.unlock();
  clearIdleHint();
  keyboardGrabbed = false;
  attemptSwap(from, to);
}

function handleKeyboardConfirm() {
  if (!canPlay()) return;
  audio.unlock();
  clearIdleHint();
  if (!selected) {
    selected = { row: 0, col: 0 };
    keyboardGrabbed = true;
  } else {
    keyboardGrabbed = !keyboardGrabbed;
  }
  ui.renderBoard(state.board.grid, selected);
  scheduleIdleHint();
}

function handleKeyboardMove(dir) {
  if (!canPlay()) return;
  audio.unlock();
  clearIdleHint();
  if (!selected) {
    selected = { row: 0, col: 0 };
    keyboardGrabbed = false;
    ui.renderBoard(state.board.grid, selected);
    scheduleIdleHint();
    return;
  }
  const to = { row: selected.row + dir.row, col: selected.col + dir.col };
  if (!state.board.inBounds(to.row, to.col)) {
    scheduleIdleHint();
    return;
  }
  if (keyboardGrabbed) {
    keyboardGrabbed = false;
    attemptSwap(selected, to);
    return;
  }
  selected = to;
  ui.renderBoard(state.board.grid, selected);
  scheduleIdleHint();
}

async function attemptSwap(from, to) {
  if (!canPlay() || !state.board.areAdjacent(from, to)) return;
  clearIdleHint();
  const generation = playGeneration;
  resolving = true;
  locked = true;
  input.setEnabled(false);
  state.board.swap(from, to);
  selected = null;
  ui.renderBoard(state.board.grid, selected);
  await delay(70);
  if (!samePlay(generation)) return;
  const matches = state.board.findMatches();

  if (matches.length === 0) {
    audio.play('invalid');
    await ui.markCells([from, to], 'invalid', 250);
    if (!samePlay(generation)) return;
    state.board.swap(from, to);
    ui.renderBoard(state.board.grid, selected);
    unlockBoard();
    return;
  }

  audio.play('swap');
  ui.updateHUD(state);
  await processMatches(matches, [from, to], generation);
  if (!samePlay(generation)) return;
  await ensurePlayableBoard();
  if (!samePlay(generation)) return;
  finishTurn();
}

async function processMatches(initialMatches, originCells, generation = playGeneration) {
  let matches = initialMatches;
  let combo = 1;
  let guard = 0;
  while (matches.length > 0 && guard < 14) {
    if (!samePlay(generation)) return;
    guard += 1;
    const resolution = state.board.buildResolution(matches, originCells);
    const removalCells = resolution.remove.map((cell) => {
      const gem = state.board.get(cell.row, cell.col);
      return { ...cell, type: ((gem === null || gem === void 0 ? void 0 : gem.type)) || null, special: ((gem === null || gem === void 0 ? void 0 : gem.special)) || null };
    });
    const removedGems = removalCells.filter((cell) => cell.type);
    if (removedGems.length === 0 && resolution.specials.length === 0) break;

    const scoring = scoreBatch({
      removedCount: removedGems.length,
      longest: resolution.longest,
      lineCount: resolution.lineCount,
      specialActivations: resolution.activated.length,
      combo
    });
    state.score += scoring.delta;
    ranking.queueScoreEvent(scoring.event);
    ui.updateHUD(state);
    ui.showCombo(combo, resolution.lineCount, resolution.longest);
    // 한 번에 여러 보석이 매치되면 중심에서 바깥으로 순차적으로 깨지게 한다.
    const breakStagger = removalCells.length > 3
      ? Math.min(70, Math.max(28, Math.round(240 / removalCells.length)))
      : 0;
    ui.spawnMatchEffects(removalCells, {
      combo,
      lineCount: resolution.lineCount,
      longest: resolution.longest,
      specialActivations: resolution.activated.length,
      activated: resolution.activated,
      scoreDelta: scoring.delta,
      stagger: breakStagger
    });
    vibrateMatch(combo, resolution);
    const sfxDetail = {
      lineCount: resolution.lineCount,
      longest: resolution.longest,
      removedCount: removedGems.length,
      specialActivations: resolution.activated.length
    };
    if (resolution.activated.length) {
      audio.play('special', combo, sfxDetail);
    } else if (combo > 1) {
      // 콤보 사운드 위에 매치 효과음을 레이어로 함께 재생
      audio.play('match', combo, sfxDetail);
      audio.play('combo', combo, sfxDetail);
    } else {
      audio.play('match', combo, sfxDetail);
    }

    await Promise.all([
      ui.markCells(removalCells, 'clearing', 320, breakStagger),
      ui.markCells(resolution.specials, 'transforming', 360)
    ]);
    if (!samePlay(generation)) return;
    state.board.removeCells(resolution.remove);
    state.board.placeSpecials(resolution.specials);
    const fallMoves = state.board.collapseAndRefill();
    ui.renderBoard(state.board.grid, null, fallMoves);
    if (fallMoves.length) audio.play('cascade', combo, { fallCount: fallMoves.length });
    await delay(getFallAnimationWait(fallMoves));
    if (!samePlay(generation)) return;

    matches = state.board.findMatches();
    originCells = [];
    combo += 1;
  }
}

async function ensurePlayableBoard() {
  if (!repairPlayableBoard({ announce: true })) return;
  await delay(220);
}

function repairPlayableBoard({ announce = true } = {}) {
  if (!((state === null || state === void 0 ? void 0 : state.board))) return false;
  if (state.board.findMatches().length > 0) return false;
  if (state.board.findPossibleMove()) return false;

  if (announce) ui.showToast(ui.text('맞출 수 있는 보석이 없어 보드를 섞었습니다.', 'No moves left. The board was shuffled.', '動かせるジュエルがないため、盤面をシャッフルしました。'));
  for (let guard = 0; guard < 80; guard += 1) {
    state.board.shuffle();
    if (state.board.findMatches().length === 0 && state.board.findPossibleMove()) break;
  }
  if (!state.board.findPossibleMove()) {
    for (let guard = 0; guard < 80; guard += 1) {
      state.board.shuffle({ preserveSpecials: false });
      if (state.board.findMatches().length === 0 && state.board.findPossibleMove()) break;
    }
  }
  selected = null;
  ui.renderBoard(state.board.grid, null);
  if (announce) ui.playShuffleEffect();
  return true;
}

function finishTurn() {
  // 연쇄 처리 중 제한시간이 끝났다면 처리 완료 후 종료한다.
  if (state.timeUp || state.timeLeft <= 0) {
    endGame();
    return;
  }
  unlockBoard();
}

function unlockBoard() {
  resolving = false;
  if (((state === null || state === void 0 ? void 0 : state.status)) === 'paused') {
    locked = true;
    input.setEnabled(false);
    return;
  }
  // 보드 처리 중 제한시간이 끝났다면 잠금 해제 대신 게임을 종료한다.
  if (state && (state.timeUp || state.timeLeft <= 0)) {
    endGame();
    return;
  }
  locked = false;
  input.setEnabled(true);
  scheduleIdleHint();
}

function getFallAnimationWait(moves) { var __oc0, __oc1, __oc2, __oc3, __oc4;
  if (!((moves === null || moves === void 0 ? void 0 : moves.length))) return 190;
  let longest = 0;
  for (const move of moves) {
    const fromRow = Number((((__oc1 = (__oc0 = move.from) === null || __oc0 === void 0 ? void 0 : __oc0.row) !== null && __oc1 !== void 0 ? __oc1 : move.to.row)));
    const toRow = Number((((__oc3 = (__oc2 = move.to) === null || __oc2 === void 0 ? void 0 : __oc2.row) !== null && __oc3 !== void 0 ? __oc3 : fromRow)));
    const distance = Math.max(1, fromRow < 0 ? toRow + 1.6 : toRow - fromRow);
    const duration = Math.min(920, 380 + distance * 72);
    const stagger = Math.min(160, Number((((__oc4 = move.to) === null || __oc4 === void 0 ? void 0 : __oc4.col)) || 0) * 12 + Math.max(0, 7 - toRow) * 4);
    longest = Math.max(longest, duration + stagger);
  }
  return Math.min(1120, Math.max(520, longest + 70));
}

function endGame() {
  if (!state || state.status === 'result') return;
  clearTimer();
  clearIdleHint();
  ui.setLowTimeRatio(0);
  locked = true;
  resolving = false;
  input.setEnabled(false);
  state.status = 'result';
  state.timeLeft = 0;
  ui.hidePause();
  const prevBest = getBestScore();
  const bestScore = updateBestScore(state.score);
  if (state.score > 0) ui.playFinaleBurst(state.score >= prevBest && state.score > 0);
  audio.play('clear');
  audio.startAmbient('main');
  trackEvent('jewelria_game_over', {
    mode: 'time_attack',
    score: state.score
  });
  rankSubmitInFlight = false;
  ui.showResult({
    score: state.score,
    bestScore,
    nickname: loadNickname()
  });
}

async function submitRank() {
  if (!state || rankSubmitInFlight) return;
  const name = ui.refs.nicknameInput.value.trim().slice(0, 20);
  if (!name) {
    ui.setSubmitStatus(ui.text('닉네임을 입력해 주세요.', 'Please enter a nickname.', 'ニックネームを入力してください。'), 'fail');
    ui.refs.nicknameInput.focus();
    return;
  }
  rankSubmitInFlight = true;
  saveNickname(name);
  ui.setRankSubmitLoading(true, ui.text('등록 중...', 'Submitting...', '登録中...'));
  let submitted = false;
  try {
    saveLocalRank(name, state.score, { mode: 'time_attack', time_limit: TIME_LIMIT });
    const result = await ranking.submit(name, state.score, {
      mode: 'time_attack',
      time_limit: TIME_LIMIT
    });
    submitted = true;
    ui.setSubmitStatus(((result === null || result === void 0 ? void 0 : result.pending)) ? ui.text('기록을 보관했습니다. 연결되면 자동으로 등록합니다.', 'Score saved. It will submit automatically when connected.', 'スコアを保存しました。接続が戻ると自動で登録されます。') : `${ui.text('등록 완료', 'Submitted', '登録完了')}${((result === null || result === void 0 ? void 0 : result.rank)) ? ` (#${result.rank})` : ''}`, 'ok');
  } catch (_err) {
    ui.setSubmitStatus(ui.text('등록에 실패했습니다. 다시 시도해 주세요.', 'Submission failed. Please try again.', '登録できませんでした。もう一度お試しください。'), 'fail');
  } finally {
    rankSubmitInFlight = false;
    ui.setRankSubmitLoading(false);
    if (submitted) {
      ui.refs.nicknameInput.disabled = true;
      ui.refs.submitRankButton.disabled = true;
      ui.refs.skipRankButton.disabled = true;
    }
    // 등록을 마쳤으니 재도전/타이틀 버튼을 노출한다.
    ui.revealResultActions();
  }
}

async function openRanks() {
  audio.play('button');
  if (state && state.status === 'playing') {
    clearIdleHint();
    pauseTimer();
    if (state.timeUp || state.timeLeft <= 0) {
      endGame();
      return;
    }
    state.status = 'paused';
    locked = true;
    input.setEnabled(false);
    pausedByRanks = true;
  }
  ui.showRankLoading();
  const myName = loadNickname();
  try {
    const rows = await ranking.fetchTopRanks();
    ui.renderRanks(rows.length ? rows : localRowsWithRank(), myName);
  } catch (_err) {
    const localRows = localRowsWithRank();
    if (localRows.length) ui.renderRanks(localRows, myName);
    else ui.showRankError();
  }
}

function closeRanks() {
  ui.hideModal(ui.refs.rankModal);
  if (pausedByRanks && state && state.status === 'paused') {
    pausedByRanks = false;
    state.status = 'playing';
    locked = resolving;
    input.setEnabled(!resolving);
    resumeTimer();
    if (!resolving) scheduleIdleHint();
  }
}

function toggleSound() {
  const enabled = audio.toggle();
  ui.updateSoundButtons(enabled);
  if (enabled) audio.play('button');
}

function canPlay() {
  return !!state && state.status === 'playing' && !locked;
}

function samePlay(generation) {
  return generation === playGeneration && !!state && state.status !== 'result';
}

function vibrateMatch(combo, resolution) { var __oc5;
  if (!navigator.vibrate) return;
  const lineCount = Number(((resolution === null || resolution === void 0 ? void 0 : resolution.lineCount)) || 1);
  const longest = Number(((resolution === null || resolution === void 0 ? void 0 : resolution.longest)) || 3);
  const hasSpecial = ((((__oc5 = resolution === null || resolution === void 0 ? void 0 : resolution.activated) === null || __oc5 === void 0 ? void 0 : __oc5.length)) || 0) > 0;
  let pattern = [28, 18, 46];

  if (lineCount > 1 || longest >= 4) pattern = [38, 18, 58, 26, 74];
  if (combo >= 2) pattern = [42, 20, 66, 28, 92, 36, Math.min(150, 84 + combo * 12)];
  if (combo >= 4 || hasSpecial || longest >= 5) pattern = [58, 22, 92, 28, 132, 38, 172];

  try {
    navigator.vibrate(pattern);
  } catch (_err) {}
}

function on(id, eventName, handler) { var __oc6;
  (((__oc6 = document.getElementById(id)) === null || __oc6 === void 0 ? void 0 : __oc6.addEventListener(eventName, handler)));
}

function localRowsWithRank() {
  return loadLocalRanks()
    .sort(compareRankingRows)
    .map((row, index) => ({ ...row, rank: index + 1 }));
}

function compareRankingRows(a, b) {
  return Number(b.score || 0) - Number(a.score || 0)
    || String(a.created_at || '').localeCompare(String(b.created_at || ''));
}

class RankingClient {
  constructor() {
    this.sessionId = null;
    this.sessionPromise = null;
    this.queue = [];
    this.flushPromise = null;
    this.unsupported = false;
    this.syncFailed = false;
  }

  startSession() {
    const token = this.rankRunToken = {};
    this.sessionId = null;
    this.queue = [];
    this.flushPromise = null;
    this.unsupported = false;
    this.syncFailed = false;
    this.sessionPromise = fetch(`${RANK_API_BASE}/score-sessions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify({ game_id: GAME_ID })
    }).then(async (res) => {
      if (token !== this.rankRunToken) return null;
      if (!res.ok) {
        if (res.status === 400 || res.status === 404) this.unsupported = true;
        throw new Error(`rank session ${res.status}`);
      }
      const data = await res.json();
      if (token !== this.rankRunToken) return null;
      this.sessionId = data.session_id || null;
      return this.sessionId;
    }).catch((error) => { var __oc7, __oc8;
      if (token !== this.rankRunToken) return null;
      (((__oc8 = (__oc7 = window.ArcherLabClientErrorReporter) === null || __oc7 === void 0 ? void 0 : __oc7.reportCodeException) === null || __oc8 === void 0 ? void 0 : __oc8.call(__oc7, error, { phase: 'rank-session' }, 'ranking_client_exception')));
      if (!this.unsupported) this.syncFailed = true;
      return null;
    });
  }

  restore(sessionId, unsupported = false) {
    this.rankRunToken = {};
    this.sessionId = sessionId || null;
    this.unsupported = !!unsupported;
    this.syncFailed = !this.sessionId && !this.unsupported;
    this.queue = [];
    this.flushPromise = null;
    this.sessionPromise = this.sessionId ? Promise.resolve(this.sessionId) : null;
  }

  disable() {
    this.rankRunToken = {};
    this.sessionId = null;
    this.sessionPromise = null;
    this.queue = [];
    this.flushPromise = null;
    this.unsupported = true;
    this.syncFailed = false;
  }

  queueScoreEvent(event) { var __oc9;
    if (this.unsupported || this.syncFailed || !event) return;
    (((__oc9 = window.ArcherRanking) === null || __oc9 === void 0 ? void 0 : __oc9.track(GAME_ID, event, this.sessionId)));
    this.queue.push(event);
    this.flush();
  }

  async ensureSession() {
    if (this.unsupported || this.syncFailed) return null;
    if (this.sessionId) return this.sessionId;
    if (!this.sessionPromise) this.startSession();
    return this.sessionPromise;
  }

  async flush() {
    if (this.unsupported || this.syncFailed) return false;
    if (this.flushPromise) return this.flushPromise;
    const token = this.rankRunToken;
    this.flushPromise = (async () => {
      const sessionId = await this.ensureSession();
      if (token !== this.rankRunToken) return false;
      if (!sessionId) return false;
      while (this.queue.length > 0) {
        const batch = this.queue.slice(0, 20);
        const res = await fetch(`${RANK_API_BASE}/score-events`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify({ game_id: GAME_ID, session_id: sessionId, events: batch })
        });
        if (token !== this.rankRunToken) return false;
        if (!res.ok) {
          if (res.status === 400 || res.status === 404) this.unsupported = true;
          throw new Error(`rank event ${res.status}`);
        }
        this.queue.splice(0, batch.length);
      }
      return true;
    })().catch((error) => { var __oc10, __oc11;
      if (token !== this.rankRunToken) return false;
      (((__oc11 = (__oc10 = window.ArcherLabClientErrorReporter) === null || __oc10 === void 0 ? void 0 : __oc10.reportCodeException) === null || __oc11 === void 0 ? void 0 : __oc11.call(__oc10, error, { phase: 'rank-sync' }, 'ranking_client_exception')));
      if (!this.unsupported) this.syncFailed = true;
      return false;
    }).finally(() => {
      if (token === this.rankRunToken) this.flushPromise = null;
    });
    return this.flushPromise;
  }

  async submit(playerName, score, extraData = {}) { var __oc12, __oc13;
    if (window.ArcherRanking) {
      this.queue.forEach(event => window.ArcherRanking.track(GAME_ID, event, this.sessionId));
      return window.ArcherRanking.submit({ game_id: GAME_ID, player_name: playerName,
        score: Math.max(0, Math.floor(score || 0)), session_id: this.sessionId, extra_data: extraData });
    }
    await this.ensureSession();
    const canVerify = this.sessionId && !this.unsupported && !this.syncFailed;
    if (!canVerify) throw new Error('rank verification unavailable');
    const flushed = await this.flush();
    if (!flushed || this.syncFailed) throw new Error('rank score sync failed');
    const submittedScore = Math.max(0, Math.floor(score || 0));
    const body = {
      game_id: GAME_ID,
      player_name: playerName,
      score: submittedScore,
      extra_data: {
        ...extraData,
        session_id: this.sessionId,
        verification_mode: 'session'
      }
    };
    body.session_id = this.sessionId;
    const res = await fetch(`${RANK_API_BASE}/rankings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(body)
    });
    if (!res.ok) throw new Error(`rank submit ${res.status}`);
    const result = await res.json();
    const verifiedScore = Number((((__oc13 = (__oc12 = result === null || result === void 0 ? void 0 : result.score) !== null && __oc12 !== void 0 ? __oc12 : result === null || result === void 0 ? void 0 : result.best_score) !== null && __oc13 !== void 0 ? __oc13 : submittedScore)));
    saveLocalRank(playerName, Number.isFinite(verifiedScore) ? verifiedScore : submittedScore, extraData);
    return result;
  }

  async fetchTopRanks(limit = RANK_LIMIT) {
    const res = await fetch(`${RANK_API_BASE}/rankings?game_id=${encodeURIComponent(GAME_ID)}&limit=${limit}`, {
      headers: { 'Accept': 'application/json' }
    });
    if (!res.ok) throw new Error(`rank fetch ${res.status}`);
    const data = await res.json();
    return Array.isArray(data.rankings) ? data.rankings : [];
  }
}
