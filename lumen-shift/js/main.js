import { gravityIntervalMs } from "./gravity.mjs?v=20260712-stage-speed-v1";
import { RankClient } from "./ranking.mjs?v=20260802-modules-v1&ranking=20261004-ranking-audit-v1";

const COLS = 10;
const ROWS = 20;
const VISIBLE_NEXT = 5;
const SCORE_TABLE = [0, 100, 300, 500, 800];
const STAGE_LINE_GOAL = 14;
const JOURNEY_STAGE_COUNT = 100;
const STORAGE_PREFIX = "lumen-shift";
const TOUCH_CONTROL_POSITION_KEY = "touchControlsPosition:v3";
const TOUCH_CONTROL_POSITION_LEGACY_KEY = "touchControlsPosition:v2";
const TOUCH_CONTROL_KEY_LAYOUT_KEY = "touchControlKeyLayout:v3";
const TOUCH_CONTROL_KEY_LAYOUT_LEGACY_KEY = "touchControlKeyLayout:v2";
function pageLang() {
  const path = (typeof location !== "undefined" && location.pathname) || "";
  if (/index-en(?:\.html)?$/.test(path)) return "en";
  try {
    const requested = new URLSearchParams(location.search).get("lang");
    if (requested === "en" || requested === "ko") return requested;
  } catch (_) {}
  return (document.documentElement.lang || "ko").toLowerCase().startsWith("en") ? "en" : "ko";
}
const PAGE_LANG = pageLang();
const TOUCH_EDIT_LABEL = PAGE_LANG === "en" ? "Edit keys" : "키편집";
const TOUCH_EDIT_DONE_LABEL = PAGE_LANG === "en" ? "Done" : "키편집 종료";
const AUDIO_ASSET_VERSION = "20260705-audio-v9";
const ENABLE_GENERATED_TONE_LOOPS = false;

function audioAsset(path) {
  return `${path}?v=${AUDIO_ASSET_VERSION}`;
}

const FALLBACK_BGM_URL = audioAsset("assets/audio/lumen-temp-bgm.mp3");
const STAGE_MUSIC_DIRS = [
  "stage-01-deep-tide",
  "stage-02-ember-veil",
  "stage-03-bloom-signal",
  "stage-04-void-aurora",
  "stage-05-white-core",
];
const MUSIC_STEM_KEYS = ["base", "pulse", "rhythm", "energy", "lead", "texture", "zone"];
const STAGE_FULL_BGM_URLS = STAGE_MUSIC_DIRS.map((dir) => audioAsset(`assets/audio/music/${dir}/full.mp3`));
const STAGE_STEM_URLS = STAGE_MUSIC_DIRS.map((dir) => Object.fromEntries(
  MUSIC_STEM_KEYS.map((key) => [key, audioAsset(`assets/audio/music/${dir}/${key}.mp3`)]),
));
const MUSIC_STEM_PLAYER_VOLUMES = {
  base: -14,
  pulse: -16,
  rhythm: -15,
  energy: -17,
  lead: -20,
  texture: -18,
  zone: -15,
};

const SFX_URLS = {
  moveA: audioAsset("assets/audio/sfx/piece-move-01.mp3"),
  moveB: audioAsset("assets/audio/sfx/piece-move-02.mp3"),
  rotateA: audioAsset("assets/audio/sfx/piece-rotate-01.mp3"),
  rotateB: audioAsset("assets/audio/sfx/piece-rotate-02.mp3"),
  softDrop: audioAsset("assets/audio/sfx/piece-soft-drop-tick.mp3"),
  hold: audioAsset("assets/audio/sfx/piece-hold.mp3"),
  hardDrop: audioAsset("assets/audio/sfx/piece-hard-drop.mp3"),
  lock: audioAsset("assets/audio/sfx/piece-lock.mp3"),
  lockSoft: audioAsset("assets/audio/sfx/piece-lock-soft.mp3"),
  clear1: audioAsset("assets/audio/sfx/line-clear-1.mp3"),
  clear2: audioAsset("assets/audio/sfx/line-clear-2.mp3"),
  clear3: audioAsset("assets/audio/sfx/line-clear-3.mp3"),
  clear4: audioAsset("assets/audio/sfx/line-clear-4.mp3"),
  combo2: audioAsset("assets/audio/sfx/combo-02.mp3"),
  combo4: audioAsset("assets/audio/sfx/combo-04.mp3"),
  combo8: audioAsset("assets/audio/sfx/combo-08.mp3"),
  chargeSmall: audioAsset("assets/audio/sfx/lumen-charge-small.mp3"),
  chargeFull: audioAsset("assets/audio/sfx/lumen-charge-full.mp3"),
  zoneStart: audioAsset("assets/audio/sfx/lumen-zone-start.mp3"),
  zoneBank: audioAsset("assets/audio/sfx/lumen-zone-line-bank.mp3"),
  zoneBurst: audioAsset("assets/audio/sfx/lumen-zone-burst.mp3"),
  zoneLoop: audioAsset("assets/audio/sfx/lumen-zone-loop.mp3"),
  uiClick: audioAsset("assets/audio/sfx/ui-click.mp3"),
  uiStart: audioAsset("assets/audio/sfx/ui-start.mp3"),
  uiBack: audioAsset("assets/audio/sfx/ui-back.mp3"),
  uiPause: audioAsset("assets/audio/sfx/ui-pause.mp3"),
  uiResume: audioAsset("assets/audio/sfx/ui-resume.mp3"),
  uiSubmit: audioAsset("assets/audio/sfx/ui-submit.mp3"),
  uiRanking: audioAsset("assets/audio/sfx/ui-ranking-open.mp3"),
  uiError: audioAsset("assets/audio/sfx/ui-error.mp3"),
  gameOver: audioAsset("assets/audio/sfx/game-over.mp3"),
};

const STINGER_URLS = {
  stage2: audioAsset("assets/audio/music/stingers/stage-02-enter.mp3"),
  stage3: audioAsset("assets/audio/music/stingers/stage-03-enter.mp3"),
  stage4: audioAsset("assets/audio/music/stingers/stage-04-enter.mp3"),
  stage5: audioAsset("assets/audio/music/stingers/stage-05-enter.mp3"),
  zoneReady: audioAsset("assets/audio/music/stingers/zone-ready.mp3"),
  zoneStart: audioAsset("assets/audio/music/stingers/zone-start.mp3"),
  zoneEndSuccess: audioAsset("assets/audio/music/stingers/zone-end-success.mp3"),
  zoneEndEmpty: audioAsset("assets/audio/music/stingers/zone-end-empty.mp3"),
  gameOver: audioAsset("assets/audio/music/stingers/game-over.mp3"),
};

const STAGES = [
  {
    name: "Deep Tide",
    kind: "tide",
    colors: [0x68e9ff, 0x7cffb0, 0xc9f7ff],
    fxColors: [0x68e9ff, 0x2dd9ff, 0x7cffb0, 0xc9f7ff],
    pieceColors: {
      I: 0x68e9ff,
      O: 0xc9f7ff,
      T: 0x4fb7ff,
      S: 0x7cffb0,
      Z: 0x1fd6c8,
      J: 0x3b84ff,
      L: 0xb8fff5,
    },
    bg: [0x00030a, 0x021c2b],
    accent: 0x68e9ff,
    bpm: 88,
  },
  {
    name: "Ember Veil",
    kind: "ember",
    colors: [0xffd36e, 0xff7a2f, 0xffffff],
    fxColors: [0xffd36e, 0xffa34f, 0xff7a2f, 0xfff0a8],
    pieceColors: {
      I: 0xfff0a8,
      O: 0xffd36e,
      T: 0xffa34f,
      S: 0xff8a3d,
      Z: 0xff5d38,
      J: 0xffba6a,
      L: 0xff6f24,
    },
    bg: [0x080300, 0x2a0b00],
    accent: 0xffd36e,
    bpm: 104,
  },
  {
    name: "Bloom Signal",
    kind: "signal",
    colors: [0xff5bd4, 0x68e9ff, 0x8d6cff],
    fxColors: [0xff5bd4, 0x68e9ff, 0xbf7bff, 0xffb6ef],
    pieceColors: {
      I: 0x68e9ff,
      O: 0xffb6ef,
      T: 0xff5bd4,
      S: 0x8d6cff,
      Z: 0xdf5fff,
      J: 0x4f7dff,
      L: 0xff7ddf,
    },
    bg: [0x05020d, 0x1f0732],
    accent: 0xff5bd4,
    bpm: 112,
  },
  {
    name: "Void Aurora",
    kind: "aurora",
    colors: [0x8d6cff, 0x2dd9ff, 0x7cffb0],
    fxColors: [0x8d6cff, 0x2dd9ff, 0x7cffb0, 0xe2fbff],
    pieceColors: {
      I: 0x2dd9ff,
      O: 0xe2fbff,
      T: 0xb39cff,
      S: 0x7cffb0,
      Z: 0x5ce8d5,
      J: 0x8d6cff,
      L: 0xbfffe0,
    },
    bg: [0x02020b, 0x07143b],
    accent: 0x8d6cff,
    bpm: 118,
  },
  {
    name: "White Core",
    kind: "core",
    colors: [0xffffff, 0x68e9ff, 0xffd36e, 0xff5bd4],
    fxColors: [0xffffff, 0xeaf7ff, 0x68e9ff, 0xffe9a8],
    pieceColors: {
      I: 0xeaf7ff,
      O: 0xffffff,
      T: 0xffe9a8,
      S: 0x8bf4ff,
      Z: 0xffbedf,
      J: 0xb4c7ff,
      L: 0xffd36e,
    },
    bg: [0x030306, 0x1d1d2d],
    accent: 0xffffff,
    bpm: 126,
  },
];

const MODES = {
  journey: {
    label: "Journey",
    lineGoal: STAGE_LINE_GOAL * JOURNEY_STAGE_COUNT,
    stageCount: JOURNEY_STAGE_COUNT,
    stageLineGoal: STAGE_LINE_GOAL,
    ranked: true,
  },
  marathon: { label: "Marathon", ranked: true },
  sprint: { label: "Sprint", lineGoal: 40, ranked: true },
  ultra: { label: "Ultra", timeLimitMs: 180000, ranked: true },
  relax: { label: "Relax", ranked: false, gravityScale: 0.78 },
};

const PIECES = {
  I: { color: 0x68e9ff, matrix: [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]] },
  O: { color: 0xffd36e, matrix: [[1, 1], [1, 1]] },
  T: { color: 0xbf7bff, matrix: [[0, 1, 0], [1, 1, 1], [0, 0, 0]] },
  S: { color: 0x7cffb0, matrix: [[0, 1, 1], [1, 1, 0], [0, 0, 0]] },
  Z: { color: 0xff5d73, matrix: [[1, 1, 0], [0, 1, 1], [0, 0, 0]] },
  J: { color: 0x5d8cff, matrix: [[1, 0, 0], [1, 1, 1], [0, 0, 0]] },
  L: { color: 0xffa85d, matrix: [[0, 0, 1], [1, 1, 1], [0, 0, 0]] },
};

const PIECE_KEYS = Object.keys(PIECES);
const MAX_LOCK_RESETS = 15;
const SRS_KICKS_JLSTZ = {
  "0>1": [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
  "1>0": [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
  "1>2": [[0, 0], [1, 0], [1, 1], [0, -2], [1, -2]],
  "2>1": [[0, 0], [-1, 0], [-1, -1], [0, 2], [-1, 2]],
  "2>3": [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
  "3>2": [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
  "3>0": [[0, 0], [-1, 0], [-1, 1], [0, -2], [-1, -2]],
  "0>3": [[0, 0], [1, 0], [1, -1], [0, 2], [1, 2]],
};
const SRS_KICKS_I = {
  "0>1": [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
  "1>0": [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
  "1>2": [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]],
  "2>1": [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
  "2>3": [[0, 0], [2, 0], [-1, 0], [2, -1], [-1, 2]],
  "3>2": [[0, 0], [-2, 0], [1, 0], [-2, 1], [1, -2]],
  "3>0": [[0, 0], [1, 0], [-2, 0], [1, 2], [-2, -1]],
  "0>3": [[0, 0], [-1, 0], [2, 0], [-1, -2], [2, 1]],
};

function srsKicksFor(type, fromRot, toRot) {
  const key = `${fromRot}>${toRot}`;
  if (type === "I") return SRS_KICKS_I[key] || [[0, 0]];
  return SRS_KICKS_JLSTZ[key] || [[0, 0]];
}

function trimmedMatrix(matrix) {
  let minY = matrix.length;
  let maxY = -1;
  let minX = matrix[0].length;
  let maxX = -1;
  for (let y = 0; y < matrix.length; y += 1) {
    for (let x = 0; x < matrix[y].length; x += 1) {
      if (!matrix[y][x]) continue;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
    }
  }
  if (maxY < minY || maxX < minX) return matrix;
  const out = [];
  for (let y = minY; y <= maxY; y += 1) {
    out.push(matrix[y].slice(minX, maxX + 1));
  }
  return out;
}

function stageCountForMode(mode) {
  return Math.max(1, Math.floor(Number(((mode === null || mode === void 0 ? void 0 : mode.stageCount)) || STAGES.length)));
}

function stageLineGoalForMode(modeKey, mode) {
  if (((mode === null || mode === void 0 ? void 0 : mode.stageLineGoal))) return Math.max(4, Math.floor(mode.stageLineGoal));
  if (((mode === null || mode === void 0 ? void 0 : mode.lineGoal))) return Math.max(4, Math.ceil(mode.lineGoal / stageCountForMode(mode)));
  if (modeKey === "ultra") return 12;
  return STAGE_LINE_GOAL;
}

function stageWindowForLines(lines, modeKey, mode) {
  const goal = stageLineGoalForMode(modeKey, mode);
  const stageCount = stageCountForMode(mode);
  const lineCount = Math.max(0, lines || 0);
  const rawStageOrdinal = Math.floor(lineCount / goal);
  const terminalStageOrdinal = ((mode === null || mode === void 0 ? void 0 : mode.lineGoal)) && lineCount >= mode.lineGoal
    ? stageCount - 1
    : rawStageOrdinal;
  const stageOrdinal = Math.max(0, terminalStageOrdinal);
  const stageIndex = stageOrdinal % STAGES.length;
  const stageStart = stageOrdinal * goal;
  const stageLines = clamp((lines || 0) - stageStart, 0, goal);
  return {
    stageIndex,
    stageOrdinal,
    stageNumber: stageOrdinal + 1,
    stageLines,
    stageLineGoal: goal,
    stageProgress: clamp(stageLines / goal, 0, 1),
  };
}

function stageFxColors(stage) {
  return ((stage === null || stage === void 0 ? void 0 : stage.fxColors)) || ((stage === null || stage === void 0 ? void 0 : stage.colors)) || [((stage === null || stage === void 0 ? void 0 : stage.accent)) || 0xffffff];
}

function stageFxColor(stage, index = 0) {
  const colors = stageFxColors(stage);
  return colors[((index % colors.length) + colors.length) % colors.length] || ((stage === null || stage === void 0 ? void 0 : stage.accent)) || 0xffffff;
}

function stagePieceColor(stage, type, fallback = 0xffffff) { var __oc0, __oc1;
  if (type && (((__oc0 = stage === null || stage === void 0 ? void 0 : stage.pieceColors) === null || __oc0 === void 0 ? void 0 : __oc0[type]))) return stage.pieceColors[type];
  if (type && (((__oc1 = PIECES[type]) === null || __oc1 === void 0 ? void 0 : __oc1.color))) return PIECES[type].color;
  return ((stage === null || stage === void 0 ? void 0 : stage.accent)) || fallback;
}

function stageCellColor(stage, cell, fallback = 0xffffff) {
  return stagePieceColor(stage, ((cell === null || cell === void 0 ? void 0 : cell.type)), ((cell === null || cell === void 0 ? void 0 : cell.color)) || fallback);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function smoothstep(value) {
  const t = clamp(value, 0, 1);
  return t * t * (3 - 2 * t);
}

function formatScore(value) {
  return Math.floor(value || 0).toLocaleString("en-US");
}

function colorToRgb(color) {
  return {
    r: (color >> 16) & 255,
    g: (color >> 8) & 255,
    b: color & 255,
  };
}

function rgba(color, alpha) {
  const { r, g, b } = colorToRgb(color);
  return `rgba(${r},${g},${b},${alpha})`;
}

function cloneMatrix(matrix) {
  return matrix.map((row) => row.slice());
}

function rotateMatrix(matrix, dir) {
  const h = matrix.length;
  const w = matrix[0].length;
  const next = Array.from({ length: w }, () => Array(h).fill(0));
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      if (dir > 0) next[x][h - 1 - y] = matrix[y][x];
      else next[w - 1 - x][y] = matrix[y][x];
    }
  }
  return next;
}

function readStorage(key, fallback = "") {
  try {
    return localStorage.getItem(`${STORAGE_PREFIX}:${key}`) || fallback;
  } catch (_err) {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(`${STORAGE_PREFIX}:${key}`, String(value));
  } catch (_err) {
    // Ignore private-mode storage failures.
  }
}

function removeStorage(key) {
  try {
    localStorage.removeItem(`${STORAGE_PREFIX}:${key}`);
  } catch (_err) {
    // Ignore private-mode storage failures.
  }
}

function cssPx(value) {
  const number = Number.parseFloat(value);
  return Number.isFinite(number) ? number : 0;
}

let cachedSafeAreaInsets = null;
function invalidateSafeAreaInsets() {
  cachedSafeAreaInsets = null;
}

function safeAreaInsets() {
  if (cachedSafeAreaInsets) return cachedSafeAreaInsets;
  if (typeof document === "undefined" || !document.documentElement) return { top: 0, left: 0, right: 0, bottom: 0 };
  const style = getComputedStyle(document.documentElement);
  cachedSafeAreaInsets = {
    top: cssPx(style.getPropertyValue("--safe-top")),
    left: cssPx(style.getPropertyValue("--safe-left")),
    right: cssPx(style.getPropertyValue("--safe-right")),
    bottom: cssPx(style.getPropertyValue("--safe-bottom")),
  };
  return cachedSafeAreaInsets;
}

class AudioDirector {
  constructor() { var __oc2, __ocMute;
    const savedMute = readStorage("muted", "");
    const sharedDisabled = typeof window !== "undefined"
      && ((__ocMute = window.ArcherGames) === null || __ocMute === void 0 ? void 0 : __ocMute.audio)
      && typeof window.ArcherGames.audio.isEnabled === "function"
      && !window.ArcherGames.audio.isEnabled(true);
    this.muted = savedMute ? savedMute === "1" : !!sharedDisabled;
    this.masterGain = null;
    this.masterBaseGain = 0.62;
    this.ready = false;
    this.started = false;
    this.transportClockActive = false;
    this.currentStage = 0;
    this.synths = null;
    this.stemGains = null;
    this.sfxPlayers = {};
    this.stingerPlayers = {};
    this.musicStemPlayers = {};
    this.musicStemOutputs = null;
    this.musicStemStage = 0;
    this.musicStemStarted = false;
    this.musicStemRetryTimer = 0;
    this.zoneLoopPlayer = null;
    this.nativeSfx = this.createNativePools(SFX_URLS);
    this.nativeStingers = this.createNativePools(STINGER_URLS, { defaultSize: 1 });
    this.nativeBackingUrl = this.stageBgmUrl(0);
    this.nativeBacking = this.createNativeAudio(this.nativeBackingUrl, { loop: true, volume: 0.22 });
    this.nativeZoneLoop = (((__oc2 = this.nativeSfx.zoneLoop) === null || __oc2 === void 0 ? void 0 : __oc2[0])) || null;
    this.nativeUnlocked = false;
    this.nativeBackingStarted = false;
    this.nativeBackingError = "";
    this.nativePrimePromise = null;
    this.nativeBackingRetryTimer = 0;
    this.lastStartSfxAt = 0;
    this.musicLoops = [];
    this.backingPlayer = null;
    this.backingStarted = false;
    this.backingReady = false;
    this.backingFilter = null;
    this.backingPulse = 0;
    this.backingDuck = 0;
    this.backingRetryTimer = 0;
    this.phrasePulse = 0;
    this.fillPulse = 0;
    this.stageCuePulse = 0;
    this.musicTension = 0;
    this.arpStep = 0;
    this.energyStep = 0;
    this.inputStep = 0;
    this.arrangement = 0;
    this.gestureHeat = 0;
    this.lastLayer = 0;
    this.transportStart = 0;
    this.timelineStep = 0;
    this.lastBeatIndex = -1;
    this.lastBarIndex = -1;
    this.moveVariant = 0;
    this.rotateVariant = 0;
    this.lastSoftDropAt = 0;
    this.beatPulse = 0;
    this.downbeatPulse = 0;
    this.eventPulse = 0;
    this.clearPulse = 0;
    this.dropPulse = 0;
    this.lastBeatState = {
      ready: false,
      position: 0,
      beat: 0,
      bar: 0,
      sixteenth: 0,
      pulse: 0,
      downbeat: 0,
      phrase: 0,
      fill: 0,
      stageCue: 0,
      event: 0,
      clear: 0,
      drop: 0,
      tension: 0,
      bpm: STAGES[0].bpm,
    };
  }

  async unlock(options = {}) {
    const shouldStartMusic = options.startMusic !== false;
    await this.unlockNativeAudio();
    if (this.ready) {
      if (shouldStartMusic) this.startMusic();
      return;
    }
    const toneGlobal = await this.waitForTone();
    if (!toneGlobal) {
      if (shouldStartMusic) this.startNativeBackingTrack();
      return;
    }
    try {
      await toneGlobal.start();
      const Tone = toneGlobal;
      let master = null;
      try {
        const limiter = new Tone.Limiter(-1.2).toDestination();
        const compressor = new Tone.Compressor({
          threshold: -14,
          ratio: 3.5,
          attack: 0.004,
          release: 0.16,
        }).connect(limiter);
        master = new Tone.Gain(this.muted ? 0 : 0.62).connect(compressor);
        this.masterBaseGain = 0.62;
      } catch (_err) {
        master = new Tone.Gain(this.muted ? 0 : 0.58).toDestination();
        this.masterBaseGain = 0.58;
      }
      this.masterGain = master;
      const delay = new Tone.FeedbackDelay("8n", 0.22).connect(master);
      const reverb = new Tone.Reverb({ decay: 3.2, wet: 0.28 }).connect(master);
      const baseGain = new Tone.Gain(0.1).connect(reverb);
      const pulseGain = new Tone.Gain(0.01).connect(delay);
      const energyGain = new Tone.Gain(0.0).connect(master);
      const zoneGain = new Tone.Gain(0).connect(reverb);
      const hitGain = new Tone.Gain(0.26).connect(master);
      const clearGain = new Tone.Gain(0.72).connect(hitGain);
      const motionGain = new Tone.Gain(0.24).connect(delay);
      const textureGain = new Tone.Gain(0).connect(reverb);
      const rhythmGain = new Tone.Gain(0.0).connect(master);
      const backingGain = new Tone.Gain(0.0).connect(master);
      const leadGain = new Tone.Gain(0.0).connect(delay);
      const stingerGain = new Tone.Gain(0.0).connect(reverb);
      const sfxGain = new Tone.Gain(0.86).connect(master);
      const sampleStingerGain = new Tone.Gain(0.72).connect(reverb);
      const zoneSampleGain = new Tone.Gain(0).connect(reverb);
      let backingInput = backingGain;
      try {
        this.backingFilter = new Tone.Filter({ type: "lowpass", frequency: 6200, Q: 0.45 }).connect(backingGain);
        backingInput = this.backingFilter;
      } catch (_err) {
        this.backingFilter = null;
      }
      const pad = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: "sine" },
        envelope: { attack: 0.08, decay: 0.2, sustain: 0.42, release: 1.4 },
      }).connect(baseGain);
      const pluck = new Tone.Synth({
        oscillator: { type: "triangle" },
        envelope: { attack: 0.005, decay: 0.08, sustain: 0.08, release: 0.16 },
      }).connect(motionGain);
      const bass = new Tone.MembraneSynth({
        pitchDecay: 0.015,
        octaves: 5,
        envelope: { attack: 0.001, decay: 0.25, sustain: 0.02, release: 0.2 },
      }).connect(energyGain);
      const impact = new Tone.MembraneSynth({
        pitchDecay: 0.012,
        octaves: 4.6,
        envelope: { attack: 0.001, decay: 0.2, sustain: 0.01, release: 0.18 },
      }).connect(hitGain);
      const clear = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: "fatsine", count: 2, spread: 12 },
        envelope: { attack: 0.012, decay: 0.14, sustain: 0.12, release: 0.34 },
      }).connect(clearGain);
      const arp = new Tone.Synth({
        oscillator: { type: "fatsine", count: 2, spread: 14 },
        envelope: { attack: 0.004, decay: 0.06, sustain: 0.04, release: 0.18 },
      }).connect(pulseGain);
      const pulse = new Tone.MetalSynth({
        frequency: 190,
        envelope: { attack: 0.001, decay: 0.08, release: 0.04 },
        harmonicity: 3.1,
        modulationIndex: 8,
        resonance: 900,
        octaves: 0.9,
      }).connect(energyGain);
      const kick = new Tone.MembraneSynth({
        pitchDecay: 0.018,
        octaves: 3.2,
        envelope: { attack: 0.001, decay: 0.18, sustain: 0.01, release: 0.12 },
      }).connect(rhythmGain);
      const hat = new Tone.MetalSynth({
        frequency: 320,
        envelope: { attack: 0.001, decay: 0.045, release: 0.02 },
        harmonicity: 4.2,
        modulationIndex: 10,
        resonance: 2100,
        octaves: 0.42,
      }).connect(rhythmGain);
      const shimmer = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: "sine" },
        envelope: { attack: 0.02, decay: 0.08, sustain: 0.24, release: 0.7 },
      }).connect(zoneGain);
      const sparkle = new Tone.Synth({
        oscillator: { type: "amsine", harmonicity: 1.5 },
        envelope: { attack: 0.006, decay: 0.08, sustain: 0.04, release: 0.26 },
      }).connect(textureGain);
      const lead = new Tone.Synth({
        oscillator: { type: "fatsawtooth", count: 2, spread: 10 },
        envelope: { attack: 0.004, decay: 0.08, sustain: 0.08, release: 0.18 },
      }).connect(leadGain);
      const stinger = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: "fatsine", count: 3, spread: 18 },
        envelope: { attack: 0.018, decay: 0.18, sustain: 0.24, release: 1.1 },
      }).connect(stingerGain);
      if (Tone.Player) {
        this.backingPlayer = null;
        this.musicStemOutputs = {
          base: baseGain,
          pulse: pulseGain,
          rhythm: rhythmGain,
          energy: energyGain,
          lead: leadGain,
          texture: textureGain,
          zone: zoneGain,
        };
        if (ENABLE_GENERATED_TONE_LOOPS) this.createStageStemPlayers(Tone, 0);
        this.sfxPlayers = this.createPlayers(Tone, SFX_URLS, sfxGain, {
          zoneLoop: { output: zoneSampleGain, loop: true, fadeIn: 0.16, fadeOut: 0.42, volume: -4 },
        });
        this.zoneLoopPlayer = this.sfxPlayers.zoneLoop || null;
        this.stingerPlayers = this.createPlayers(Tone, STINGER_URLS, sampleStingerGain, {});
      }
      this.stemGains = {
        base: baseGain,
        pulse: pulseGain,
        energy: energyGain,
        zone: zoneGain,
        hit: hitGain,
        motion: motionGain,
        texture: textureGain,
        rhythm: rhythmGain,
        backing: backingGain,
        lead: leadGain,
        stinger: stingerGain,
        sfx: sfxGain,
        sampleStinger: sampleStingerGain,
        zoneSample: zoneSampleGain,
      };
      this.synths = { pad, pluck, bass, impact, clear, arp, pulse, shimmer, sparkle, kick, hat, lead, stinger };
      this.ready = true;
      if (this.backingPlayer && Tone.loaded) {
        Tone.loaded().then(() => {
          this.backingReady = this.isBackingLoaded();
          if (this.started) this.startBackingTrack();
        }).catch(() => {
          this.backingReady = this.isBackingLoaded();
        });
      }
      if (Object.keys(this.musicStemPlayers || {}).length > 0 && Tone.loaded) {
        Tone.loaded().then(() => {
          if (this.started) this.startMusicStems();
        }).catch(() => null);
      }
      if (shouldStartMusic) this.startMusic();
    } catch (_err) {
      this.ready = false;
      if (shouldStartMusic) this.startNativeBackingTrack();
    }
  }

  waitForTone(timeoutMs = 3600) {
    if (window.Tone) return Promise.resolve(window.Tone);
    const startedAt = performance.now();
    return new Promise((resolve) => {
      const tick = () => {
        if (window.Tone) {
          resolve(window.Tone);
          return;
        }
        if (performance.now() - startedAt >= timeoutMs) {
          resolve(null);
          return;
        }
        window.setTimeout(tick, 80);
      };
      tick();
    });
  }

  createNativePools(urls, options = {}) {
    const defaultSize = options.defaultSize || 3;
    return Object.fromEntries(Object.entries(urls).map(([key, url]) => {
      const size = key === "zoneLoop" ? 1 : defaultSize;
      const pool = Array.from({ length: size }, () => this.createNativeAudio(url, {
        loop: key === "zoneLoop",
        volume: key === "zoneLoop" ? 0 : 0.75,
      })).filter(Boolean);
      return [key, pool];
    }).filter(([, pool]) => pool.length > 0));
  }

  createNativeAudio(url, options = {}) { var __oc3;
    if (typeof Audio === "undefined") return null;
    try {
      const audio = new Audio(url);
      audio.preload = "auto";
      audio.loop = !!options.loop;
      audio.volume = (((__oc3 = options.volume) !== null && __oc3 !== void 0 ? __oc3 : 0.75));
      audio.crossOrigin = "anonymous";
      audio.playsInline = true;
      audio.setAttribute("playsinline", "");
      return audio;
    } catch (_err) {
      return null;
    }
  }

  async unlockNativeAudio() { var __oc4, __oc5, __oc6;
    if (this.nativeUnlocked) return;
    if (this.nativePrimePromise) return this.nativePrimePromise;
    const shouldPrimeBacking = this.nativeBacking && this.nativeBacking.paused !== false;
    const candidates = [
      shouldPrimeBacking ? this.nativeBacking : null,
      (((__oc4 = this.nativeSfx.uiStart) === null || __oc4 === void 0 ? void 0 : __oc4[0])),
      (((__oc5 = this.nativeSfx.uiClick) === null || __oc5 === void 0 ? void 0 : __oc5[0])),
      (((__oc6 = this.nativeSfx.hardDrop) === null || __oc6 === void 0 ? void 0 : __oc6[0])),
    ].filter(Boolean);
    this.nativePrimePromise = Promise.all(candidates.map((audio) => this.primeNativeAudio(audio)))
      .catch(() => null)
      .then(() => {
        this.nativeUnlocked = true;
      });
    return this.nativePrimePromise;
  }

  async primeNativeAudio(audio) {
    if (!audio) return;
    if (audio.paused === false) return;
    const previousMuted = audio.muted;
    const previousVolume = audio.volume;
    try {
      audio.muted = true;
      audio.volume = 0;
      const result = audio.play();
      if (((result === null || result === void 0 ? void 0 : result.then))) {
        await Promise.race([result, new Promise((resolve) => setTimeout(resolve, 160))]);
      }
      if (audio.paused === false) {
        audio.pause();
        audio.currentTime = 0;
      }
    } catch (_err) {
      // Some mobile browsers only unlock on the first real play request.
    } finally {
      audio.muted = previousMuted;
      audio.volume = previousVolume;
    }
  }

  dbToVolume(db = 0) {
    return clamp(Math.pow(10, db / 20), 0, 1);
  }

  playNative(poolMap, key, volumeDb = 0, delay = 0) {
    if (this.muted) return false;
    const pool = ((poolMap === null || poolMap === void 0 ? void 0 : poolMap[key]));
    if (!((pool === null || pool === void 0 ? void 0 : pool.length))) return false;
    const indexKey = `nativeIndex_${key}`;
    const index = this[indexKey] || 0;
    this[indexKey] = (index + 1) % pool.length;
    const audio = pool[index % pool.length];
    const run = () => { var __oc7;
      try {
        audio.pause();
        audio.currentTime = 0;
        audio.muted = false;
        audio.volume = this.dbToVolume(volumeDb);
        const result = audio.play();
        (((__oc7 = result === null || result === void 0 ? void 0 : result.catch) === null || __oc7 === void 0 ? void 0 : __oc7.call(result, () => null)));
      } catch (_err) {
        // Native audio fallback is best effort.
      }
    };
    if (delay > 0) window.setTimeout(run, delay * 1000);
    else run();
    return true;
  }

  setNativeVolume(audio, volume) {
    if (!audio) return;
    try {
      audio.volume = clamp(volume, 0, 1);
    } catch (_err) {
      // Native audio fallback is best effort.
    }
  }

  stageStemUrls(index) {
    return STAGE_STEM_URLS[index] || STAGE_STEM_URLS[0] || {};
  }

  createStageStemPlayers(Tone, index = 0) {
    if (!((Tone === null || Tone === void 0 ? void 0 : Tone.Player)) || !this.musicStemOutputs) return;
    this.disposeStageStemPlayers();
    const urls = this.stageStemUrls(index);
    this.musicStemStage = index;
    this.musicStemPlayers = Object.fromEntries(MUSIC_STEM_KEYS.map((key) => { var __oc8;
      const output = this.musicStemOutputs[key];
      const url = urls[key];
      if (!output || !url) return [key, null];
      try {
        const player = new Tone.Player({
          url,
          loop: true,
          fadeIn: 0.08,
          fadeOut: 0.18,
        }).connect(output);
        player.volume.value = (((__oc8 = MUSIC_STEM_PLAYER_VOLUMES[key]) !== null && __oc8 !== void 0 ? __oc8 : -16));
        return [key, player];
      } catch (_err) {
        return [key, null];
      }
    }).filter(([, player]) => !!player));
    this.musicStemStarted = false;
  }

  disposeStageStemPlayers() {
    Object.values(this.musicStemPlayers || {}).forEach((player) => { var __oc9;
      try {
        if (player.state === "started") player.stop();
        (((__oc9 = player.dispose) === null || __oc9 === void 0 ? void 0 : __oc9.call(player)));
      } catch (_err) {
        // Sample stems are decorative.
      }
    });
    this.musicStemPlayers = {};
    this.musicStemStarted = false;
    window.clearTimeout(this.musicStemRetryTimer);
  }

  switchStageStems(index) {
    if (!ENABLE_GENERATED_TONE_LOOPS) return;
    if (!this.ready || !window.Tone || !this.musicStemOutputs) return;
    this.createStageStemPlayers(window.Tone, index);
    if (this.started) this.startMusicStems();
  }

  startMusicStems() {
    const players = Object.values(this.musicStemPlayers || {});
    if (!players.length || this.musicStemStarted || !window.Tone) return;
    const pending = players.some((player) => !this.isPlayerLoaded(player));
    if (pending) {
      window.clearTimeout(this.musicStemRetryTimer);
      this.musicStemRetryTimer = window.setTimeout(() => this.startMusicStems(), 260);
      return;
    }
    try {
      const at = window.Tone.now() + 0.012;
      players.forEach((player) => {
        player.loop = true;
        if (typeof player.sync === "function") player.sync().start(0);
        else player.start(at);
      });
      this.musicStemStarted = true;
    } catch (_err) {
      this.musicStemStarted = false;
    }
  }

  startMusic() {
    if (!this.ready || this.started || !window.Tone) return;
    const Tone = window.Tone;
    this.resetTransportSchedule(Tone);
    if (!ENABLE_GENERATED_TONE_LOOPS) {
      this.startNativeBackingTrack();
      this.started = true;
      this.transportClockActive = false;
      return;
    }
    this.transportClockActive = true;
    const chords = [
      ["C3", "G3", "D4"],
      ["D3", "A3", "E4"],
      ["A2", "E3", "B3"],
      ["F2", "C3", "G3"],
    ];
    const arps = [
      ["C5", "D5", "G5", "A5"],
      ["D5", "E5", "A5", "C6"],
      ["A4", "B4", "E5", "G5"],
      ["F4", "G4", "C5", "E5"],
    ];
    const stageLeads = [
      ["C5", "D5", "G5", "A5", "C6", "D6"],
      ["D5", "E5", "G5", "A5", "D6", "E6"],
      ["A4", "C5", "E5", "G5", "A5", "C6"],
      ["F5", "G5", "A5", "C6", "D6", "F6"],
      ["C5", "E5", "G5", "B5", "D6", "G6"],
    ];
    let step = 0;
    this.musicLoops = [];
    const baseLoop = new Tone.Loop((time) => {
      if (!this.synths) return;
      const arrangement = this.arrangement;
      const chord = chords[step % chords.length];
      this.synths.pad.triggerAttackRelease(chord, "2n", time, 0.08 + arrangement * 0.13);
      if (step % 2 === 0 && arrangement > 0.12) {
        this.synths.bass.triggerAttackRelease(chord[0], "8n", time, 0.16 + arrangement * 0.22);
      }
      step += 1;
    }, "1m");
    const pulseLoop = new Tone.Loop((time) => {
      if (!this.synths) return;
      const arrangement = this.arrangement;
      if (arrangement < 0.14 && this.gestureHeat < 0.18 && this.arpStep % 2 === 1) {
        this.arpStep += 1;
        return;
      }
      const bank = arps[step % arps.length];
      const note = bank[this.arpStep % bank.length];
      this.synths.arp.triggerAttackRelease(note, "32n", time, 0.045 + arrangement * 0.1 + this.gestureHeat * 0.035);
      this.arpStep += 1;
    }, "8n");
    const energyLoop = new Tone.Loop((time) => {
      if (!this.synths) return;
      const arrangement = this.arrangement;
      if (arrangement > 0.28 || this.gestureHeat > 0.42) {
        const every = arrangement > 0.64 ? 1 : 2;
        if (this.energyStep % every === 0) this.synths.pulse.triggerAttackRelease("32n", time, 0.06 + arrangement * 0.12);
      }
      this.energyStep += 1;
    }, "4n");
    const zoneLoop = new Tone.Loop((time) => {
      if (!this.synths) return;
      const chord = chords[(step + 1) % chords.length].map((note) => note.replace(/\d$/, (oct) => String(Number(oct) + 2)));
      this.synths.shimmer.triggerAttackRelease(chord, "16n", time, 0.1);
    }, "2n");
    const textureLoop = new Tone.Loop((time) => {
      if (!this.synths || this.arrangement < 0.46) return;
      const bank = arps[(step + 1) % arps.length];
      const note = bank[(this.arpStep + 2) % bank.length].replace(/\d$/, (oct) => String(Math.min(7, Number(oct) + 1)));
      this.synths.sparkle.triggerAttackRelease(note, "32n", time, 0.035 + this.arrangement * 0.08);
    }, "16n");
    const timelineLoop = new Tone.Loop((time) => {
      if (!this.synths) return;
      const step16 = this.timelineStep % 16;
      const arrangement = this.arrangement;
      if (step16 % 4 === 0) {
        this.beatPulse = 1;
        if (step16 === 0) this.downbeatPulse = 1;
      }
      if (step16 === 0) {
        this.phrasePulse = Math.max(this.phrasePulse, 1);
      }
      if ((step16 === 14 || step16 === 15) && arrangement > 0.5) {
        this.fillPulse = Math.max(this.fillPulse, 0.72);
      }
      if (arrangement > 0.18 && (step16 === 0 || step16 === 8 || this.gestureHeat > 0.7)) {
        this.synths.kick.triggerAttackRelease(step16 === 0 ? "C1" : "G1", "16n", time, 0.08 + arrangement * 0.11);
      }
      if (arrangement > 0.38 && step16 % 2 === 1) {
        this.synths.hat.triggerAttackRelease("64n", time, 0.025 + arrangement * 0.035);
      }
      if (arrangement > 0.68 && (step16 === 6 || step16 === 14)) {
        this.synths.pulse.triggerAttackRelease("32n", time, 0.05 + arrangement * 0.08);
      }
      if (arrangement > 0.52 && (step16 === 3 || step16 === 7 || step16 === 11 || step16 === 15)) {
        const leadBank = stageLeads[this.currentStage % stageLeads.length];
        const note = leadBank[(this.timelineStep + this.currentStage * 2) % leadBank.length];
        this.synths.lead.triggerAttackRelease(note, "32n", time, 0.035 + arrangement * 0.055 + this.gestureHeat * 0.025);
      }
      this.timelineStep = (this.timelineStep + 1) % 64;
    }, "16n");
    this.musicLoops.push(baseLoop, pulseLoop, energyLoop, zoneLoop, textureLoop, timelineLoop);
    this.musicLoops.forEach((loop) => loop.start(0));
    Tone.Transport.bpm.value = STAGES[0].bpm;
    this.transportStart = Tone.now();
    this.timelineStep = 0;
    this.startBackingTrack();
    this.startMusicStems();
    this.startNativeBackingTrack();
    Tone.Transport.start();
    this.started = true;
  }

  resetTransportSchedule(Tone) {
    try {
      this.musicLoops.forEach((loop) => { var __oc10, __oc11;
        try {
          (((__oc10 = loop.stop) === null || __oc10 === void 0 ? void 0 : __oc10.call(loop, 0)));
          (((__oc11 = loop.dispose) === null || __oc11 === void 0 ? void 0 : __oc11.call(loop)));
        } catch (_err) {
          // Decorative music loops can be rebuilt.
        }
      });
    } catch (_err) {
      // Transport cleanup is best effort.
    }
    this.musicLoops = [];
    try {
      Tone.Transport.stop();
      Tone.Transport.cancel(0);
      Tone.Transport.position = 0;
    } catch (_err) {
      // Some mobile browsers lock Transport state until audio is resumed.
    }
    this.transportClockActive = false;
    this.timelineStep = 0;
    this.lastBeatIndex = -1;
    this.lastBarIndex = -1;
  }

  startBackingTrack() {
    if (!this.backingPlayer || this.backingStarted) return;
    if (!this.isBackingLoaded()) {
      this.backingReady = false;
      window.clearTimeout(this.backingRetryTimer);
      this.backingRetryTimer = window.setTimeout(() => this.startBackingTrack(), 320);
      return;
    }
    try {
      window.clearTimeout(this.backingRetryTimer);
      this.backingPlayer.loop = true;
      if (typeof this.backingPlayer.sync === "function") {
        this.backingPlayer.sync().start(0);
      } else {
        this.backingPlayer.start();
      }
      this.backingStarted = true;
      this.backingReady = true;
    } catch (_err) {
      this.backingReady = false;
    }
  }

  isBackingLoaded() { var __oc12, __oc13;
    const player = this.backingPlayer;
    if (!player) return false;
    if (player.loaded === true) return true;
    if ((((__oc12 = player.buffer) === null || __oc12 === void 0 ? void 0 : __oc12.loaded)) === true) return true;
    return Number((((__oc13 = player.buffer) === null || __oc13 === void 0 ? void 0 : __oc13.duration)) || 0) > 0;
  }

  stageBgmUrl(index) {
    return STAGE_FULL_BGM_URLS[index] || FALLBACK_BGM_URL;
  }

  beginUserGestureAudio(index = 0) { var __oc14;
    this.currentStage = index;
    const url = this.stageBgmUrl(index);
    const isSameTrack = this.nativeBackingUrl === url;
    const isAlreadyPlaying = isSameTrack && (((__oc14 = this.nativeBacking) === null || __oc14 === void 0 ? void 0 : __oc14.paused)) === false;
    if (isAlreadyPlaying) {
      this.nativeBacking.volume = Math.max(this.nativeBacking.volume || 0, 0.42);
    } else {
      this.switchNativeBacking(url, { force: true, volume: 0.48 });
    }
    this.startNativeBackingTrack({ fromGesture: true });
    const now = performance.now();
    if (now - this.lastStartSfxAt > 420) {
      this.lastStartSfxAt = now;
      this.playSfx("uiStart", -3);
    }
  }

  recoverBackingFromGesture() {
    if (!this.nativeBacking) return;
    if (this.nativeBacking.paused || !this.nativeBackingStarted) {
      this.startNativeBackingTrack({ fromGesture: true });
    } else {
      this.nativeBacking.volume = Math.max(this.nativeBacking.volume || 0, 0.32);
    }
  }

  scheduleNativeBackingRetry(delay = 180) {
    window.clearTimeout(this.nativeBackingRetryTimer);
    this.nativeBackingRetryTimer = window.setTimeout(() => this.startNativeBackingTrack(), delay);
  }

  switchStageBacking(index) {
    this.switchNativeBacking(this.stageBgmUrl(index), { resume: true, volume: 0.42 });
  }

  switchNativeBacking(url, options = {}) { var __oc15;
    if (!url) return;
    if (!options.force && this.nativeBackingUrl === url) return;
    const audio = this.nativeBacking || this.createNativeAudio(url, { loop: true, volume: 0.22 });
    if (!audio) return;
    const shouldResume = !!options.resume || (!!this.nativeBackingStarted && audio.paused === false);
    const volume = typeof options.volume === "number" ? options.volume : Math.max(audio.volume || 0, shouldResume ? 0.42 : 0.22);
    const existingHandler = audio._lumenBackingErrorHandler;
    if (existingHandler) {
      try {
        audio.removeEventListener("error", existingHandler);
      } catch (_err) {
        // Native backing is best effort.
      }
      audio._lumenBackingErrorHandler = null;
    }
    if (audio._lumenBackingResumeHandlers) {
      try {
        audio.removeEventListener("loadeddata", audio._lumenBackingResumeHandlers.loadeddata);
        audio.removeEventListener("canplay", audio._lumenBackingResumeHandlers.canplay);
      } catch (_err) {
        // Native backing is best effort.
      }
      audio._lumenBackingResumeHandlers = null;
    }
    try {
      audio.pause();
    } catch (_err) {
      // Native backing is best effort.
    }
    this.nativeBackingUrl = url;
    this.nativeBacking = audio;
    this.nativeBackingError = "";
    audio.loop = true;
    audio.volume = volume;
    audio.preload = "auto";
    audio.autoplay = !!shouldResume;
    audio.playsInline = true;
    audio.setAttribute("playsinline", "");
    try {
      audio.src = url;
      (((__oc15 = audio.load) === null || __oc15 === void 0 ? void 0 : __oc15.call(audio)));
    } catch (_err) {
      // Native backing is best effort.
    }
    if (url !== FALLBACK_BGM_URL) {
      const onError = () => {
        this.nativeBackingError = "load_error";
        this.switchNativeBacking(FALLBACK_BGM_URL, { force: true, resume: shouldResume });
      };
      audio._lumenBackingErrorHandler = onError;
      audio.addEventListener("error", onError, { once: true });
    }
    if (shouldResume) {
      const resume = () => {
        if (audio._lumenBackingResumeHandlers) {
          try {
            audio.removeEventListener("loadeddata", audio._lumenBackingResumeHandlers.loadeddata);
            audio.removeEventListener("canplay", audio._lumenBackingResumeHandlers.canplay);
          } catch (_err) {
            // Native backing is best effort.
          }
          audio._lumenBackingResumeHandlers = null;
        }
        this.startNativeBackingTrack();
      };
      audio._lumenBackingResumeHandlers = { loadeddata: resume, canplay: resume };
      audio.addEventListener("loadeddata", resume, { once: true });
      audio.addEventListener("canplay", resume, { once: true });
      this.scheduleNativeBackingRetry(220);
    }
    this.nativeBackingStarted = false;
    this.nativePrimePromise = null;
    if (shouldResume) this.startNativeBackingTrack();
  }

  startNativeBackingTrack() {
    if (this.muted || !this.nativeBacking) return;
    if (this.nativeBackingStarted && this.nativeBacking.paused === false) return;
    const handleFailure = (err) => {
      this.nativeBackingStarted = false;
      const errorName = ((err === null || err === void 0 ? void 0 : err.name)) || "play_failed";
      this.nativeBackingError = errorName;
      if (errorName === "AbortError") {
        this.scheduleNativeBackingRetry(220);
        return;
      }
      const isGestureBlocked = errorName === "NotAllowedError";
      if (!isGestureBlocked && this.nativeBackingUrl !== FALLBACK_BGM_URL) {
        this.switchNativeBacking(FALLBACK_BGM_URL, { force: true, resume: true });
      }
    };
    try {
      this.nativeBacking.loop = true;
      this.nativeBacking.muted = false;
      this.nativeBacking.volume = Math.max(this.nativeBacking.volume || 0, 0.42);
      const result = this.nativeBacking.play();
      const handleSuccess = () => {
        window.clearTimeout(this.nativeBackingRetryTimer);
        this.nativeBackingStarted = true;
        this.nativeBackingError = "";
      };
      if (((result === null || result === void 0 ? void 0 : result.then))) {
        result.then(handleSuccess, handleFailure);
      }
      this.nativeBackingStarted = true;
    } catch (err) {
      handleFailure(err);
    }
  }

  createPlayers(Tone, urls, defaultOutput, overrides = {}) {
    return Object.fromEntries(Object.entries(urls).map(([key, url]) => {
      const config = overrides[key] || {};
      return [key, this.createPlayer(Tone, url, config.output || defaultOutput, config)];
    }).filter(([, player]) => !!player));
  }

  createPlayer(Tone, url, output, options = {}) { var __oc16, __oc17;
    if (!Tone.Player || !url || !output) return null;
    try {
      const player = new Tone.Player({
        url,
        loop: !!options.loop,
        fadeIn: (((__oc16 = options.fadeIn) !== null && __oc16 !== void 0 ? __oc16 : 0.005)),
        fadeOut: (((__oc17 = options.fadeOut) !== null && __oc17 !== void 0 ? __oc17 : 0.035)),
      }).connect(output);
      if (typeof options.volume === "number") player.volume.value = options.volume;
      return player;
    } catch (_err) {
      return null;
    }
  }

  isPlayerLoaded(player) { var __oc18, __oc19;
    if (!player) return false;
    if (player.loaded === true) return true;
    if ((((__oc18 = player.buffer) === null || __oc18 === void 0 ? void 0 : __oc18.loaded)) === true) return true;
    return Number((((__oc19 = player.buffer) === null || __oc19 === void 0 ? void 0 : __oc19.duration)) || 0) > 0;
  }

  playPlayer(player, volumeDb = 0, delay = 0) {
    if (this.muted || !this.ready || !window.Tone || !this.isPlayerLoaded(player)) return false;
    try {
      const time = window.Tone.now() + Math.max(0, delay);
      if (player.state === "started") player.stop(time);
      player.volume.value = volumeDb;
      player.start(time + 0.001);
      return true;
    } catch (_err) {
      try {
        player.start();
        return true;
      } catch (_err) {
        return false;
      }
    }
  }

  setMuted(muted, allowResumeBacking = false) { var __ocAudio;
    this.muted = !!muted;
    writeStorage("muted", this.muted ? "1" : "0");
    if (typeof window !== "undefined"
      && ((__ocAudio = window.ArcherGames) === null || __ocAudio === void 0 ? void 0 : __ocAudio.audio)
      && typeof window.ArcherGames.audio.setEnabled === "function") {
      window.ArcherGames.audio.setEnabled(!this.muted);
    }
    if (this.masterGain && this.masterGain.gain) {
      try {
        this.masterGain.gain.value = this.muted ? 0 : (this.masterBaseGain || 0.62);
      } catch (_err) {}
    }
    if (this.muted) {
      this.wasBackingPlaying = this.wasBackingPlaying || !!(this.nativeBacking && this.nativeBacking.paused === false);
      if (this.nativeBacking && this.nativeBacking.paused === false) {
        try { this.nativeBacking.pause(); } catch (_err) {}
      }
      if (this.nativeZoneLoop && this.nativeZoneLoop.paused === false) {
        this.wasZoneLoopPlaying = true;
        try { this.nativeZoneLoop.pause(); } catch (_err) {}
      }
      if (this.zoneLoopPlayer && this.zoneLoopPlayer.state === "started") {
        this.wasZoneLoopPlaying = true;
        try { this.zoneLoopPlayer.stop(); } catch (_err) {}
        this.rampStem("zoneSample", 0);
      }
    } else if (allowResumeBacking) {
      this.resume(true);
      if (this.nativeBacking && this.nativeBacking.paused) {
        this.startNativeBackingTrack();
      }
    }
    return this.muted;
  }

  suspend() {
    this.wasBackingPlaying = !!(this.nativeBacking && this.nativeBacking.paused === false);
    this.wasZoneLoopPlaying = !!(this.nativeZoneLoop && this.nativeZoneLoop.paused === false)
      || !!(this.zoneLoopPlayer && this.zoneLoopPlayer.state === "started");
    if (this.nativeBacking && this.nativeBacking.paused === false) {
      try { this.nativeBacking.pause(); } catch (_err) {}
    }
    if (this.nativeZoneLoop && this.nativeZoneLoop.paused === false) {
      try { this.nativeZoneLoop.pause(); } catch (_err) {}
    }
    try {
      const ctx = window.Tone && window.Tone.context && (window.Tone.context.rawContext || window.Tone.context);
      if (ctx && ctx.state === "running" && ctx.suspend) ctx.suspend().catch(() => {});
    } catch (_err) {}
  }

  resume(allowBacking = true) {
    if (this.muted) return;
    try {
      const ctx = window.Tone && window.Tone.context && (window.Tone.context.rawContext || window.Tone.context);
      if (ctx && ctx.state === "suspended" && ctx.resume) ctx.resume().catch(() => {});
    } catch (_err) {}
    if (allowBacking && this.wasBackingPlaying && this.nativeBacking && this.nativeBacking.paused) {
      this.wasBackingPlaying = false;
      this.startNativeBackingTrack();
    }
    if (allowBacking && this.wasZoneLoopPlaying) {
      this.wasZoneLoopPlaying = false;
      this.startZoneLoop();
    }
  }

  playSfx(key, volumeDb = 0, delay = 0) { var __oc20;
    if (this.muted) return false;
    if (this.playNative(this.nativeSfx, key, volumeDb, delay)) return true;
    return this.playPlayer((((__oc20 = this.sfxPlayers) === null || __oc20 === void 0 ? void 0 : __oc20[key])), volumeDb, delay);
  }

  playStinger(key, volumeDb = 0, delay = 0) { var __oc21;
    if (this.muted) return false;
    if (this.playNative(this.nativeStingers, key, volumeDb, delay)) return true;
    return this.playPlayer((((__oc21 = this.stingerPlayers) === null || __oc21 === void 0 ? void 0 : __oc21[key])), volumeDb, delay);
  }

  startZoneLoop() { var __oc22, __oc23;
    if (this.muted) return;
    if (this.ready && window.Tone && this.zoneLoopPlayer && this.isPlayerLoaded(this.zoneLoopPlayer)) {
      if (this.nativeZoneLoop) {
        try {
          this.nativeZoneLoop.pause();
          this.nativeZoneLoop.currentTime = 0;
          this.nativeZoneLoop.volume = 0;
        } catch (_err) {}
      }
      try {
        if (this.zoneLoopPlayer.state !== "started") this.zoneLoopPlayer.start(window.Tone.now() + 0.01);
        this.rampStem("zoneSample", 0.34);
      } catch (_err) {
        // Zone loop is decorative.
      }
      return;
    }
    if (this.nativeZoneLoop) {
      try {
        this.nativeZoneLoop.loop = true;
        this.nativeZoneLoop.currentTime = 0;
        this.nativeZoneLoop.volume = 0.18;
        (((__oc23 = (__oc22 = this.nativeZoneLoop.play()) === null || __oc22 === void 0 ? void 0 : __oc22.catch) === null || __oc23 === void 0 ? void 0 : __oc23.call(__oc22, () => null)));
      } catch (_err) {
        // Native zone loop is decorative.
      }
    }
  }

  stopZoneLoop() {
    if (this.nativeZoneLoop) {
      try {
        this.nativeZoneLoop.pause();
        this.nativeZoneLoop.currentTime = 0;
        this.nativeZoneLoop.volume = 0;
      } catch (_err) {
        // Native zone loop is decorative.
      }
    }
    this.rampStem("zoneSample", 0);
    if (!this.zoneLoopPlayer || !window.Tone) return;
    try {
      if (this.zoneLoopPlayer.state === "started") {
        this.zoneLoopPlayer.stop(window.Tone.now() + 0.42);
      }
    } catch (_err) {
      // Zone loop is decorative.
    }
  }

  setStage(index) { var __oc24, __oc25, __oc26, __oc27;
    this.currentStage = index;
    this.switchStageBacking(index);
    this.switchStageStems(index);
    this.stageCuePulse = 1;
    this.musicTension = Math.max(this.musicTension, 0.62);
    this.playStageStinger(index);
    if (!this.transportClockActive || !window.Tone) return;
    try {
      (((__oc25 = (__oc24 = window.Tone.Transport.bpm).cancelScheduledValues) === null || __oc25 === void 0 ? void 0 : __oc25.call(__oc24, window.Tone.now())));
      window.Tone.Transport.bpm.rampTo((((__oc26 = STAGES[index]) === null || __oc26 === void 0 ? void 0 : __oc26.bpm)) || 100, 0.8);
    } catch (_err) {
      window.Tone.Transport.bpm.value = (((__oc27 = STAGES[index]) === null || __oc27 === void 0 ? void 0 : __oc27.bpm)) || 100;
    }
  }

  playStageStinger(index) { var __oc28;
    if (index > 0) this.playStinger(`stage${index + 1}`, -1);
    if (!this.ready || !this.synths || !window.Tone) return;
    const banks = [
      ["C4", "G4", "D5", "G5"],
      ["D4", "A4", "E5", "A5"],
      ["A3", "E4", "C5", "G5"],
      ["F4", "C5", "G5", "C6"],
      ["C4", "G4", "E5", "B5", "D6"],
    ];
    const chord = banks[index % banks.length] || banks[0];
    try {
      const time = this.nextToneTime("4n");
      this.synths.stinger.triggerAttackRelease(chord, "2n", time, 0.18);
      (((__oc28 = this.synths.sparkle) === null || __oc28 === void 0 ? void 0 : __oc28.triggerAttackRelease(chord[chord.length - 1], "16n", time, 0.08)));
    } catch (_err) {
      // Stage stingers are decorative.
    }
  }

  updateMix(snapshot) { var __oc29, __oc30, __oc31, __oc32, __oc33, __oc34, __oc35, __oc36, __oc37, __oc38, __oc39, __oc40;
    if (!this.ready || !this.stemGains || !window.Tone || !snapshot) return;
    const stageCount = Math.max(1, STAGES.length - 1);
    const stageLift = clamp((snapshot.stageIndex || 0) / stageCount, 0, 1);
    const comboLift = clamp((snapshot.combo || 0) / 8, 0, 1);
    const lumenLift = clamp(snapshot.lumen || 0, 0, 1);
    const zoneLift = snapshot.zoneActive ? clamp(0.62 + (snapshot.zoneProgress || 0) * 0.38, 0, 1) : 0;
    const arrangementTarget = clamp((((__oc30 = (__oc29 = snapshot.arrangement) === null || __oc29 === void 0 ? void 0 : __oc29.progress) !== null && __oc30 !== void 0 ? __oc30 : 0)), 0, 1);
    const arrangement = smoothstep(Number.isFinite(arrangementTarget) ? arrangementTarget : 0);
    if (!Number.isFinite(this.arrangement)) this.arrangement = 0;
    this.arrangement += (arrangement - this.arrangement) * 0.22;
    this.gestureHeat = Math.max(0, this.gestureHeat - 0.045);
    this.backingPulse = Math.max(0, this.backingPulse - 0.05);
    this.backingDuck = Math.max(0, this.backingDuck - 0.045);
    this.musicTension = Math.max(0, this.musicTension - 0.035);
    const layer = (((__oc31 = snapshot.arrangement) === null || __oc31 === void 0 ? void 0 : __oc31.layer)) || 0;
    if (layer > this.lastLayer && (((__oc32 = this.synths) === null || __oc32 === void 0 ? void 0 : __oc32.sparkle))) {
      this.lastLayer = layer;
      const liftNotes = ["C6", "E6", "G6", "B6"].slice(0, Math.max(1, Math.min(4, layer)));
      try {
        this.synths.sparkle.triggerAttackRelease(liftNotes[layer % liftNotes.length], "16n", undefined, 0.12);
      } catch (_err) {
        // Ignore decorative lift failures.
      }
    } else if (layer < this.lastLayer) {
      this.lastLayer = layer;
    }
    const energy = clamp(this.arrangement * 0.46 + stageLift * 0.2 + comboLift * 0.34 + lumenLift * 0.24 + zoneLift * 0.48, 0, 1);
    this.rampStem("base", 0.08 + this.arrangement * 0.2 + stageLift * 0.04 + zoneLift * 0.05);
    this.rampStem("pulse", 0.006 + Math.pow(this.arrangement, 1.25) * 0.19 + lumenLift * 0.1 + comboLift * 0.12 + zoneLift * 0.16);
    this.rampStem("energy", 0.004 + energy * 0.28);
    this.rampStem("texture", Math.pow(this.arrangement, 1.75) * 0.18 + zoneLift * 0.08);
    this.rampStem("motion", 0.21 + this.arrangement * 0.08 + this.gestureHeat * 0.05);
    this.rampStem("rhythm", Math.max(0, this.arrangement - 0.12) * 0.16 + comboLift * 0.045 + zoneLift * 0.08);
    this.rampStem("lead", Math.max(0, this.arrangement - 0.44) * 0.16 + comboLift * 0.035 + zoneLift * 0.04);
    this.rampStem("stinger", 0.1 + stageLift * 0.04 + zoneLift * 0.05);
    const beatLift = Math.max((((__oc33 = this.lastBeatState) === null || __oc33 === void 0 ? void 0 : __oc33.pulse)) || 0, (((__oc34 = this.lastBeatState) === null || __oc34 === void 0 ? void 0 : __oc34.downbeat)) || 0) * 0.012;
    const backingDuck = 1 - Math.min(0.38, this.backingDuck * 0.22 + (this.clearPulse || 0) * 0.13 + (this.dropPulse || 0) * 0.09);
    const backingLevel = (0.14 + this.arrangement * 0.2 + zoneLift * 0.07 + beatLift + this.backingPulse * 0.035) * backingDuck;
    this.rampStem("backing", this.backingPlayer ? backingLevel : 0);
    const nativeBackingAudible = this.nativeBackingStarted || (((__oc35 = this.nativeBacking) === null || __oc35 === void 0 ? void 0 : __oc35.paused)) === false;
    if (nativeBackingAudible) this.nativeBackingStarted = true;
    this.setNativeVolume(this.nativeBacking, nativeBackingAudible ? clamp(0.28 + backingLevel * 1.05, 0, 0.58) : 0);
    this.rampStem("zone", zoneLift * 0.42);
    this.rampStem("hit", 0.22 + energy * 0.09);
    this.rampParam((((__oc36 = this.backingFilter) === null || __oc36 === void 0 ? void 0 : __oc36.frequency)), 4200 + this.arrangement * 6200 + zoneLift * 2800 + this.backingPulse * 1600, 0.18);
    if (this.transportClockActive) {
      const targetBpm = ((((__oc37 = snapshot.stage) === null || __oc37 === void 0 ? void 0 : __oc37.bpm)) || (((__oc38 = STAGES[this.currentStage]) === null || __oc38 === void 0 ? void 0 : __oc38.bpm)) || 100) + comboLift * 3 + zoneLift * 5 + this.arrangement * 1.6;
      try {
        (((__oc40 = (__oc39 = window.Tone.Transport.bpm).cancelScheduledValues) === null || __oc40 === void 0 ? void 0 : __oc40.call(__oc39, window.Tone.now())));
        window.Tone.Transport.bpm.rampTo(targetBpm, 0.4);
      } catch (_err) {
        window.Tone.Transport.bpm.value = targetBpm;
      }
    }
  }

  rampStem(key, value) { var __oc41, __oc42, __oc43;
    const stem = (((__oc41 = this.stemGains) === null || __oc41 === void 0 ? void 0 : __oc41[key]));
    if (!stem || !Number.isFinite(value)) return;
    try {
      (((__oc43 = (__oc42 = stem.gain).cancelScheduledValues) === null || __oc43 === void 0 ? void 0 : __oc43.call(__oc42, window.Tone.now())));
      stem.gain.rampTo(value, 0.24);
    } catch (_err) {
      try {
        stem.gain.value = value;
      } catch (_ignore) {}
    }
  }

  rampParam(param, value, time = 0.18) { var __oc44;
    if (!param || !window.Tone || !Number.isFinite(value)) return;
    try {
      (((__oc44 = param.cancelScheduledValues) === null || __oc44 === void 0 ? void 0 : __oc44.call(param, window.Tone.now())));
      if (typeof param.rampTo === "function") param.rampTo(value, time);
      else param.value = value;
    } catch (_err) {
      try {
        param.value = value;
      } catch (_ignore) {}
    }
  }

  nextToneTime(subdivision = "16n", offset = 0.012) { var __oc45, __oc46, __oc47, __oc48;
    if (!window.Tone) return undefined;
    let now = undefined;
    try {
      now = (((__oc48 = (__oc47 = window.Tone).now) === null || __oc48 === void 0 ? void 0 : __oc48.call(__oc47)));
    } catch (_err) {}
    try {
      if (this.transportClockActive && window.Tone.Transport && window.Tone.Transport.state === "started") {
        const scheduled = (((__oc46 = (__oc45 = window.Tone.Transport) === null || __oc45 === void 0 ? void 0 : __oc45.nextSubdivision) === null || __oc46 === void 0 ? void 0 : __oc46.call(__oc45, subdivision)));
        if (Number.isFinite(scheduled) && (!Number.isFinite(now) || scheduled > now)) return scheduled;
      }
    } catch (_err) {
      // Fall back to a near-future absolute time when Transport is not ready.
    }
    if (Number.isFinite(now)) return now + offset;
    return undefined;
  }

  getBeatState(snapshot, dt = 16.67) { var __oc49, __oc50, __oc51, __oc52, __oc53, __oc54, __oc55;
    const bpm = (((__oc49 = snapshot === null || snapshot === void 0 ? void 0 : snapshot.stage) === null || __oc49 === void 0 ? void 0 : __oc49.bpm)) || (((__oc50 = STAGES[this.currentStage]) === null || __oc50 === void 0 ? void 0 : __oc50.bpm)) || STAGES[0].bpm;
    let beatFloat = 0;
    let ready = false;
    if (this.ready && this.started && this.transportClockActive && window.Tone) {
      const Tone = window.Tone;
      const transportBpm = Number((((__oc52 = (__oc51 = Tone.Transport) === null || __oc51 === void 0 ? void 0 : __oc51.bpm) === null || __oc52 === void 0 ? void 0 : __oc52.value)) || bpm);
      const seconds = Number((((__oc53 = Tone.Transport) === null || __oc53 === void 0 ? void 0 : __oc53.seconds)) || 0);
      beatFloat = seconds * transportBpm / 60;
      ready = true;
    } else {
      beatFloat = performance.now() * 0.001 * bpm / 60;
    }
    const beatIndex = Math.floor(beatFloat);
    const barIndex = Math.floor(beatIndex / 4);
    if (beatIndex !== this.lastBeatIndex) {
      this.lastBeatIndex = beatIndex;
      this.beatPulse = Math.max(this.beatPulse, 1);
    }
    if (barIndex !== this.lastBarIndex) {
      this.lastBarIndex = barIndex;
      this.downbeatPulse = Math.max(this.downbeatPulse, 1);
    }
    const decay = dt / 16.67;
    this.beatPulse = Math.max(0, this.beatPulse - 0.12 * decay);
    this.downbeatPulse = Math.max(0, this.downbeatPulse - 0.075 * decay);
    this.phrasePulse = Math.max(0, this.phrasePulse - 0.055 * decay);
    this.fillPulse = Math.max(0, this.fillPulse - 0.12 * decay);
    this.stageCuePulse = Math.max(0, this.stageCuePulse - 0.035 * decay);
    this.eventPulse = Math.max(0, this.eventPulse - 0.08 * decay);
    this.clearPulse = Math.max(0, this.clearPulse - 0.07 * decay);
    this.dropPulse = Math.max(0, this.dropPulse - 0.1 * decay);
    const position = beatFloat - Math.floor(beatFloat);
    this.lastBeatState = {
      ready,
      position,
      beat: beatIndex % 4,
      bar: barIndex,
      sixteenth: Math.floor(beatFloat * 4) % 16,
      pulse: Math.max(this.beatPulse, Math.pow(1 - position, 8) * 0.52),
      downbeat: this.downbeatPulse,
      phrase: this.phrasePulse,
      fill: this.fillPulse,
      stageCue: this.stageCuePulse,
      event: this.eventPulse,
      clear: this.clearPulse,
      drop: this.dropPulse,
      tension: this.musicTension,
      bpm: ready ? Number((((__oc55 = (__oc54 = window.Tone.Transport) === null || __oc54 === void 0 ? void 0 : __oc54.bpm) === null || __oc55 === void 0 ? void 0 : __oc55.value)) || bpm) : bpm,
    };
    return this.lastBeatState;
  }

  move() {
    this.eventPulse = Math.max(this.eventPulse, 0.18);
    const key = this.moveVariant % 2 === 0 ? "moveA" : "moveB";
    this.moveVariant += 1;
    this.playSfx(key, -13);
    this.inputNote(0, "32n", 0.048, 0.2);
  }

  rotate() {
    this.eventPulse = Math.max(this.eventPulse, 0.28);
    const key = this.rotateVariant % 2 === 0 ? "rotateA" : "rotateB";
    this.rotateVariant += 1;
    this.playSfx(key, -10);
    this.inputNote(2, "32n", 0.07, 0.28);
  }

  softDrop() {
    this.eventPulse = Math.max(this.eventPulse, 0.16);
    const now = performance.now();
    if (now - this.lastSoftDropAt > 52) {
      this.lastSoftDropAt = now;
      this.playSfx("softDrop", -17);
    }
    this.inputNote(1, "32n", 0.035, 0.14);
  }

  drop() {
    this.gestureHeat = Math.max(this.gestureHeat, 0.78);
    this.eventPulse = Math.max(this.eventPulse, 0.72);
    this.dropPulse = Math.max(this.dropPulse, 1);
    this.backingPulse = Math.max(this.backingPulse, 0.56);
    this.backingDuck = Math.max(this.backingDuck, 0.68);
    this.playSfx("hardDrop", -2);
    if (this.muted || !this.ready || !this.synths) return;
    try {
      const time = this.nextToneTime("16n");
      this.synths.impact.triggerAttackRelease("C2", "16n", time, 0.34);
      this.inputNote(4, "16n", 0.08, 0.36);
    } catch (_err) {
      // Audio can be interrupted on mobile when the page loses focus.
    }
  }

  lock(cellCount = 0) {
    this.eventPulse = Math.max(this.eventPulse, 0.22);
    this.playSfx(cellCount >= 4 ? "lock" : "lockSoft", -9);
  }

  clear(lines, combo = 0, zoneActive = false) { var __oc56, __oc57;
    const chords = {
      1: ["C5", "G5"],
      2: ["C5", "E5", "G5"],
      3: ["D5", "F5", "A5", "C6"],
      4: ["C5", "E5", "G5", "B5", "D6"],
    };
    const lineKey = `clear${clamp(lines, 1, 4)}`;
    this.playSfx(lineKey, lines >= 4 ? -1 : -3);
    if (combo >= 8) this.playSfx("combo8", -5, 0.05);
    else if (combo >= 4) this.playSfx("combo4", -6, 0.04);
    else if (combo >= 2) this.playSfx("combo2", -7, 0.03);
    if (zoneActive) this.playSfx("zoneBank", -7, 0.02);
    this.gestureHeat = Math.max(this.gestureHeat, 0.48 + lines * 0.09);
    this.eventPulse = Math.max(this.eventPulse, 0.72 + lines * 0.08);
    this.clearPulse = Math.max(this.clearPulse, lines >= 4 ? 1 : 0.68);
    this.beatPulse = Math.max(this.beatPulse, lines >= 4 ? 1 : 0.72);
    this.backingPulse = Math.max(this.backingPulse, lines >= 4 ? 1 : 0.68);
    this.backingDuck = Math.max(this.backingDuck, lines >= 4 ? 1 : 0.72);
    if (this.muted || !this.ready || !this.synths) return;
    try {
      const time = this.nextToneTime("16n");
      (((__oc57 = (__oc56 = this.synths.clear).releaseAll) === null || __oc57 === void 0 ? void 0 : __oc57.call(__oc56)));
      this.synths.clear.triggerAttackRelease(chords[lines] || chords[1], "8n", time, lines >= 4 ? 0.27 : 0.16);
      if (this.synths.sparkle) {
        const lift = lines >= 4 ? ["C6", "E6", "G6", "C7"] : ["C6", "G6"];
        lift.slice(0, Math.min(lift.length, lines + 1)).forEach((note, index) => {
          setTimeout(() => {
            if (this.muted) return;
            try {
              this.synths.sparkle.triggerAttackRelease(note, "32n", undefined, lines >= 4 ? 0.062 : 0.04);
            } catch (_err) {
              // Ignore late sparkle failures.
            }
          }, index * 42);
        });
      }
    } catch (_err) {
      // Keep gameplay responsive even if WebAudio rejects a rapid trigger.
    }
  }

  zoneStart() {
    this.eventPulse = Math.max(this.eventPulse, 1);
    this.downbeatPulse = Math.max(this.downbeatPulse, 1);
    this.backingPulse = Math.max(this.backingPulse, 0.82);
    this.backingDuck = Math.max(this.backingDuck, 0.44);
    this.playSfx("zoneStart", -1);
    this.playStinger("zoneStart", -2);
    this.startZoneLoop();
    this.rampStem("zone", 0.52);
    this.note("C5", "4n", 0.28);
    setTimeout(() => this.note("G5", "4n", 0.22), 80);
  }

  zoneEnd(lines) { var __oc58, __oc59;
    this.stopZoneLoop();
    this.eventPulse = Math.max(this.eventPulse, lines > 0 ? 1 : 0.42);
    this.clearPulse = Math.max(this.clearPulse, lines > 0 ? 1 : 0.35);
    this.backingPulse = Math.max(this.backingPulse, lines > 0 ? 1 : 0.42);
    this.backingDuck = Math.max(this.backingDuck, lines > 0 ? 0.92 : 0.36);
    if (lines > 0) {
      this.playSfx("zoneBurst", -1);
      this.playStinger("zoneEndSuccess", -2);
    } else {
      this.playStinger("zoneEndEmpty", -5);
    }
    if (this.muted || !this.ready || !this.synths) return;
    try {
      const time = this.nextToneTime("8n");
      this.rampStem("zone", 0.04);
      (((__oc59 = (__oc58 = this.synths.clear).releaseAll) === null || __oc59 === void 0 ? void 0 : __oc59.call(__oc58)));
      this.synths.clear.triggerAttackRelease(["C4", "G4", "C5", "E5", "G5"], "2n", time, lines > 0 ? 0.3 : 0.16);
      this.synths.impact.triggerAttackRelease("C2", "4n", time, 0.28);
    } catch (_err) {
      // Ignore mobile audio scheduling errors.
    }
  }

  note(note, duration, velocity) {
    if (this.muted || !this.ready || !this.synths) return;
    try {
      this.synths.pluck.triggerAttackRelease(note, duration, undefined, velocity);
    } catch (_err) {
      // Ignore rapid input audio errors.
    }
  }

  inputNote(offset, duration, velocity, heat) { var __oc60, __oc61;
    if (!this.ready || !this.synths) return;
    const banks = [
      ["C5", "D5", "G5", "A5", "C6", "D6"],
      ["D5", "E5", "A5", "B5", "D6", "E6"],
      ["A4", "C5", "E5", "G5", "A5", "C6"],
      ["F5", "G5", "C6", "D6", "F6", "G6"],
      ["C5", "E5", "G5", "B5", "D6", "G6"],
    ];
    const bank = banks[this.currentStage % banks.length];
    const gridStep = (((__oc61 = (__oc60 = this.lastBeatState) === null || __oc60 === void 0 ? void 0 : __oc60.sixteenth) !== null && __oc61 !== void 0 ? __oc61 : this.timelineStep));
    const note = bank[(gridStep + this.inputStep + offset) % bank.length];
    this.inputStep = (this.inputStep + 1) % 64;
    this.gestureHeat = Math.max(this.gestureHeat, heat);
    this.note(note, duration, velocity + this.arrangement * 0.035);
  }

  ui(kind = "click") {
    const map = {
      click: ["uiClick", -8],
      start: ["uiStart", -3],
      back: ["uiBack", -7],
      pause: ["uiPause", -7],
      resume: ["uiResume", -7],
      ranking: ["uiRanking", -5],
      submit: ["uiSubmit", -5],
      error: ["uiError", -5],
      gameOver: ["gameOver", -3],
    };
    const [key, volume] = map[kind] || map.click;
    this.playSfx(key, volume);
  }
}

class FallingBlockCore {
  constructor(callbacks) {
    this.callbacks = callbacks;
    this.reset("journey");
  }

  reset(modeKey = "journey") { var __oc62, __oc63;
    this.modeKey = modeKey;
    this.mode = MODES[modeKey] || MODES.journey;
    this.grid = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    this.bag = [];
    this.queue = [];
    this.holdType = "";
    this.canHold = true;
    this.score = 0;
    this.lines = 0;
    this.level = 1;
    this.combo = 0;
    this.maxCombo = 0;
    this.stageIndex = 0;
    this.stageOrdinal = 0;
    this.dropTimer = 0;
    this.lockTimer = 0;
    this.lockResets = 0;
    this.lowestY = -2;
    this.lastMoveWasRotate = false;
    this.backToBack = false;
    this.lastTSpin = false;
    this.lockDelay = 520;
    this.elapsed = 0;
    this.status = "playing";
    this.lumen = 0;
    this.zoneActive = false;
    this.zoneTimer = 0;
    this.zoneDuration = 0;
    this.zoneLines = 0;
    this.totalZoneLines = 0;
    this.lastFallAt = 0;
    while (this.queue.length < VISIBLE_NEXT + 1) this.queue.push(this.nextType());
    this.spawn();
    (((__oc63 = (__oc62 = this.callbacks).onStage) === null || __oc63 === void 0 ? void 0 : __oc63.call(__oc62, 0, STAGES[0])));
  }

  nextType() {
    if (this.bag.length === 0) {
      this.bag = PIECE_KEYS.slice();
      for (let i = this.bag.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]];
      }
    }
    return this.bag.pop();
  }

  makePiece(type) {
    const def = PIECES[type];
    const matrix = cloneMatrix(def.matrix);
    const stage = STAGES[this.stageIndex] || STAGES[0];
    return {
      type,
      matrix,
      rotation: 0,
      color: stagePieceColor(stage, type, def.color),
      x: Math.floor((COLS - matrix[0].length) / 2),
      y: type === "I" ? -1 : 0,
    };
  }

  spawn(forcedType = "") { var __oc64, __oc65;
    const type = forcedType || this.queue.shift();
    while (this.queue.length < VISIBLE_NEXT + 1) this.queue.push(this.nextType());
    this.active = this.makePiece(type);
    this.canHold = true;
    this.lockTimer = 0;
    this.dropTimer = 0;
    this.lockResets = 0;
    this.lowestY = this.active.y;
    this.lastMoveWasRotate = false;
    if (this.collides(this.active, 0, 0, this.active.matrix)) {
      if (this.modeKey === "relax") {
        this.grid.splice(0, 5);
        while (this.grid.length < ROWS) this.grid.unshift(Array(COLS).fill(null));
        (((__oc65 = (__oc64 = this.callbacks).onEvent) === null || __oc65 === void 0 ? void 0 : __oc65.call(__oc64, "BREATH")));
      } else {
        this.finish("Game Over");
      }
    }
  }

  tick(dt) {
    if (this.status !== "playing") return;
    this.elapsed += dt;
    if (this.mode.timeLimitMs && this.elapsed >= this.mode.timeLimitMs) {
      this.finish("Time Up");
      return;
    }
    if (this.zoneActive) {
      this.zoneTimer -= dt;
      if (this.zoneTimer <= 0) this.endZone();
    }
    if (this.collides(this.active, 0, 1)) {
      this.lockTimer += dt;
      if (this.lockTimer >= this.lockDelay) {
        this.lockTimer = 0;
        this.lock();
        return;
      }
    } else {
      this.lockTimer = 0;
    }
    this.dropTimer += dt;
    const interval = this.dropInterval();
    if (Number.isFinite(interval) && this.dropTimer >= interval) {
      this.dropTimer = 0;
      this.gravityDown();
    }
  }

  dropInterval() {
    return gravityIntervalMs({
      stageOrdinal: this.stageOrdinal,
      level: this.level,
      combo: this.combo,
      gravityScale: this.mode.gravityScale,
      zoneActive: this.zoneActive,
    });
  }

  speedLevel() {
    return Math.max(1, this.level + this.stageOrdinal);
  }

  collides(piece, dx, dy, matrix = piece.matrix) {
    for (let y = 0; y < matrix.length; y += 1) {
      for (let x = 0; x < matrix[y].length; x += 1) {
        if (!matrix[y][x]) continue;
        const bx = piece.x + x + dx;
        const by = piece.y + y + dy;
        if (bx < 0 || bx >= COLS || by >= ROWS) return true;
        if (by >= 0 && this.grid[by][bx]) return true;
      }
    }
    return false;
  }

  refreshLockDelay() {
    if (!this.collides(this.active, 0, 1)) {
      this.lockTimer = 0;
      return;
    }
    if (this.lockResets < MAX_LOCK_RESETS) {
      this.lockTimer = 0;
      this.lockResets += 1;
    }
  }

  move(dx) { var __oc66, __oc67;
    if (this.status !== "playing") return false;
    if (!this.collides(this.active, dx, 0)) {
      this.active.x += dx;
      this.lastMoveWasRotate = false;
      this.refreshLockDelay();
      (((__oc67 = (__oc66 = this.callbacks).onMove) === null || __oc67 === void 0 ? void 0 : __oc67.call(__oc66)));
      return true;
    }
    return false;
  }

  rotate(dir = 1) { var __oc68, __oc69, __oc70, __oc71;
    if (this.status !== "playing") return false;
    const step = dir >= 0 ? 1 : -1;
    if (this.active.type === "O") {
      (((__oc69 = (__oc68 = this.callbacks).onRotate) === null || __oc69 === void 0 ? void 0 : __oc69.call(__oc68)));
      return true;
    }
    const fromRot = this.active.rotation || 0;
    const toRot = (fromRot + step + 4) % 4;
    const rotated = rotateMatrix(this.active.matrix, step);
    const kicks = srsKicksFor(this.active.type, fromRot, toRot);
    for (const [kx, ky] of kicks) {
      if (!this.collides(this.active, kx, ky, rotated)) {
        this.active.matrix = rotated;
        this.active.rotation = toRot;
        this.active.x += kx;
        this.active.y += ky;
        if (this.active.y > this.lowestY) {
          this.lowestY = this.active.y;
          this.lockResets = 0;
        }
        this.lastMoveWasRotate = true;
        this.refreshLockDelay();
        (((__oc71 = (__oc70 = this.callbacks).onRotate) === null || __oc71 === void 0 ? void 0 : __oc71.call(__oc70)));
        return true;
      }
    }
    return false;
  }

  stepDown(manual = false) { var __oc72, __oc73;
    if (this.status !== "playing") return false;
    if (!this.collides(this.active, 0, 1)) {
      this.active.y += 1;
      if (this.active.y > this.lowestY) {
        this.lowestY = this.active.y;
        this.lockResets = 0;
      }
      this.lastMoveWasRotate = false;
      this.lockTimer = 0;
      if (manual) (((__oc73 = (__oc72 = this.callbacks).onSoftDrop) === null || __oc73 === void 0 ? void 0 : __oc73.call(__oc72)));
      return true;
    }
    if (manual) this.lockTimer = Math.min(this.lockDelay, this.lockTimer + 85);
    return false;
  }

  gravityDown() {
    if (this.status !== "playing") return false;
    if (!this.collides(this.active, 0, 1)) {
      this.active.y += 1;
      if (this.active.y > this.lowestY) {
        this.lowestY = this.active.y;
        this.lockResets = 0;
      }
      this.lastMoveWasRotate = false;
      this.lockTimer = 0;
      return true;
    }
    return false;
  }

  hardDrop() { var __oc74, __oc75;
    if (this.status !== "playing") return;
    let distance = 0;
    while (!this.collides(this.active, 0, 1)) {
      this.active.y += 1;
      distance += 1;
    }
    if (distance > 0) {
      this.lastMoveWasRotate = false;
      if (this.active.y > this.lowestY) this.lowestY = this.active.y;
    }
    (((__oc75 = (__oc74 = this.callbacks).onHardDrop) === null || __oc75 === void 0 ? void 0 : __oc75.call(__oc74, distance)));
    this.lockTimer = 0;
    this.lock();
  }

  hold() { var __oc76, __oc77, __ocBreath, __ocBreathCb;
    if (this.status !== "playing" || !this.canHold || !this.active) return false;
    const current = this.active.type;
    if (this.holdType) {
      const held = this.holdType;
      this.holdType = current;
      this.active = this.makePiece(held);
      this.lockTimer = 0;
      this.dropTimer = 0;
      this.lockResets = 0;
      this.lowestY = this.active.y;
      this.lastMoveWasRotate = false;
      if (this.collides(this.active, 0, 0)) {
        if (this.modeKey === "relax") {
          this.grid.splice(0, 5);
          while (this.grid.length < ROWS) this.grid.unshift(Array(COLS).fill(null));
          (((__ocBreathCb = (__ocBreath = this.callbacks).onEvent) === null || __ocBreathCb === void 0 ? void 0 : __ocBreathCb.call(__ocBreath, "BREATH")));
        } else {
          this.finish("Game Over");
          return false;
        }
      }
    } else {
      this.holdType = current;
      this.spawn();
    }
    this.canHold = false;
    (((__oc77 = (__oc76 = this.callbacks).onHold) === null || __oc77 === void 0 ? void 0 : __oc77.call(__oc76)));
    return true;
  }

  isTSpin() {
    if (!this.active || this.active.type !== "T" || !this.lastMoveWasRotate) return false;
    const cx = this.active.x + 1;
    const cy = this.active.y + 1;
    let corners = 0;
    const checks = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
    for (let i = 0; i < checks.length; i += 1) {
      const bx = cx + checks[i][0];
      const by = cy + checks[i][1];
      if (bx < 0 || bx >= COLS || by >= ROWS || (by >= 0 && this.grid[by][bx])) {
        corners += 1;
      }
    }
    return corners >= 3;
  }

  lock() { var __oc78, __oc79;
    if (this.status !== "playing") return;
    const tSpin = this.isTSpin();
    const lockedCells = [];
    for (let y = 0; y < this.active.matrix.length; y += 1) {
      for (let x = 0; x < this.active.matrix[y].length; x += 1) {
        if (!this.active.matrix[y][x]) continue;
        const bx = this.active.x + x;
        const by = this.active.y + y;
        if (by < 0) {
          this.finish("Game Over");
          return;
        }
        const cellColor = stagePieceColor(STAGES[this.stageIndex], this.active.type, this.active.color);
        this.grid[by][bx] = { type: this.active.type, color: cellColor };
        lockedCells.push({ row: by, col: bx, color: cellColor, type: this.active.type });
      }
    }
    (((__oc79 = (__oc78 = this.callbacks).onLock) === null || __oc79 === void 0 ? void 0 : __oc79.call(__oc78, { cells: lockedCells, type: this.active.type, tSpin })));
    const cleared = this.clearLines(tSpin);
    if (cleared === 0) this.combo = 0;
    this.updateStage();
    if (this.mode.lineGoal && this.lines >= this.mode.lineGoal) {
      this.finish(this.modeKey === "sprint" ? "Sprint Clear" : "Journey Complete");
      return;
    }
    this.spawn();
  }

  clearLines(tSpin = false) { var __oc81, __oc82;
    const rows = [];
    for (let y = 0; y < ROWS; y += 1) {
      if (this.grid[y].every(Boolean)) rows.push(y);
    }
    if (rows.length === 0) return 0;

    const stageWindowBefore = stageWindowForLines(this.lines, this.modeKey, this.mode);
    const cells = rows.flatMap((row) => this.grid[row].map((cell, col) => { var __oc80; return (
({
      row,
      col,
      color: stageCellColor(STAGES[this.stageIndex], cell, (((__oc80 = STAGES[this.stageIndex]) === null || __oc80 === void 0 ? void 0 : __oc80.accent)) || 0xffffff),
      type: ((cell === null || cell === void 0 ? void 0 : cell.type)) || "",
    })
); }));
    this.grid = this.grid.filter((_, index) => !rows.includes(index));
    while (this.grid.length < ROWS) this.grid.unshift(Array(COLS).fill(null));

    const lineCount = rows.length;
    const specialClear = lineCount >= 4 || tSpin;
    const isBackToBack = specialClear && this.backToBack;
    this.backToBack = specialClear;
    this.lastTSpin = tSpin;
    this.lines += lineCount;
    const stageWindowAfter = stageWindowForLines(this.lines, this.modeKey, this.mode);
    this.level = Math.max(1, Math.floor(this.lines / 10) + 1);
    this.combo += 1;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    const comboBonus = Math.max(0, this.combo - 1) * 50 * this.level;
    const delta = SCORE_TABLE[lineCount] * this.level + comboBonus;
    this.score += delta;
    const previousLumen = this.lumen;
    this.lumen = clamp(this.lumen + lineCount * 0.11 + (lineCount >= 4 ? 0.09 : 0) + (tSpin ? 0.08 : 0), 0, 1);
    const lumenReady = previousLumen < 0.3 && this.lumen >= 0.3;
    if (this.zoneActive) {
      this.zoneLines += lineCount;
      this.totalZoneLines += lineCount;
    }
    (((__oc82 = (__oc81 = this.callbacks).onClear) === null || __oc82 === void 0 ? void 0 : __oc82.call(__oc81, {
        rows,
        cells,
        lines: lineCount,
        delta,
        combo: this.combo,
        level: this.level,
        score: this.score,
        zoneActive: this.zoneActive,
        lumenReady,
        tSpin,
        backToBack: isBackToBack,
        stageCleared: stageWindowAfter.stageOrdinal > stageWindowBefore.stageOrdinal,
        stageWindowBefore,
        stageWindowAfter,
    })));
    return lineCount;
  }

  updateStage() { var __oc83, __oc84, __oc85;
    const stageWindow = stageWindowForLines(this.lines, this.modeKey, this.mode);
    const nextStage = stageWindow.stageIndex;
    const nextStageOrdinal = stageWindow.stageOrdinal;
    if (nextStage !== this.stageIndex || nextStageOrdinal !== this.stageOrdinal) {
      this.stageIndex = nextStage;
      this.stageOrdinal = nextStageOrdinal;
      if ((((__oc83 = this.active) === null || __oc83 === void 0 ? void 0 : __oc83.type))) {
        this.active.color = stagePieceColor(STAGES[nextStage], this.active.type, this.active.color);
      }
      (((__oc85 = (__oc84 = this.callbacks).onStage) === null || __oc85 === void 0 ? void 0 : __oc85.call(__oc84, nextStage, STAGES[nextStage], stageWindow)));
    }
  }

  activateZone() { var __oc86, __oc87;
    if (this.status !== "playing" || this.zoneActive || this.lumen < 0.3) return false;
    this.zoneActive = true;
    this.zoneDuration = 5600 + this.lumen * 7600;
    this.zoneTimer = this.zoneDuration;
    this.dropTimer = 0;
    this.lumen = 0;
    this.zoneLines = 0;
    (((__oc87 = (__oc86 = this.callbacks).onZoneStart) === null || __oc87 === void 0 ? void 0 : __oc87.call(__oc86)));
    return true;
  }

  endZone() { var __oc88, __oc89, __oc90, __oc91;
    if (!this.zoneActive) return;
    this.zoneActive = false;
    const zoneLines = this.zoneLines;
    this.zoneTimer = 0;
    this.zoneDuration = 0;
    this.zoneLines = 0;
    if (zoneLines > 0) {
      const delta = zoneLines * zoneLines * 42 * this.level + zoneLines * 120;
      this.score += delta;
      (((__oc89 = (__oc88 = this.callbacks).onZoneEnd) === null || __oc89 === void 0 ? void 0 : __oc89.call(__oc88, { lines: zoneLines, delta, level: this.level, score: this.score })));
    } else {
      (((__oc91 = (__oc90 = this.callbacks).onZoneEnd) === null || __oc91 === void 0 ? void 0 : __oc91.call(__oc90, { lines: 0, delta: 0, level: this.level, score: this.score })));
    }
  }

  finish(title) { var __oc92, __oc93;
    if (this.status === "finished") return;
    if (this.zoneActive) this.endZone();
    this.status = "finished";
    (((__oc93 = (__oc92 = this.callbacks).onFinish) === null || __oc93 === void 0 ? void 0 : __oc93.call(__oc92, title, this.snapshot())));
  }

  togglePause() {
    if (this.status === "playing") {
      this.status = "paused";
      return "paused";
    }
    if (this.status === "paused") {
      this.status = "playing";
      return "playing";
    }
    return this.status;
  }

  ghostPiece() {
    const ghost = {
      ...this.active,
      matrix: this.active.matrix,
    };
    while (!this.collides(ghost, 0, 1, ghost.matrix)) ghost.y += 1;
    return ghost;
  }

  arrangementState() {
    const modeGoal = this.mode.lineGoal || (this.modeKey === "ultra" ? 80 : 90);
    const lineProgress = clamp(this.lines / Math.max(1, modeGoal), 0, 1);
    const stageWindow = stageWindowForLines(this.lines, this.modeKey, this.mode);
    const visualLiftStage = Math.min(stageWindow.stageOrdinal, STAGES.length - 1);
    const stageProgress = clamp((visualLiftStage + stageWindow.stageProgress) / Math.max(1, STAGES.length - 1), 0, 1);
    const comboLift = clamp(this.combo / 10, 0, 1);
    const lumenLift = clamp(this.lumen, 0, 1);
    const zoneProgress = this.zoneActive ? clamp(1 - this.zoneTimer / Math.max(1, this.zoneDuration), 0, 1) : 0;
    const zoneLift = this.zoneActive ? clamp(0.55 + zoneProgress * 0.45, 0, 1) : 0;
    const progress = clamp(0.035 + lineProgress * 0.48 + stageProgress * 0.22 + comboLift * 0.12 + lumenLift * 0.12 + zoneLift * 0.22, 0, 1);
    return {
      progress,
      layer: clamp(Math.floor(progress * 5.1), 0, 5),
      lineProgress,
      phrase: Math.floor(this.lines / 4) % 4,
    };
  }

  snapshot() {
    const arrangement = this.arrangementState();
    const stageWindow = stageWindowForLines(this.lines, this.modeKey, this.mode);
    let danger = false;
    for (let y = 0; y < 4 && !danger; y += 1) {
      if (this.grid[y] && this.grid[y].some(Boolean)) danger = true;
    }
    const lockProgress = this.active && this.collides(this.active, 0, 1)
      ? clamp(this.lockTimer / Math.max(1, this.lockDelay), 0, 1)
      : 0;
    return {
      modeKey: this.modeKey,
      mode: this.mode,
      grid: this.grid,
      active: this.active,
      ghost: this.ghostPiece(),
      queue: this.queue.slice(0, VISIBLE_NEXT),
      holdType: this.holdType,
      canHold: this.canHold,
      lockProgress,
      danger,
      score: this.score,
      lines: this.lines,
      level: this.level,
      combo: this.combo,
      maxCombo: this.maxCombo,
      backToBack: this.backToBack,
      lastTSpin: this.lastTSpin,
      stageIndex: this.stageIndex,
      stageOrdinal: this.stageOrdinal,
      stageNumber: stageWindow.stageNumber,
      stage: STAGES[this.stageIndex],
      stageLines: stageWindow.stageLines,
      stageLineGoal: stageWindow.stageLineGoal,
      stageProgress: stageWindow.stageProgress,
      speedLevel: this.speedLevel(),
      lumen: this.lumen,
      zoneActive: this.zoneActive,
      zoneTimer: this.zoneTimer,
      zoneDuration: this.zoneDuration,
      zoneProgress: this.zoneActive ? 1 - this.zoneTimer / Math.max(1, this.zoneDuration) : 0,
      zoneLines: this.zoneLines,
      totalZoneLines: this.totalZoneLines,
      elapsed: this.elapsed,
      status: this.status,
      arrangement,
    };
  }
}

class PixiView {
  constructor(root) {
    this.root = root;
    this.quality = this.detectQuality();
    this.motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
    this.particles = [];
    this.meteors = [];
    this.clearWaves = [];
    this.beams = [];
    this.dropTrails = [];
    this.impactRings = [];
    this.rowSweeps = [];
    this.clearCores = [];
    this.clearTiles = [];
    this.lightFields = [];
    this.lockFlashes = [];
    this.shockBands = [];
    this.screenBursts = [];
    this.clearRays = [];
    this.resonancePips = [];
    this.swarm = [];
    this.swarmSprites = [];
    this.sparkSprites = [];
    this.blockSprites = [];
    this.sparkCursor = 0;
    this.blockCursor = 0;
    this.particleTextures = null;
    this.particleAtlas = null;
    this.blockTextures = null;
    this.blockTextureAtlas = null;
    this.bgPlate = null;
    this.bgPlateTexture = null;
    this.bgPlateFallbackTexture = null;
    this.stageArtTextures = {};
    this.distortionSprite = null;
    this.distortionFilter = null;
    this.bgStars = [];
    this.stageIndex = 0;
    this.stagePulse = 0;
    this.stageTitleState = null;
    this.stageTitleBand = null;
    this.stageTitleText = null;
    this.hudTextLayer = null;
    this.holdLabelText = null;
    this.nextLabelText = null;
    this.zoneBannerText = null;
    this.zonePulse = 0;
    this.beat = 0;
    this.beatHit = 0;
    this.comboPulse = 0;
    this.worldSurge = 0;
    this.arrangement = 0;
    this.arrangementLayer = 0;
    this.phrasePulse = 0;
    this.inputHeat = 0;
    this.chromaticPulse = 0;
    this.stageTransition = null;
    this.swarmTick = 0;
    this.flash = 0;
    this.shake = 0;
    this.cameraPulse = 0;
    this.cameraRoll = 0;
    this.lastLayoutKey = "";
  }

  detectQuality() {
    const coarse = matchMedia("(pointer: coarse)").matches;
    const small = Math.min(window.innerWidth, window.innerHeight) < 420;
    return {
      coarse,
      small,
      dpr: Math.min(window.devicePixelRatio || 1, coarse ? 1.25 : 1.85),
      bgStars: coarse ? (small ? 128 : 180) : 360,
      swarmParticles: coarse ? (small ? 1240 : 1780) : 4200,
      glowParticles: coarse ? (small ? 300 : 460) : 1120,
      maxParticles: coarse ? (small ? 560 : 780) : 1560,
    };
  }

  async init(onFrame) {
    if (!window.PIXI) throw new Error("PixiJS is required");
    this.app = new window.PIXI.Application();
    await this.app.init({
      resizeTo: this.root,
      backgroundAlpha: 0,
      antialias: true,
      autoDensity: true,
      resolution: this.quality.dpr,
      powerPreference: "high-performance",
    });
    this.root.appendChild(this.app.canvas || this.app.view);

    this.bg = new window.PIXI.Graphics();
    this.bgPlate = new window.PIXI.Sprite(window.PIXI.Texture.EMPTY);
    this.bgPlate.eventMode = "none";
    this.distortionSprite = new window.PIXI.Sprite(this.makeNoiseTexture());
    this.distortionSprite.eventMode = "none";
    this.distortionSprite.alpha = 0;
    this.bloomLayer = this.makeParticleLayer();
    this.swarmLayer = this.makeParticleLayer();
    this.board = new window.PIXI.Graphics();
    this.blockLayer = new window.PIXI.Container();
    this.blockLayer.eventMode = "none";
    this.glow = new window.PIXI.Graphics();
    this.fx = new window.PIXI.Graphics();
    this.sparkLayer = this.makeParticleLayer();
    this.glareLayer = new window.PIXI.Graphics();
    this.flashLayer = new window.PIXI.Graphics();
    this.hudTextLayer = new window.PIXI.Container();
    this.hudTextLayer.eventMode = "none";
    this.holdLabelText = this.makePanelText("HOLD", 10);
    this.nextLabelText = this.makePanelText("NEXT", 10);
    this.zoneBannerText = this.makePanelText("", 12);
    this.hudTextLayer.addChild(this.holdLabelText, this.nextLabelText, this.zoneBannerText);
    this.stageTitleLayer = new window.PIXI.Container();
    this.stageTitleLayer.eventMode = "none";
    this.stageTitleBand = new window.PIXI.Graphics();
    this.stageTitleText = this.makeStageTitleText();
    this.stageTitleLayer.addChild(this.stageTitleBand, this.stageTitleText);
    this.stageTitleLayer.visible = false;
    this.setAdditive(this.bloomLayer);
    this.setAdditive(this.swarmLayer);
    this.setAdditive(this.glow);
    this.setAdditive(this.sparkLayer);
    this.setAdditive(this.glareLayer);
    this.app.stage.addChild(this.bg, this.bgPlate, this.bloomLayer, this.swarmLayer, this.board, this.blockLayer, this.hudTextLayer, this.glow, this.fx, this.sparkLayer, this.glareLayer, this.flashLayer, this.distortionSprite, this.stageTitleLayer);
    this.makeParticleTextures();
    this.makeBlockTextures();
    this.makeStageArtTextures();
    await this.loadStagePlate();
    this.applyBloomFilters();
    this.seedStars();
    this.seedSwarm();
    this.buildSwarmSprites();
    this.buildSparkSprites();
    this.buildBlockSprites();

    this.app.ticker.add((ticker) => {
      const dt = ticker.deltaMS || 16.67;
      onFrame(dt);
    });
    // Pixi's Application re-renders the whole filtered stage on every tick by default,
    // even while the opaque title/pause/result screens cover it. On weak or software GPUs
    // that starves the main thread (5 fps on the title) and START clicks stall.
    // Draw only when the game asks for a frame.
    this.app.ticker.remove(this.app.render, this.app);
  }

  present() { var __oc94, __oc95;
    (((__oc95 = (__oc94 = this.app) === null || __oc94 === void 0 ? void 0 : __oc94.render) === null || __oc95 === void 0 ? void 0 : __oc95.call(__oc94)));
  }

  makeParticleLayer() {
    const PIXI = window.PIXI;
    let layer = null;
    if (((PIXI === null || PIXI === void 0 ? void 0 : PIXI.ParticleContainer))) {
      try {
        layer = new PIXI.ParticleContainer({
          dynamicProperties: {
            position: true,
            scale: true,
            rotation: true,
            color: true,
            alpha: true,
          },
        });
      } catch (_err) {
        try {
          layer = new PIXI.ParticleContainer(4096, {
            position: true,
            scale: true,
            rotation: true,
            tint: true,
            alpha: true,
          });
        } catch (_err) {
          layer = null;
        }
      }
    }
    if (!layer) layer = new PIXI.Container();
    layer.eventMode = "none";
    return layer;
  }

  makePanelText(label, fontSize = 10) { var __ocP0, __ocP1;
    const PIXI = window.PIXI;
    const style = {
      fontFamily: "Pretendard, Arial, sans-serif",
      fontSize,
      fontWeight: "800",
      letterSpacing: 1.6,
      fill: 0xcfefff,
    };
    let text;
    try {
      text = new PIXI.Text({ text: label, style });
    } catch (_err) {
      text = new PIXI.Text(label, style);
    }
    (((__ocP1 = (__ocP0 = text.anchor) === null || __ocP0 === void 0 ? void 0 : __ocP0.set) === null || __ocP1 === void 0 ? void 0 : __ocP1.call(__ocP0, 0.5, 0)));
    text.eventMode = "none";
    text.visible = false;
    return text;
  }

  makeStageTitleText() { var __oc96, __oc97;
    const PIXI = window.PIXI;
    const style = {
      fontFamily: "Pretendard, Arial, sans-serif",
      fontSize: 54,
      fontWeight: "950",
      fill: 0xffffff,
      align: "center",
      lineHeight: 48,
      dropShadow: {
        color: 0x68e9ff,
        blur: 12,
        distance: 0,
        alpha: 0.86,
      },
    };
    let text;
    try {
      text = new PIXI.Text({ text: "", style });
    } catch (_err) {
      text = new PIXI.Text("", style);
    }
    (((__oc97 = (__oc96 = text.anchor) === null || __oc96 === void 0 ? void 0 : __oc96.set) === null || __oc97 === void 0 ? void 0 : __oc97.call(__oc96, 0.5)));
    text.eventMode = "none";
    text.visible = false;
    return text;
  }

  async loadStagePlate() { var __oc98, __oc99, __oc100;
    if (!this.bgPlate || !(((__oc98 = window.PIXI) === null || __oc98 === void 0 ? void 0 : __oc98.Assets))) return;
    try {
      this.bgPlateFallbackTexture = await window.PIXI.Assets.load("assets/images/stage-lumen-field-v2.webp?v=20260704-field-v1");
      if (!this.bgPlateTexture) {
        this.bgPlateTexture = this.bgPlateFallbackTexture;
        this.bgPlate.texture = this.bgPlateTexture;
        (((__oc100 = (__oc99 = this.bgPlate.anchor) === null || __oc99 === void 0 ? void 0 : __oc99.set) === null || __oc100 === void 0 ? void 0 : __oc100.call(__oc99, 0.5)));
        this.bgPlate.visible = true;
      }
    } catch (_err) {
      this.bgPlate.visible = !!this.bgPlateTexture;
    }
  }

  makeNoiseTexture() {
    const PIXI = window.PIXI;
    const size = 128;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d");
    const image = ctx.createImageData(size, size);
    for (let i = 0; i < image.data.length; i += 4) {
      const x = (i / 4) % size;
      const y = Math.floor(i / 4 / size);
      const wave = Math.sin(x * 0.19) * 30 + Math.cos(y * 0.23) * 24;
      const grain = Math.random() * 72;
      const value = clamp(128 + wave + grain - 36, 0, 255);
      image.data[i] = value;
      image.data[i + 1] = 255 - value;
      image.data[i + 2] = 128 + Math.sin((x + y) * 0.08) * 64;
      image.data[i + 3] = 255;
    }
    ctx.putImageData(image, 0, 0);
    return PIXI.Texture.from(canvas);
  }

  setAdditive(layer) { var __oc101;
    if (!layer || !window.PIXI) return;
    try {
      layer.blendMode = (((__oc101 = window.PIXI.BLEND_MODES) === null || __oc101 === void 0 ? void 0 : __oc101.ADD)) || "add";
    } catch (_err) {
      layer.blendMode = "add";
    }
  }

  applyBloomFilters() { var __oc102;
    const PIXI = window.PIXI;
    if (!((PIXI === null || PIXI === void 0 ? void 0 : PIXI.BlurFilter))) return;
    const allowFilter = Math.min(window.innerWidth, window.innerHeight) >= (this.quality.coarse ? 360 : 560);
    if (!allowFilter) {
      this.bloomLayer.filters = null;
      if (this.glow) this.glow.filters = null;
      this.sparkLayer.filters = null;
      if (this.glareLayer) this.glareLayer.filters = null;
      this.flashLayer.filters = null;
      return;
    }
    const makeBlur = (strength, quality) => {
      try {
        return new PIXI.BlurFilter({ strength, quality });
      } catch (_err) {
        const filter = new PIXI.BlurFilter();
        if ("strength" in filter) filter.strength = strength;
        if ("quality" in filter) filter.quality = quality;
        if ("blur" in filter) filter.blur = strength;
        return filter;
      }
    };
    try {
      const mobile = this.quality.coarse;
      this.bloomLayer.filters = [makeBlur(mobile ? 5.1 : 12.4, mobile ? 2 : 6)];
      if (this.glow) this.glow.filters = [makeBlur(mobile ? 7.2 : 19.2, mobile ? 2 : 6)];
      this.sparkLayer.filters = [makeBlur(mobile ? 0.9 : 1.55, mobile ? 1 : 3)];
      if (this.glareLayer) this.glareLayer.filters = [makeBlur(mobile ? 1.8 : 4.8, mobile ? 1 : 3)];
      this.flashLayer.filters = [makeBlur(mobile ? 1.25 : 2.65, mobile ? 1 : 2)];
      if (PIXI.DisplacementFilter && this.distortionSprite && this.bgPlate) {
        try {
          this.distortionFilter = new PIXI.DisplacementFilter({ sprite: this.distortionSprite, scale: 0 });
        } catch (_err) {
          this.distortionFilter = new PIXI.DisplacementFilter(this.distortionSprite);
        }
        if ((((__oc102 = this.distortionFilter) === null || __oc102 === void 0 ? void 0 : __oc102.scale))) {
          this.distortionFilter.scale.x = 0;
          this.distortionFilter.scale.y = 0;
        }
        this.bgPlate.filters = [this.distortionFilter];
      }
    } catch (_err) {
      this.bloomLayer.filters = null;
      if (this.glow) this.glow.filters = null;
      this.sparkLayer.filters = null;
      if (this.glareLayer) this.glareLayer.filters = null;
      this.flashLayer.filters = null;
      if (this.bgPlate) this.bgPlate.filters = null;
      this.distortionFilter = null;
    }
  }

  addParticleSprite(layer, sprite) {
    if (!layer || !sprite) return;
    if (typeof layer.addParticle === "function") {
      layer.addParticle(sprite);
    } else {
      layer.addChild(sprite);
    }
  }

  createParticleNode(layer, texture) { var __oc103, __oc104;
    const PIXI = window.PIXI;
    const useParticle = typeof ((layer === null || layer === void 0 ? void 0 : layer.addParticle)) === "function" && ((PIXI === null || PIXI === void 0 ? void 0 : PIXI.Particle));
    let node;
    if (useParticle) {
      node = new PIXI.Particle({
        texture,
        anchorX: 0.5,
        anchorY: 0.5,
        alpha: 0,
      });
      node.x = -9999;
      node.y = -9999;
    } else {
      node = new PIXI.Sprite(texture);
      (((__oc104 = (__oc103 = node.anchor) === null || __oc103 === void 0 ? void 0 : __oc103.set) === null || __oc104 === void 0 ? void 0 : __oc104.call(__oc103, 0.5)));
      node.visible = false;
    }
    this.setAdditive(node);
    this.addParticleSprite(layer, node);
    return { node, isParticle: useParticle, active: false, texture };
  }

  showParticleNode(ref, x, y, color, alpha, scale, rotation = 0) { var __oc105, __oc106;
    if (!((ref === null || ref === void 0 ? void 0 : ref.node))) return;
    const node = ref.node;
    ref.active = true;
    if ((((__oc105 = node.position) === null || __oc105 === void 0 ? void 0 : __oc105.set))) node.position.set(x, y);
    else {
      node.x = x;
      node.y = y;
    }
    if ((((__oc106 = node.scale) === null || __oc106 === void 0 ? void 0 : __oc106.set))) node.scale.set(scale);
    else {
      node.scaleX = scale;
      node.scaleY = scale;
    }
    node.tint = color;
    node.alpha = alpha;
    node.rotation = rotation;
    if ("visible" in node) node.visible = true;
  }

  hideParticleNode(ref) { var __oc107;
    if (!((ref === null || ref === void 0 ? void 0 : ref.node))) return;
    const node = ref.node;
    ref.active = false;
    node.alpha = 0;
    if ((((__oc107 = node.position) === null || __oc107 === void 0 ? void 0 : __oc107.set))) node.position.set(-9999, -9999);
    else {
      node.x = -9999;
      node.y = -9999;
    }
    if ("visible" in node) node.visible = false;
  }

  setParticleTexture(ref, texture) {
    if (!((ref === null || ref === void 0 ? void 0 : ref.node)) || !texture || ref.texture === texture) return;
    try {
      ref.node.texture = texture;
      ref.texture = texture;
    } catch (_err) {
      // Some Pixi particle builds keep texture immutable; the original pooled texture is fine.
    }
  }

  makeParticleTextures() {
    const PIXI = window.PIXI;
    const cell = this.quality.coarse ? 72 : 96;
    const kinds = ["orb", "pin", "flare", "shard", "star", "ring", "streak", "diamond", "nova", "mote", "comet", "lens", "cross"];
    const canvas = document.createElement("canvas");
    canvas.width = cell * kinds.length;
    canvas.height = cell;
    const ctx = canvas.getContext("2d");
    kinds.forEach((kind, index) => this.paintParticleCell(ctx, index * cell, cell, kind));
    const atlas = PIXI.Texture.from(canvas);
    this.particleAtlas = atlas;
    this.particleTextures = {};
    kinds.forEach((kind, index) => {
      this.particleTextures[kind] = this.textureFromAtlas(atlas, index, cell, kind);
    });
  }

  makeBlockTextures() {
    const PIXI = window.PIXI;
    if (!PIXI) return;
    const cell = 128;
    const kinds = ["glass", "core"];
    const canvas = document.createElement("canvas");
    canvas.width = cell * kinds.length;
    canvas.height = cell;
    const ctx = canvas.getContext("2d");
    kinds.forEach((kind, index) => this.paintBlockCell(ctx, index * cell, cell, kind));
    const atlas = PIXI.Texture.from(canvas);
    this.blockTextureAtlas = atlas;
    this.blockTextures = {};
    kinds.forEach((kind, index) => {
      this.blockTextures[kind] = this.textureFromAtlas(atlas, index, cell, `block-${kind}`);
    });
  }

  makeStageArtTextures() { var __oc108, __oc109, __oc110;
    const PIXI = window.PIXI;
    if (!PIXI) return;
    const w = this.quality.coarse ? 900 : 1280;
    const h = this.quality.coarse ? 1200 : 1600;
    this.stageArtTextures = {};
    STAGES.forEach((stage, index) => {
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      this.paintStageArt(ctx, w, h, stage, index);
      this.stageArtTextures[stage.kind] = PIXI.Texture.from(canvas);
    });
    const first = this.stageArtTextures[(((__oc108 = STAGES[0]) === null || __oc108 === void 0 ? void 0 : __oc108.kind))] || null;
    if (first && this.bgPlate) {
      this.bgPlateTexture = first;
      this.bgPlate.texture = first;
      (((__oc110 = (__oc109 = this.bgPlate.anchor) === null || __oc109 === void 0 ? void 0 : __oc109.set) === null || __oc110 === void 0 ? void 0 : __oc110.call(__oc109, 0.5)));
      this.bgPlate.visible = true;
    }
  }

  paintStageArt(ctx, w, h, stage, index) { var __oc111, __oc112;
    const colors = stageFxColors(stage);
    ctx.clearRect(0, 0, w, h);
    const base = ctx.createLinearGradient(0, 0, w, h);
    base.addColorStop(0, rgba((((__oc111 = stage.bg) === null || __oc111 === void 0 ? void 0 : __oc111[0])) || 0x000006, 1));
    base.addColorStop(0.48, rgba((((__oc112 = stage.bg) === null || __oc112 === void 0 ? void 0 : __oc112[1])) || stage.accent, 0.68));
    base.addColorStop(1, "rgba(0,0,6,1)");
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);

    const cx = w * 0.5;
    const cy = h * 0.46;
    ctx.globalCompositeOperation = "lighter";
    const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.58);
    halo.addColorStop(0, rgba(stage.accent, stage.kind === "core" ? 0.42 : 0.22));
    halo.addColorStop(0.38, rgba(colors[1] || stage.accent, 0.1));
    halo.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, w, h);

    if (stage.kind === "ember") {
      this.paintStageEmber(ctx, w, h, stage, colors);
    } else if (stage.kind === "signal") {
      this.paintStageSignal(ctx, w, h, stage, colors);
    } else if (stage.kind === "aurora") {
      this.paintStageAurora(ctx, w, h, stage, colors);
    } else if (stage.kind === "core") {
      this.paintStageCore(ctx, w, h, stage, colors);
    } else {
      this.paintStageTide(ctx, w, h, stage, colors);
    }
    this.paintStageDust(ctx, w, h, stage, colors, index);
    ctx.globalCompositeOperation = "source-over";
    const vignette = ctx.createRadialGradient(cx, cy, Math.max(w, h) * 0.18, cx, cy, Math.max(w, h) * 0.72);
    vignette.addColorStop(0, "rgba(0,0,0,0)");
    vignette.addColorStop(0.72, "rgba(0,0,0,0.12)");
    vignette.addColorStop(1, "rgba(0,0,0,0.72)");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, w, h);
  }

  paintStageDust(ctx, w, h, stage, colors, seedOffset = 0) {
    const count = this.quality.coarse ? 280 : 520;
    for (let i = 0; i < count; i += 1) {
      const seed = Math.sin((i + 1) * (12.9898 + seedOffset)) * 43758.5453;
      const n = seed - Math.floor(seed);
      const x = ((n * 997.3 + i * 37.7) % 1) * w;
      const y = ((n * 613.1 + i * 19.1) % 1) * h;
      const radius = 0.45 + ((n * 23.7) % 1) * (stage.kind === "core" ? 3.1 : 2.4);
      const color = n > 0.72 ? 0xffffff : colors[i % colors.length] || stage.accent;
      ctx.beginPath();
      ctx.fillStyle = rgba(color, 0.08 + ((n * 17.1) % 1) * 0.24);
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  paintStageTide(ctx, w, h, stage, colors) {
    for (let i = 0; i < 18; i += 1) {
      const y = h * (0.08 + i * 0.052);
      ctx.beginPath();
      for (let x = -80; x <= w + 80; x += 26) {
        const yy = y + Math.sin(x * 0.012 + i * 0.9) * (24 + i * 1.6);
        if (x === -80) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ctx.strokeStyle = rgba(colors[i % colors.length] || stage.accent, 0.045 + i * 0.002);
      ctx.lineWidth = 1.4 + i * 0.16;
      ctx.stroke();
    }
  }

  paintStageEmber(ctx, w, h, stage, colors) {
    for (let i = 0; i < 28; i += 1) {
      const x = w * ((i * 0.173) % 1);
      const y = h * (0.12 + ((i * 0.097) % 0.82));
      const len = w * (0.08 + ((i * 0.037) % 0.18));
      ctx.beginPath();
      ctx.moveTo(x - len, y + i * 0.4);
      ctx.lineTo(x + len * 0.35, y - 28 - (i % 5) * 12);
      ctx.strokeStyle = rgba(colors[i % colors.length] || stage.accent, 0.08);
      ctx.lineWidth = 3 + (i % 6);
      ctx.stroke();
    }
  }

  paintStageSignal(ctx, w, h, stage, colors) {
    const cx = w * 0.5;
    const cy = h * 0.42;
    for (let i = 0; i < 16; i += 1) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, w * (0.1 + i * 0.047), h * (0.055 + i * 0.026), i * 0.12, 0, Math.PI * 2);
      ctx.strokeStyle = rgba(colors[i % colors.length] || stage.accent, 0.055);
      ctx.lineWidth = 1.3 + (i % 4) * 0.8;
      ctx.stroke();
    }
  }

  paintStageAurora(ctx, w, h, stage, colors) {
    for (let band = 0; band < 9; band += 1) {
      ctx.beginPath();
      const startX = w * (-0.16 + band * 0.16);
      ctx.moveTo(startX, -80);
      for (let y = -80; y <= h + 120; y += 36) {
        const x = startX + y * 0.2 + Math.sin(y * 0.012 + band * 1.2) * (46 + band * 7);
        ctx.lineTo(x, y);
      }
      ctx.strokeStyle = rgba(colors[band % colors.length] || stage.accent, 0.06);
      ctx.lineWidth = 18 + band * 2.6;
      ctx.stroke();
    }
  }

  paintStageCore(ctx, w, h, stage, colors) {
    const cx = w * 0.5;
    ctx.fillStyle = "rgba(255,255,255,0.09)";
    if (ctx.roundRect) {
      ctx.beginPath();
      ctx.roundRect(cx - w * 0.09, -40, w * 0.18, h + 80, w * 0.09);
      ctx.fill();
    } else {
      ctx.fillRect(cx - w * 0.09, -40, w * 0.18, h + 80);
    }
    for (let i = 0; i < 14; i += 1) {
      ctx.beginPath();
      ctx.arc(cx, h * 0.48, w * (0.08 + i * 0.045), 0, Math.PI * 2);
      ctx.strokeStyle = rgba(colors[i % colors.length] || 0xffffff, 0.055);
      ctx.lineWidth = 1.4 + i * 0.32;
      ctx.stroke();
    }
  }

  textureFromAtlas(atlas, index, cell, kind) {
    const PIXI = window.PIXI;
    const frame = PIXI.Rectangle ? new PIXI.Rectangle(index * cell, 0, cell, cell) : null;
    if (frame) {
      try {
        return new PIXI.Texture({ source: atlas.source, frame });
      } catch (_err) {
        try {
          return new PIXI.Texture(atlas.baseTexture, frame);
        } catch (_err) {
          // Fall through to a standalone canvas texture for older/newer Pixi builds.
        }
      }
    }
    const canvas = document.createElement("canvas");
    canvas.width = cell;
    canvas.height = cell;
    if (String(kind).startsWith("block-")) this.paintBlockCell(canvas.getContext("2d"), 0, cell, String(kind).replace("block-", ""));
    else this.paintParticleCell(canvas.getContext("2d"), 0, cell, kind);
    return PIXI.Texture.from(canvas);
  }

  paintParticleCell(ctx, x, size, kind) {
    const cx = x + size / 2;
    const cy = size / 2;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    if (kind === "flare") {
      const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.5);
      gradient.addColorStop(0, "rgba(255,255,255,1)");
      gradient.addColorStop(0.18, "rgba(255,255,255,0.55)");
      gradient.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = gradient;
      ctx.fillRect(x, 0, size, size);
      ctx.fillStyle = "rgba(255,255,255,0.78)";
      ctx.fillRect(x + size * 0.1, cy - 1.2, size * 0.8, 2.4);
    } else if (kind === "nova") {
      const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.5);
      gradient.addColorStop(0, "rgba(255,255,255,1)");
      gradient.addColorStop(0.12, "rgba(255,255,255,0.86)");
      gradient.addColorStop(0.42, "rgba(255,255,255,0.22)");
      gradient.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = gradient;
      ctx.fillRect(x, 0, size, size);
      ctx.strokeStyle = "rgba(255,255,255,0.92)";
      ctx.lineWidth = size * 0.046;
      ctx.lineCap = "round";
      for (let i = 0; i < 6; i += 1) {
        const a = i * Math.PI / 3;
        const dx = Math.cos(a) * size * 0.43;
        const dy = Math.sin(a) * size * 0.43;
        ctx.beginPath();
        ctx.moveTo(cx - dx * 0.24, cy - dy * 0.24);
        ctx.lineTo(cx + dx, cy + dy);
        ctx.stroke();
      }
    } else if (kind === "mote") {
      const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.38);
      gradient.addColorStop(0, "rgba(255,255,255,0.95)");
      gradient.addColorStop(0.22, "rgba(255,255,255,0.58)");
      gradient.addColorStop(0.62, "rgba(255,255,255,0.16)");
      gradient.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = gradient;
      ctx.fillRect(x, 0, size, size);
      ctx.beginPath();
      ctx.arc(cx, cy, size * 0.055, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(255,255,255,0.96)";
      ctx.fill();
    } else if (kind === "comet") {
      const gradient = ctx.createLinearGradient(x + size * 0.06, cy, x + size * 0.94, cy);
      gradient.addColorStop(0, "rgba(255,255,255,0)");
      gradient.addColorStop(0.5, "rgba(255,255,255,0.26)");
      gradient.addColorStop(0.76, "rgba(255,255,255,0.92)");
      gradient.addColorStop(1, "rgba(255,255,255,0)");
      ctx.strokeStyle = gradient;
      ctx.lineWidth = size * 0.18;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x + size * 0.1, cy + size * 0.11);
      ctx.quadraticCurveTo(x + size * 0.48, cy - size * 0.08, x + size * 0.9, cy);
      ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.96)";
      ctx.beginPath();
      ctx.arc(x + size * 0.77, cy - size * 0.02, size * 0.08, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === "lens") {
      const gradient = ctx.createRadialGradient(cx, cy, size * 0.04, cx, cy, size * 0.48);
      gradient.addColorStop(0, "rgba(255,255,255,0.78)");
      gradient.addColorStop(0.36, "rgba(255,255,255,0.24)");
      gradient.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = gradient;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1.75, 0.42);
      ctx.beginPath();
      ctx.arc(0, 0, size * 0.26, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.fillStyle = "rgba(255,255,255,0.62)";
      ctx.fillRect(x + size * 0.18, cy - 0.7, size * 0.64, 1.4);
    } else if (kind === "cross") {
      const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.48);
      gradient.addColorStop(0, "rgba(255,255,255,1)");
      gradient.addColorStop(0.2, "rgba(255,255,255,0.42)");
      gradient.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = gradient;
      ctx.fillRect(x, 0, size, size);
      ctx.strokeStyle = "rgba(255,255,255,0.92)";
      ctx.lineWidth = size * 0.03;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(cx - size * 0.44, cy);
      ctx.lineTo(cx + size * 0.44, cy);
      ctx.moveTo(cx, cy - size * 0.44);
      ctx.lineTo(cx, cy + size * 0.44);
      ctx.stroke();
    } else if (kind === "streak") {
      const gradient = ctx.createLinearGradient(x + size * 0.08, cy, x + size * 0.92, cy);
      gradient.addColorStop(0, "rgba(255,255,255,0)");
      gradient.addColorStop(0.42, "rgba(255,255,255,0.92)");
      gradient.addColorStop(0.58, "rgba(255,255,255,0.92)");
      gradient.addColorStop(1, "rgba(255,255,255,0)");
      ctx.strokeStyle = gradient;
      ctx.lineWidth = size * 0.1;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(x + size * 0.08, cy);
      ctx.lineTo(x + size * 0.92, cy);
      ctx.stroke();
      ctx.lineWidth = size * 0.028;
      ctx.strokeStyle = "rgba(255,255,255,0.95)";
      ctx.beginPath();
      ctx.moveTo(x + size * 0.18, cy);
      ctx.lineTo(x + size * 0.82, cy);
      ctx.stroke();
    } else if (kind === "shard") {
      const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.48);
      gradient.addColorStop(0, "rgba(255,255,255,0.72)");
      gradient.addColorStop(0.34, "rgba(255,255,255,0.22)");
      gradient.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = gradient;
      ctx.fillRect(x, 0, size, size);
      ctx.fillStyle = "rgba(255,255,255,0.94)";
      ctx.beginPath();
      ctx.moveTo(cx, cy - size * 0.34);
      ctx.lineTo(cx + size * 0.16, cy);
      ctx.lineTo(cx, cy + size * 0.34);
      ctx.lineTo(cx - size * 0.16, cy);
      ctx.closePath();
      ctx.fill();
    } else if (kind === "diamond") {
      const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.46);
      gradient.addColorStop(0, "rgba(255,255,255,0.92)");
      gradient.addColorStop(0.36, "rgba(255,255,255,0.34)");
      gradient.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = gradient;
      ctx.fillRect(x, 0, size, size);
      ctx.strokeStyle = "rgba(255,255,255,0.9)";
      ctx.lineWidth = size * 0.035;
      ctx.beginPath();
      ctx.moveTo(cx, cy - size * 0.34);
      ctx.lineTo(cx + size * 0.34, cy);
      ctx.lineTo(cx, cy + size * 0.34);
      ctx.lineTo(cx - size * 0.34, cy);
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = "rgba(255,255,255,0.34)";
      ctx.fill();
    } else if (kind === "ring") {
      const gradient = ctx.createRadialGradient(cx, cy, size * 0.18, cx, cy, size * 0.48);
      gradient.addColorStop(0, "rgba(255,255,255,0)");
      gradient.addColorStop(0.52, "rgba(255,255,255,0.72)");
      gradient.addColorStop(0.72, "rgba(255,255,255,0.24)");
      gradient.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = gradient;
      ctx.fillRect(x, 0, size, size);
    } else if (kind === "star") {
      const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.48);
      gradient.addColorStop(0, "rgba(255,255,255,1)");
      gradient.addColorStop(0.18, "rgba(255,255,255,0.52)");
      gradient.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = gradient;
      ctx.fillRect(x, 0, size, size);
      ctx.strokeStyle = "rgba(255,255,255,0.86)";
      ctx.lineWidth = size * 0.035;
      ctx.lineCap = "round";
      for (let i = 0; i < 4; i += 1) {
        const a = i * Math.PI / 4;
        const dx = Math.cos(a) * size * 0.38;
        const dy = Math.sin(a) * size * 0.38;
        ctx.beginPath();
        ctx.moveTo(cx - dx, cy - dy);
        ctx.lineTo(cx + dx, cy + dy);
        ctx.stroke();
      }
    } else {
      const radius = kind === "pin" ? size * 0.32 : size * 0.5;
      const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
      gradient.addColorStop(0, "rgba(255,255,255,1)");
      gradient.addColorStop(kind === "pin" ? 0.18 : 0.26, "rgba(255,255,255,0.76)");
      gradient.addColorStop(0.58, "rgba(255,255,255,0.18)");
      gradient.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = gradient;
      ctx.fillRect(x, 0, size, size);
      if (kind === "pin") {
        ctx.fillStyle = "rgba(255,255,255,0.76)";
        ctx.fillRect(cx - 0.8, cy - size * 0.32, 1.6, size * 0.64);
        ctx.fillRect(cx - size * 0.32, cy - 0.8, size * 0.64, 1.6);
      }
    }
    ctx.restore();
  }

  paintBlockCell(ctx, x, size, kind) {
    const inset = size * 0.09;
    const inner = size - inset * 2;
    const r = size * 0.12;
    ctx.save();
    ctx.clearRect(x, 0, size, size);
    ctx.globalCompositeOperation = "lighter";

    const bloom = ctx.createRadialGradient(x + size * 0.52, size * 0.46, 0, x + size * 0.52, size * 0.46, size * 0.68);
    bloom.addColorStop(0, kind === "core" ? "rgba(255,255,255,0.96)" : "rgba(255,255,255,0.58)");
    bloom.addColorStop(0.34, "rgba(255,255,255,0.24)");
    bloom.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = bloom;
    ctx.fillRect(x, 0, size, size);

    const edge = ctx.createLinearGradient(x + inset, inset, x + inset + inner, inset + inner);
    edge.addColorStop(0, "rgba(255,255,255,0.92)");
    edge.addColorStop(0.36, "rgba(255,255,255,0.2)");
    edge.addColorStop(0.68, "rgba(255,255,255,0.44)");
    edge.addColorStop(1, "rgba(255,255,255,0.12)");
    ctx.strokeStyle = edge;
    ctx.lineWidth = size * 0.075;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x + inset, inset, inner, inner, r);
    else ctx.rect(x + inset, inset, inner, inner);
    ctx.stroke();

    const face = ctx.createLinearGradient(x + inset, inset, x + inset, inset + inner);
    face.addColorStop(0, "rgba(255,255,255,0.34)");
    face.addColorStop(0.42, "rgba(255,255,255,0.08)");
    face.addColorStop(1, "rgba(255,255,255,0.18)");
    ctx.fillStyle = face;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x + inset * 1.42, inset * 1.42, size - inset * 2.84, size - inset * 2.84, r * 0.58);
    else ctx.rect(x + inset * 1.42, inset * 1.42, size - inset * 2.84, size - inset * 2.84);
    ctx.fill();

    ctx.strokeStyle = "rgba(255,255,255,0.42)";
    ctx.lineWidth = size * 0.024;
    ctx.beginPath();
    ctx.moveTo(x + inset * 1.65, size - inset * 1.82);
    ctx.lineTo(x + size - inset * 1.72, inset * 1.65);
    ctx.stroke();

    ctx.fillStyle = "rgba(255,255,255,0.88)";
    ctx.beginPath();
    ctx.ellipse(x + size * 0.72, size * 0.28, size * 0.08, size * 0.045, -0.55, 0, Math.PI * 2);
    ctx.fill();

    if (kind === "core") {
      ctx.strokeStyle = "rgba(255,255,255,0.82)";
      ctx.lineWidth = size * 0.032;
      ctx.beginPath();
      ctx.moveTo(x + size * 0.24, size * 0.76);
      ctx.lineTo(x + size * 0.76, size * 0.24);
      ctx.moveTo(x + size * 0.32, size * 0.28);
      ctx.lineTo(x + size * 0.68, size * 0.28);
      ctx.stroke();
    }
    ctx.restore();
  }

  buildSwarmSprites() {
    const PIXI = window.PIXI;
    if (!PIXI || !this.particleTextures) return;
    const textures = this.particleTextures;
    const glowStep = Math.max(3, Math.floor(this.swarm.length / Math.max(1, this.quality.glowParticles)));
    this.swarmSprites = this.swarm.map((particle, index) => {
      const texture = particle.band < 0.12
        ? textures.comet
        : particle.band < 0.24
          ? textures.lens
          : (particle.colorBias > 0.82 ? textures.cross : (particle.colorBias > 0.58 ? textures.mote : textures.orb));
      const sprite = this.createParticleNode(this.swarmLayer, texture || textures.orb);
      let glow = null;
      if (index % glowStep === 0) {
        glow = this.createParticleNode(this.bloomLayer, particle.band < 0.2 ? textures.flare : textures.mote);
      }
      return { particle, sprite, glow };
    });
  }

  buildSparkSprites() {
    const PIXI = window.PIXI;
    if (!PIXI || !this.particleTextures) return;
    this.sparkSprites = Array.from({ length: this.quality.maxParticles }, (_, index) => {
      const pool = [
        this.particleTextures.orb,
        this.particleTextures.pin,
        this.particleTextures.shard,
        this.particleTextures.star,
        this.particleTextures.streak,
        this.particleTextures.diamond,
        this.particleTextures.nova,
        this.particleTextures.mote,
        this.particleTextures.comet,
        this.particleTextures.cross,
      ];
      const texture = pool[index % pool.length] || this.particleTextures.orb;
      return this.createParticleNode(this.sparkLayer, texture);
    });
  }

  buildBlockSprites() { var __oc113;
    const PIXI = window.PIXI;
    if (!PIXI || !this.blockLayer || !(((__oc113 = this.blockTextures) === null || __oc113 === void 0 ? void 0 : __oc113.glass))) return;
    const count = this.quality.coarse ? 280 : 360;
    this.blockSprites = Array.from({ length: count }, (_, index) => { var __oc114, __oc115;
      const sprite = new PIXI.Sprite(index % 5 === 0 ? this.blockTextures.core : this.blockTextures.glass);
      (((__oc115 = (__oc114 = sprite.anchor) === null || __oc114 === void 0 ? void 0 : __oc114.set) === null || __oc115 === void 0 ? void 0 : __oc115.call(__oc114, 0.5)));
      sprite.visible = false;
      sprite.alpha = 0;
      this.setAdditive(sprite);
      this.blockLayer.addChild(sprite);
      return sprite;
    });
  }

  beginBlockSprites() {
    this.blockCursor = 0;
  }

  showBlockSprite(x, y, size, color, alpha, hot) { var __oc116;
    if (!this.blockSprites.length || !(((__oc116 = this.blockTextures) === null || __oc116 === void 0 ? void 0 : __oc116.glass))) return;
    const sprite = this.blockSprites[this.blockCursor];
    if (!sprite) return;
    this.blockCursor += 1;
    sprite.texture = hot ? (this.blockTextures.core || this.blockTextures.glass) : this.blockTextures.glass;
    sprite.position.set(x + size / 2, y + size / 2);
    sprite.scale.set(size / 128 * (hot ? 1.08 : 1.0));
    sprite.rotation = hot ? Math.sin(performance.now() * 0.0018 + this.blockCursor) * 0.025 : 0;
    sprite.tint = color;
    sprite.alpha = alpha * (hot ? 0.72 : 0.48);
    sprite.visible = true;
  }

  endBlockSprites() {
    for (let i = this.blockCursor; i < this.blockSprites.length; i += 1) {
      const sprite = this.blockSprites[i];
      if (!((sprite === null || sprite === void 0 ? void 0 : sprite.visible))) continue;
      sprite.visible = false;
      sprite.alpha = 0;
    }
  }

  seedStars() {
    this.bgStars = Array.from({ length: this.quality.bgStars }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: Math.random() * 1.8 + 0.35,
      speed: Math.random() * 0.018 + 0.006,
      phase: Math.random() * Math.PI * 2,
      color: Math.random() > 0.64 ? 0xffd36e : (Math.random() > 0.5 ? 0x68e9ff : 0xffffff),
    }));
  }

  seedSwarm() {
    this.swarm = Array.from({ length: this.quality.swarmParticles }, (_, i) => {
      const band = Math.random();
      return {
        seed: i * 17.13 + Math.random() * 999,
        band,
        lane: Math.random(),
        phase: Math.random() * Math.PI * 2,
        orbit: Math.random() * 1.0 + 0.12,
        size: Math.pow(Math.random(), 1.35) * 3.2 + 0.34,
        speed: Math.random() * 0.64 + 0.18,
        depth: Math.random(),
        side: Math.random() > 0.5 ? 1 : -1,
        colorBias: Math.random(),
      };
    });
  }

  layout() {
    const w = this.app.screen.width;
    const h = this.app.screen.height;
    const portrait = h >= w;
    const safeArea = safeAreaInsets();
    const topInset = safeArea.top + (portrait ? (h < 720 ? 134 : 164) : 92);
    const bottomInset = portrait
      ? Math.max(h < 720 ? 146 : 156, safeArea.bottom + 126)
      : Math.max(34, safeArea.bottom + 12);
    const availableH = Math.max(160, h - topInset - bottomInset);
    const boardW = portrait
      ? Math.min(w * 0.76, availableH * 0.5, 332)
      : Math.min(w * 0.28, availableH * 0.5, 380);
    const cell = Math.floor(boardW / COLS);
    const actualW = cell * COLS;
    const actualH = cell * ROWS;
    const boardX = portrait ? Math.round((w - actualW) / 2) : Math.round(w * 0.5 - actualW / 2);
    const boardY = portrait
      ? Math.round(topInset + Math.max(0, availableH - actualH) * 0.42)
      : Math.round(topInset + Math.max(0, availableH - actualH) * 0.5);
    const sideSpace = Math.max(0, (w - actualW) / 2);
    const portraitSidePanels = portrait && sideSpace >= 50;
    const miniW = portrait
      ? (portraitSidePanels ? Math.min(58, sideSpace - 10) : Math.min(88, Math.floor((actualW - 14) / 2)))
      : (h <= 600 ? 72 : 96);
    const miniH = portrait ? (portraitSidePanels ? 66 : 52) : 96;
    const next = portrait
      ? (portraitSidePanels
        ? { x: Math.min(w - miniW - 8, boardX + actualW + 7), y: boardY + 22, w: miniW, h: miniH + 72 }
        : { x: boardX + actualW - miniW, y: boardY - miniH - 10, w: miniW, h: miniH })
      : { x: boardX + actualW + (h <= 600 ? 16 : 22), y: boardY + 16, w: miniW, h: Math.min(miniH + 132, actualH - 16) };
    const holdW = portrait
      ? miniW
      : (h <= 600 ? Math.min(miniW, Math.max(48, boardX - 168)) : miniW);
    const holdH = portrait ? miniH : (h <= 600 ? 72 : 96);
    const hold = portrait
      ? (portraitSidePanels
        ? { x: Math.max(8, boardX - miniW - 7), y: boardY + 22, w: miniW, h: miniH }
        : { x: boardX, y: boardY - miniH - 10, w: miniW, h: miniH })
      : { x: Math.max(8, boardX - holdW - (h <= 600 ? 12 : 22)), y: boardY + 16, w: holdW, h: holdH };
    return { w, h, portrait, boardX, boardY, boardW: actualW, boardH: actualH, cell, next, hold };
  }

  render(snapshot, dt, beatState = null) {
    if (!this.app || !snapshot) return;
    const layout = this.layout();
    const stage = snapshot.stage || STAGES[0];
    this.trimFxQueues();
    const reducedMotion = this.motionPreference.matches;
    for (const layer of [this.bgPlate, this.bloomLayer, this.swarmLayer, this.glow, this.fx, this.sparkLayer, this.glareLayer, this.flashLayer, this.distortionSprite]) {
      if (layer) layer.visible = !reducedMotion;
    }
    if (reducedMotion) {
      this.shake = this.cameraPulse = this.cameraRoll = this.zonePulse = this.beatHit = 0;
      const root = this.app.stage;
      root.pivot.set(0, 0);
      root.position.set(0, 0);
      root.scale.set(1);
      root.rotation = 0;
      this.bg.clear().rect(0, 0, layout.w, layout.h).fill({color: 0x050b16});
      this.drawBoard(layout, snapshot, dt);
      if (this.stageTitleLayer) this.stageTitleLayer.visible = false;
      return;
    }
    this.applyCamera(layout, beatState, dt);
    this.drawBackground(layout, stage, dt, snapshot, beatState);
    this.drawBoard(layout, snapshot, dt);
    this.drawParticles(layout, dt);
    this.drawFlash(layout, dt, beatState, stage);
    this.drawStageTitle(layout, dt);
  }

  trimFxQueues() {
    const scale = this.quality.coarse ? 1 : 1.8;
    const limits = {
      clearWaves: 18,
      beams: 32,
      dropTrails: 36,
      impactRings: 32,
      rowSweeps: 28,
      clearCores: 18,
      clearTiles: 120,
      lightFields: 18,
      lockFlashes: 64,
      shockBands: 28,
      screenBursts: 18,
      clearRays: 96,
      resonancePips: 80,
    };
    Object.entries(limits).forEach(([key, baseLimit]) => {
      const queue = this[key];
      if (!Array.isArray(queue)) return;
      const limit = Math.max(1, Math.round(baseLimit * scale));
      if (queue.length > limit) queue.splice(0, queue.length - limit);
    });
  }

  showStageTitle(label, stage = STAGES[0]) {
    if (!label || !this.stageTitleText) return;
    this.stageTitleState = {
      label,
      color: stageFxColor(stage, 0),
      accent: stageFxColor(stage, 2),
      life: 96,
      maxLife: 96,
    };
    this.stageTitleText.text = label;
    this.stageTitleText.visible = true;
    if (this.stageTitleLayer) this.stageTitleLayer.visible = true;
  }

  drawStageTitle(layout, dt) {
    const state = this.stageTitleState;
    if (!state || !this.stageTitleText || !this.stageTitleBand) {
      if (this.stageTitleLayer) this.stageTitleLayer.visible = false;
      return;
    }
    state.life -= dt / 16.67;
    if (state.life <= 0) {
      this.stageTitleState = null;
      this.stageTitleText.visible = false;
      this.stageTitleBand.clear();
      if (this.stageTitleLayer) this.stageTitleLayer.visible = false;
      return;
    }

    const p = 1 - clamp(state.life / state.maxLife, 0, 1);
    const fadeIn = smoothstep(clamp(p / 0.16, 0, 1));
    const fadeOut = 1 - smoothstep(clamp((p - 0.72) / 0.28, 0, 1));
    const alpha = clamp(fadeIn * fadeOut, 0, 1);
    const fontSize = Math.max(38, Math.min(92, layout.w * 0.122));
    const y = layout.h * (layout.portrait ? 0.405 : 0.46);
    const bandH = Math.max(fontSize * 2.05, layout.cell * 3.1);
    const x = layout.w / 2;

    this.stageTitleText.text = state.label;
    this.stageTitleText.style.fontSize = fontSize;
    this.stageTitleText.style.lineHeight = fontSize * 0.86;
    this.stageTitleText.position.set(x, y);
    this.stageTitleText.alpha = alpha;
    this.stageTitleText.scale.set(0.96 + smoothstep(clamp(p / 0.28, 0, 1)) * 0.04);
    this.stageTitleText.visible = alpha > 0.01;

    const band = this.stageTitleBand;
    band.clear();
    if (alpha <= 0.01) return;
    const skew = Math.sin(p * Math.PI) * layout.cell * 0.65;
    band.poly([
      -layout.cell,
      y - bandH * 0.58 + skew,
      layout.w + layout.cell,
      y - bandH * 0.78 - skew,
      layout.w + layout.cell,
      y + bandH * 0.62 - skew,
      -layout.cell,
      y + bandH * 0.82 + skew,
    ]).fill({ color: 0x000000, alpha: alpha * 0.46 });
    band.poly([
      -layout.cell,
      y - bandH * 0.2 + skew * 0.45,
      layout.w + layout.cell,
      y - bandH * 0.36 - skew * 0.45,
      layout.w + layout.cell,
      y + bandH * 0.28 - skew * 0.45,
      -layout.cell,
      y + bandH * 0.44 + skew * 0.45,
    ]).fill({ color: state.color, alpha: alpha * 0.18 });
    band.moveTo(-layout.cell, y + bandH * 0.04);
    band.lineTo(layout.w + layout.cell, y - bandH * 0.18);
    band.stroke({ color: 0xffffff, alpha: alpha * 0.5, width: Math.max(1.4, layout.cell * 0.07) });
    band.moveTo(-layout.cell, y + bandH * 0.26);
    band.lineTo(layout.w + layout.cell, y + bandH * 0.12);
    band.stroke({ color: state.accent, alpha: alpha * 0.34, width: Math.max(1, layout.cell * 0.05) });
  }

  applyCamera(layout, beatState, dt) { var __oc117, __oc118, __oc119, __oc120, __oc121, __oc122, __oc123;
    const root = (((__oc117 = this.app) === null || __oc117 === void 0 ? void 0 : __oc117.stage));
    if (!root) return;
    const cue = clamp(Math.max(
      this.cameraPulse,
      (((beatState === null || beatState === void 0 ? void 0 : beatState.stageCue)) || 0) * 0.92,
      (((beatState === null || beatState === void 0 ? void 0 : beatState.clear)) || 0) * 0.52,
      (((beatState === null || beatState === void 0 ? void 0 : beatState.drop)) || 0) * 0.34,
      (((beatState === null || beatState === void 0 ? void 0 : beatState.phrase)) || 0) * 0.22,
      (((beatState === null || beatState === void 0 ? void 0 : beatState.fill)) || 0) * 0.18,
    ), 0, 1);
    const tension = clamp(((beatState === null || beatState === void 0 ? void 0 : beatState.tension)) || 0, 0, 1);
    const t = performance.now() * 0.001;
    const micro = Math.max(0, this.shake * 0.12 + cue * 4.2);
    const driftX = Math.sin(t * 9.7) * micro + Math.sin(t * 1.1) * tension * 2.4;
    const driftY = Math.cos(t * 8.3) * micro * 0.72 + Math.cos(t * 1.4) * tension * 1.8;
    const scale = 1 + cue * 0.012 + tension * 0.004 + this.zonePulse * 0.006;
    this.cameraRoll *= Math.max(0, 1 - dt * 0.006);
    this.cameraPulse = Math.max(0, this.cameraPulse - dt * 0.0027);
    (((__oc119 = (__oc118 = root.pivot) === null || __oc118 === void 0 ? void 0 : __oc118.set) === null || __oc119 === void 0 ? void 0 : __oc119.call(__oc118, layout.w / 2, layout.h / 2)));
    (((__oc121 = (__oc120 = root.position) === null || __oc120 === void 0 ? void 0 : __oc120.set) === null || __oc121 === void 0 ? void 0 : __oc121.call(__oc120, layout.w / 2 + driftX, layout.h / 2 + driftY)));
    (((__oc123 = (__oc122 = root.scale) === null || __oc122 === void 0 ? void 0 : __oc122.set) === null || __oc123 === void 0 ? void 0 : __oc123.call(__oc122, scale)));
    root.rotation = clamp(this.cameraRoll + Math.sin(t * 5.4) * cue * 0.0028, -0.024, 0.024);
  }

  drawBackground(layout, stage, dt, snapshot, beatState = null) { var __oc124, __oc125, __oc126, __oc127;
    const g = this.bg;
    const t = performance.now() * 0.001;
    const fxColors = stageFxColors(stage);
    let beatPosition;
    if (((beatState === null || beatState === void 0 ? void 0 : beatState.ready))) {
      beatPosition = beatState.position || 0;
      this.beat = (beatState.bar || 0) * 4 + (beatState.beat || 0) + beatPosition;
      this.beatHit = Math.max(
        this.beatHit,
        beatState.pulse || 0,
        (beatState.event || 0) * 0.72,
        (beatState.phrase || 0) * 0.42,
        (beatState.fill || 0) * 0.34,
        (beatState.stageCue || 0) * 0.82,
      );
      this.phrasePulse = Math.max(this.phrasePulse, beatState.phrase || 0, (beatState.stageCue || 0) * 0.75);
    } else {
      const bpm = ((((__oc124 = snapshot.stage) === null || __oc124 === void 0 ? void 0 : __oc124.bpm)) || ((stage === null || stage === void 0 ? void 0 : stage.bpm)) || 100)
        + Math.min(8, (snapshot.combo || 0) * 0.45)
        + (snapshot.zoneActive ? 8 : 0);
      const previousBeat = this.beat % 1;
      this.beat += dt * 0.001 * (bpm / 60);
      beatPosition = this.beat % 1;
      if (beatPosition < previousBeat) this.beatHit = 1;
    }
    const arrangementTarget = clamp((((__oc126 = (__oc125 = snapshot.arrangement) === null || __oc125 === void 0 ? void 0 : __oc125.progress) !== null && __oc126 !== void 0 ? __oc126 : 0)), 0, 1);
    const arrangementEase = smoothstep(arrangementTarget);
    this.arrangement += (arrangementEase - this.arrangement) * clamp(dt * 0.003, 0.02, 0.18);
    const nextLayer = (((__oc127 = snapshot.arrangement) === null || __oc127 === void 0 ? void 0 : __oc127.layer)) || 0;
    if (nextLayer !== this.arrangementLayer) {
      this.arrangementLayer = nextLayer;
      this.phrasePulse = 1;
    }
    this.beatHit = Math.max(0, this.beatHit - dt * 0.0052);
    this.stagePulse = Math.max(0, this.stagePulse - dt * 0.0016);
    this.zonePulse = snapshot.zoneActive ? Math.min(1, this.zonePulse + dt * 0.0038) : Math.max(0, this.zonePulse - dt * 0.0024);
    this.comboPulse = Math.max(0, this.comboPulse - dt * 0.002);
    this.worldSurge = Math.max(0, this.worldSurge - dt * 0.0015);
    this.phrasePulse = Math.max(0, this.phrasePulse - dt * 0.0024);
    this.inputHeat = Math.max(0, this.inputHeat - dt * 0.003);
    g.clear();
    const maxDim = Math.max(layout.w, layout.h);
    const beatPulse = Math.max(
      this.beatHit,
      ((beatState === null || beatState === void 0 ? void 0 : beatState.pulse)) || 0,
      (((beatState === null || beatState === void 0 ? void 0 : beatState.downbeat)) || 0) * 0.72,
      (((beatState === null || beatState === void 0 ? void 0 : beatState.clear)) || 0) * 0.68,
      (((beatState === null || beatState === void 0 ? void 0 : beatState.drop)) || 0) * 0.42,
      Math.pow(1 - beatPosition, 7) * 0.56,
    );
    const energy = clamp(
      0.045
      + this.arrangement * 0.34
      + snapshot.combo * 0.036
      + this.zonePulse * 0.54
      + this.stagePulse * 0.46
      + this.worldSurge * 0.4
      + beatPulse * 0.12
      + (((beatState === null || beatState === void 0 ? void 0 : beatState.event)) || 0) * 0.09
      + (((beatState === null || beatState === void 0 ? void 0 : beatState.clear)) || 0) * 0.14
      + (((beatState === null || beatState === void 0 ? void 0 : beatState.phrase)) || 0) * 0.11
      + (((beatState === null || beatState === void 0 ? void 0 : beatState.fill)) || 0) * 0.08
      + (((beatState === null || beatState === void 0 ? void 0 : beatState.stageCue)) || 0) * 0.2
      + (((beatState === null || beatState === void 0 ? void 0 : beatState.tension)) || 0) * 0.1
      + this.inputHeat * 0.11,
      0.04,
      1,
    );
    const cx = layout.boardX + layout.boardW / 2;
    const cy = layout.boardY + layout.boardH / 2;
    this.updateDistortion(layout, t, energy, beatPulse, snapshot);
    this.drawStagePlate(layout, stage, t, energy, beatPulse, cx, cy);

    g.rect(0, 0, layout.w, layout.h).fill({ color: 0x000006, alpha: 0.9 });
    g.rect(0, 0, layout.w, layout.h).fill({ color: stage.bg[0], alpha: 0.3 + this.arrangement * 0.14 + this.zonePulse * 0.12 });
    g.circle(cx, cy, maxDim * (0.38 + energy * 0.15))
      .fill({ color: stage.bg[1], alpha: 0.028 + this.arrangement * 0.05 + energy * 0.13 });
    g.circle(cx, cy, layout.boardW * (0.78 + energy * 0.16))
      .fill({ color: 0x000000, alpha: 0.28 + energy * 0.18 });
    g.circle(layout.w * 0.12, layout.h * 0.86, maxDim * 0.42)
      .fill({ color: fxColors[1] || stage.accent, alpha: 0.014 + this.arrangement * 0.026 + energy * 0.062 });
    g.circle(layout.w * 0.9, layout.h * 0.08, maxDim * 0.36)
      .fill({ color: stage.accent, alpha: 0.014 + this.arrangement * 0.028 + energy * 0.066 });

    const ribbonBands = this.quality.coarse ? 4 : 6;
    const ribbonSegments = this.quality.coarse ? 36 : 64;
    const ribbonPasses = this.quality.coarse ? 1 : 2;
    for (let band = 0; band < ribbonBands; band += 1) {
      const phase = (t * (0.045 + band * 0.008) + band * 0.137 + this.stagePulse * 0.08) % 1;
      const side = band % 2 ? -1 : 1;
      const width = 1.2 + energy * 7 + band * 0.6;
      const alpha = (0.01 + this.arrangement * 0.024 + energy * 0.068) * (1 - band * 0.08);
      const color = fxColors[band % fxColors.length] || stage.accent;
      for (let pass = 0; pass < ribbonPasses; pass += 1) {
        const offset = (pass - 0.5) * layout.boardW * 0.16;
        for (let i = 0; i <= ribbonSegments; i += 1) {
          const p = i / ribbonSegments;
          const angle = -Math.PI * (0.9 + phase * 0.38) + p * Math.PI * (1.18 + phase * 0.28);
          const rx = layout.boardW * (1.05 + band * 0.19 + pass * 0.1);
          const ry = layout.boardH * (0.28 + band * 0.045);
          const x = cx + Math.cos(angle) * rx * side + offset + Math.sin(t * 0.5 + p * 8 + band) * 14;
          const y = layout.boardY + layout.boardH * (0.1 + band * 0.045) + Math.sin(angle) * ry + Math.cos(t * 0.42 + p * 7) * 10;
          if (i === 0) g.moveTo(x, y);
          else g.lineTo(x, y);
        }
        g.stroke({ color, alpha: alpha * (pass ? 0.55 : 1), width: width * (pass ? 0.45 : 1) });
      }
    }

    this.drawStageMotifs(layout, stage, t, energy, snapshot, cx, cy);
    this.drawStageDepthArchitecture(layout, stage, t, energy, beatPulse, snapshot, cx, cy);
    this.drawDepthCurtains(layout, stage, t, energy, snapshot, cx, cy);
    this.drawResonanceField(layout, stage, t, energy, beatPulse, snapshot, cx, cy);
    this.drawVolumetricBloom(layout, stage, t, energy, beatPulse, snapshot, cx, cy);
    this.drawCinematicLightShell(layout, stage, t, energy, beatPulse, snapshot, cx, cy);

    const drift = dt * 0.001;
    for (const star of this.bgStars) {
      star.y += star.speed * drift * (snapshot.zoneActive ? 16 : 5);
      star.x += Math.sin(t * 0.35 + star.phase) * 0.00022;
      if (star.y > 1.04) {
        star.y = -0.02;
        star.x = Math.random();
      }
      const alpha = 0.08 + this.arrangement * 0.12 + Math.sin(t * 1.8 + star.phase) * 0.16 + energy * 0.24;
      const size = star.r * (1 + beatPulse * 0.7 + this.zonePulse * 0.6);
      g.circle(star.x * layout.w, star.y * layout.h, size).fill({ color: star.color, alpha: clamp(alpha, 0.05, 0.84) });
    }

    this.drawParticleSwarm(layout, stage, t, energy + beatPulse * 0.08, snapshot);
    this.drawParticleVeil(layout, stage, t, energy, beatPulse, snapshot, cx, cy);
    this.updateMeteors(layout, stage, dt, energy);

    if (snapshot.zoneActive || this.zonePulse > 0) {
      const ring = Math.sin(t * 10) * 0.5 + 0.5;
      for (let i = 0; i < 4; i += 1) {
        g.circle(cx, cy, layout.boardW * (0.62 + i * 0.28 + ring * 0.12))
          .stroke({ color: i % 2 ? stage.accent : 0xffffff, alpha: this.zonePulse * (0.1 + ring * 0.12), width: 2 + i });
      }
      g.rect(0, 0, layout.w, layout.h).fill({ color: stage.accent, alpha: this.zonePulse * 0.035 });
    }
  }

  drawResonanceField(layout, stage, t, energy, beatPulse, snapshot, cx, cy) { var __oc128;
    const g = this.bg;
    const arrangement = this.arrangement;
    if (arrangement <= 0.04 && this.inputHeat <= 0.03 && this.phrasePulse <= 0.03) return;
    const color = stage.accent || 0xffffff;
    const secondary = stageFxColor(stage, 1) || color;
    const meterCount = layout.portrait ? 10 : 16;
    const sideGap = Math.max(layout.cell * 0.42, 10);
    const meterW = Math.max(2, layout.cell * 0.08);
    const meterMax = layout.cell * (0.55 + arrangement * 1.8 + beatPulse * 0.65);
    const top = layout.boardY + layout.cell * 0.5;
    const span = layout.boardH - layout.cell;
    for (let side = -1; side <= 1; side += 2) {
      const x = side < 0
        ? layout.boardX - sideGap - meterW
        : layout.boardX + layout.boardW + sideGap;
      for (let i = 0; i < meterCount; i += 1) {
        const p = i / Math.max(1, meterCount - 1);
        const y = top + span * p;
        const wave = 0.5 + Math.sin(t * (2.8 + arrangement * 2.4) + i * 0.83 + side) * 0.5;
        const phrase = (((__oc128 = snapshot.arrangement) === null || __oc128 === void 0 ? void 0 : __oc128.phrase)) || 0;
        const phraseLift = ((i + phrase) % 4 === 0 ? 0.34 : 0);
        const h = meterMax * (0.28 + wave * 0.56 + phraseLift + this.inputHeat * 0.42);
        const alpha = clamp(0.06 + arrangement * 0.3 + beatPulse * 0.18 + this.inputHeat * 0.16, 0, 0.64);
        g.roundRect(x, y - h / 2, meterW, h, meterW / 2)
          .fill({ color: i % 2 ? secondary : color, alpha });
      }
    }

    const ringAlpha = clamp((arrangement * 0.12 + this.phrasePulse * 0.24 + beatPulse * 0.08) * (layout.portrait ? 0.82 : 1), 0, 0.38);
    for (let i = 0; i < 3; i += 1) {
      const phase = (t * 0.12 + i * 0.18 + this.arrangementLayer * 0.07) % 1;
      g.roundRect(
        layout.boardX - layout.cell * (0.55 + phase * 1.1),
        layout.boardY - layout.cell * (0.55 + phase * 1.1),
        layout.boardW + layout.cell * (1.1 + phase * 2.2),
        layout.boardH + layout.cell * (1.1 + phase * 2.2),
        Math.max(4, layout.cell * 0.18),
      ).stroke({
        color: i % 2 ? secondary : color,
        alpha: ringAlpha * (1 - phase * 0.68),
        width: 0.8 + arrangement * 2.2 + this.phrasePulse * 2.8,
      });
    }

    if (this.phrasePulse > 0.02) {
      const radius = layout.boardW * (0.82 + (1 - this.phrasePulse) * 1.35);
      g.circle(cx, cy, radius)
        .stroke({ color: 0xffffff, alpha: this.phrasePulse * 0.34, width: 1.4 + this.phrasePulse * 4.2 });
      g.circle(cx, cy, radius * 0.62)
        .fill({ color, alpha: this.phrasePulse * 0.035 });
    }
  }

  drawVolumetricBloom(layout, stage, t, energy, beatPulse, snapshot, cx, cy) {
    const g = this.bg;
    const colors = stageFxColors(stage);
    const zone = snapshot.zoneActive ? 1 : 0;
    const clearLift = this.worldSurge * 0.32 + this.phrasePulse * 0.18;
    const base = clamp(0.035 + this.arrangement * 0.1 + energy * 0.15 + beatPulse * 0.075 + zone * 0.13 + clearLift, 0, 0.44);
    const radius = layout.boardW * (1.05 + this.arrangement * 0.65 + zone * 0.42 + beatPulse * 0.18);
    g.circle(cx, cy, radius)
      .fill({ color: stage.accent, alpha: base * 0.16 });
    g.circle(cx, cy, radius * (0.56 + beatPulse * 0.08))
      .fill({ color: 0xffffff, alpha: base * 0.055 });

    const plumeCount = this.quality.coarse ? 3 : 5;
    for (let i = 0; i < plumeCount; i += 1) {
      const phase = t * (0.11 + i * 0.018) + i * 1.7;
      const side = i % 2 ? -1 : 1;
      const x = cx + Math.sin(phase) * layout.boardW * (0.8 + i * 0.16) * side;
      const y = cy + Math.cos(phase * 0.72) * layout.boardH * (0.18 + i * 0.035);
      const w = layout.boardW * (0.62 + energy * 0.7 + i * 0.12);
      const h = layout.boardH * (0.2 + energy * 0.18);
      g.roundRect(x - w / 2, y - h / 2, w, h, Math.max(12, h / 2))
        .fill({ color: colors[i % colors.length] || stage.accent, alpha: base * (0.06 + i * 0.006) });
    }

    if (beatPulse > 0.04 || this.worldSurge > 0.08) {
      const pulse = Math.max(beatPulse, this.worldSurge * 0.6);
      g.roundRect(layout.boardX - layout.cell * 0.8, layout.boardY - layout.cell * 0.8, layout.boardW + layout.cell * 1.6, layout.boardH + layout.cell * 1.6, Math.max(6, layout.cell * 0.18))
        .stroke({ color: 0xffffff, alpha: pulse * 0.11, width: Math.max(1.2, layout.cell * 0.12) });
      g.roundRect(layout.boardX - layout.cell * 1.35, layout.boardY - layout.cell * 1.35, layout.boardW + layout.cell * 2.7, layout.boardH + layout.cell * 2.7, Math.max(8, layout.cell * 0.28))
        .stroke({ color: stage.accent, alpha: pulse * 0.08, width: Math.max(1.4, layout.cell * 0.18) });
    }
  }

  drawCinematicLightShell(layout, stage, t, energy, beatPulse, snapshot, cx, cy) {
    const g = this.bg;
    const colors = stageFxColors(stage);
    const lite = this.quality.coarse;
    const active = clamp(
      this.arrangement * 0.52
      + energy * 0.72
      + this.worldSurge * 0.7
      + this.zonePulse * 0.65
      + this.phrasePulse * 0.38
      + beatPulse * 0.22
      + Math.min(0.34, (snapshot.combo || 0) * 0.035),
      0,
      1,
    );
    if (active <= 0.035) return;

    const maxDim = Math.max(layout.w, layout.h);
    const shellCount = lite ? 4 : 8;
    for (let i = 0; i < shellCount; i += 1) {
      const phase = (t * (0.045 + i * 0.008) + i * 0.113 + this.stagePulse * 0.08) % 1;
      const radius = layout.boardW * (0.9 + phase * (2.9 + active * 1.2) + i * 0.09);
      const color = colors[i % colors.length] || stage.accent;
      const alpha = active * (1 - phase) * (lite ? 0.028 : 0.046);
      g.circle(cx, cy, radius)
        .stroke({ color, alpha, width: Math.max(0.9, layout.cell * (0.035 + active * 0.065)) });
    }

    const spokeCount = lite ? 8 : 18;
    for (let i = 0; i < spokeCount; i += 1) {
      const p = i / spokeCount;
      const angle = p * Math.PI * 2 + t * (0.04 + active * 0.025) + Math.sin(t * 0.13 + i) * 0.14;
      const inner = layout.boardW * (0.56 + Math.sin(t * 0.2 + i) * 0.06);
      const outer = maxDim * (0.42 + active * 0.18 + (i % 3) * 0.035);
      const color = i % 4 === 0 ? 0xffffff : (colors[(i + 1) % colors.length] || stage.accent);
      const x1 = cx + Math.cos(angle) * inner;
      const y1 = cy + Math.sin(angle) * inner * 0.72;
      const x2 = cx + Math.cos(angle) * outer;
      const y2 = cy + Math.sin(angle) * outer * 0.72;
      g.moveTo(x1, y1);
      g.lineTo(x2, y2);
      g.stroke({ color, alpha: active * (lite ? 0.018 : 0.032), width: Math.max(0.7, layout.cell * 0.025) });
    }

    const washAlpha = active * (snapshot.zoneActive ? 0.06 : 0.032);
    g.roundRect(
      layout.boardX - layout.boardW * 0.58,
      layout.boardY - layout.boardH * 0.12,
      layout.boardW * 2.16,
      layout.boardH * 1.24,
      Math.max(layout.cell, layout.boardW * 0.32),
    ).fill({ color: stage.accent, alpha: washAlpha });
    g.roundRect(
      layout.boardX - layout.boardW * 0.28,
      layout.boardY - layout.cell * 1.6,
      layout.boardW * 1.56,
      layout.boardH + layout.cell * 3.2,
      Math.max(layout.cell * 0.6, layout.boardW * 0.16),
    ).stroke({
      color: 0xffffff,
      alpha: active * (0.035 + beatPulse * 0.03 + this.worldSurge * 0.04),
      width: Math.max(1.2, layout.cell * (0.08 + active * 0.11)),
    });
  }

  drawParticleVeil(layout, stage, t, energy, beatPulse, snapshot, cx, cy) {
    const g = this.bg;
    const colors = stageFxColors(stage);
    const lite = this.quality.coarse;
    const stageSeed = Math.max(0, STAGES.indexOf(stage));
    const count = lite ? (layout.portrait ? 64 : 82) : 150;
    const active = clamp(
      0.22
      + this.arrangement * 0.56
      + energy * 0.68
      + beatPulse * 0.28
      + this.worldSurge * 0.7
      + this.zonePulse * 0.62
      + this.stagePulse * 0.38,
      0,
      1,
    );
    const orbitScale = layout.portrait ? 0.68 : 1;
    const verticalScale = layout.portrait ? 0.86 : 1;
    const kind = stage.kind || "tide";
    for (let i = 0; i < count; i += 1) {
      const raw = Math.sin((i + 1) * 12.9898 + stageSeed * 78.233) * 43758.5453;
      const seed = raw - Math.floor(raw);
      const raw2 = Math.sin((i + 3) * 43.271 + stageSeed * 19.17) * 24634.6345;
      const depth = raw2 - Math.floor(raw2);
      const side = seed > 0.5 ? 1 : -1;
      const speed = 0.035 + depth * 0.08 + this.zonePulse * 0.045 + this.worldSurge * 0.055;
      let angle = seed * Math.PI * 2 + t * speed * side + this.stagePulse * 0.12;
      let x;
      let y;

      if (kind === "ember") {
        angle = -Math.PI * 0.12 + ((seed + t * speed * 0.8) % 1) * Math.PI * 1.26;
        const rx = layout.boardW * (0.78 + depth * 1.24) * orbitScale;
        const ry = layout.boardH * (0.32 + depth * 0.36) * verticalScale;
        x = cx + Math.cos(angle) * rx * side + Math.sin(t * 0.7 + i) * layout.cell * 0.65;
        y = layout.boardY + layout.boardH * (0.86 - depth * 0.18) - Math.abs(Math.sin(angle)) * ry;
      } else if (kind === "signal" || kind === "core") {
        const rx = layout.boardW * (0.72 + depth * 1.58) * orbitScale;
        const ry = layout.boardH * (0.18 + seed * 0.44) * verticalScale;
        x = cx + Math.cos(angle) * rx;
        y = cy + Math.sin(angle * 0.82) * ry;
      } else if (kind === "aurora") {
        const column = (seed + Math.sin(t * 0.04 + i) * 0.025) % 1;
        x = layout.w * column;
        y = layout.boardY - layout.cell * 1.6 + ((depth + t * speed * 1.7) % 1) * (layout.boardH + layout.cell * 3.2);
        x += Math.sin(y * 0.018 + t * 0.42 + i) * layout.cell * (1.1 + active * 1.7);
      } else {
        const travel = (seed + t * speed) % 1;
        angle = -Math.PI * 1.06 + travel * Math.PI * 1.82;
        const rx = layout.boardW * (0.82 + depth * 1.52) * orbitScale;
        const ry = layout.boardH * (0.18 + seed * 0.44) * verticalScale;
        x = cx + Math.cos(angle) * rx + Math.sin(t * 0.56 + i) * layout.cell * 0.75;
        y = layout.boardY + layout.boardH * (0.12 + depth * 0.16) + Math.sin(angle) * ry;
      }

      const insideBoard = x > layout.boardX - layout.cell * 0.2
        && x < layout.boardX + layout.boardW + layout.cell * 0.2
        && y > layout.boardY - layout.cell * 0.2
        && y < layout.boardY + layout.boardH + layout.cell * 0.2;
      if (insideBoard || x < -layout.cell * 2 || x > layout.w + layout.cell * 2 || y < -layout.cell * 3 || y > layout.h + layout.cell * 3) {
        continue;
      }

      const twinkle = 0.52 + Math.sin(t * (2.2 + seed * 4.4) + depth * 24) * 0.48;
      const color = seed > 0.78 ? 0xffffff : (colors[(i + stageSeed) % colors.length] || stage.accent);
      const alpha = clamp((0.042 + active * 0.22 + this.worldSurge * 0.12 + this.zonePulse * 0.08) * twinkle, 0.018, 0.42);
      const size = Math.max(0.9, layout.cell * (0.026 + depth * 0.048) * (1 + active * 0.72));
      g.circle(x, y, size)
        .fill({ color, alpha });
      if (i % 5 === 0) {
        g.circle(x, y, size * (2.8 + active * 1.6))
          .fill({ color, alpha: alpha * 0.075 });
      }
      if (i % 11 === 0) {
        const len = layout.cell * (1.2 + depth * 2.4 + active * 1.8);
        const dx = Math.cos(angle) * len;
        const dy = Math.sin(angle) * len * 0.42;
        g.moveTo(x - dx, y - dy);
        g.lineTo(x + dx * 0.32, y + dy * 0.32);
        g.stroke({ color, alpha: alpha * 0.54, width: Math.max(0.7, layout.cell * 0.026) });
      }
    }
  }

  drawStageDepthArchitecture(layout, stage, t, energy, beatPulse, snapshot, cx, cy) { var __oc129, __oc130, __oc131;
    const g = this.bg;
    const colors = stageFxColors(stage);
    const lite = this.quality.coarse;
    const active = clamp(
      this.arrangement * 0.48
      + energy * 0.52
      + this.worldSurge * 0.34
      + this.stagePulse * 0.42
      + this.zonePulse * 0.32
      + beatPulse * 0.16,
      0,
      1,
    );
    if (active <= 0.025) return;

    const count = lite ? 4 : 9;
    const maxDim = Math.max(layout.w, layout.h);
    const kind = stage.kind || "tide";
    if (kind === "ember") {
      for (let i = 0; i < count + 3; i += 1) {
        const p = (t * (0.02 + i * 0.004) + i * 0.137) % 1;
        const y = layout.h * (0.2 + p * 0.72);
        const w = layout.w * (0.24 + active * 0.32 + (i % 3) * 0.04);
        const x = layout.w * ((i * 0.219 + Math.sin(t * 0.09 + i) * 0.05) % 1);
        g.moveTo(x - w, y + layout.cell * 0.8);
        g.lineTo(x + w, y - layout.cell * (2.2 + active * 2.4));
        g.stroke({
          color: colors[i % colors.length] || stage.accent,
          alpha: active * (0.035 + (1 - p) * 0.035),
          width: Math.max(1.2, layout.cell * (0.06 + active * 0.08)),
        });
      }
    } else if (kind === "signal") {
      for (let i = 0; i < count + 4; i += 1) {
        const phase = (t * 0.045 + i / (count + 4)) % 1;
        const rx = layout.boardW * (1.15 + phase * (2.4 + active) + i * 0.025);
        const ry = layout.boardH * (0.28 + phase * 0.8);
        (((__oc131 = (__oc130 = (__oc129 = g.ellipse) === null || __oc129 === void 0 ? void 0 : __oc129.call(g, cx, cy, rx, ry)) === null || __oc130 === void 0 ? void 0 : __oc130.stroke) === null || __oc131 === void 0 ? void 0 : __oc131.call(__oc130, { color: colors[i % colors.length] || stage.accent, alpha: active * (1 - phase) * 0.045, width: 1 + active * 2 })));
        if (!g.ellipse) {
          g.circle(cx, cy, Math.max(rx, ry)).stroke({ color: colors[i % colors.length] || stage.accent, alpha: active * (1 - phase) * 0.025, width: 1 + active * 2 });
        }
      }
      const nodeCount = lite ? 12 : 26;
      for (let i = 0; i < nodeCount; i += 1) {
        const a = i / nodeCount * Math.PI * 2 + t * 0.055;
        const r = layout.boardW * (1.15 + (i % 4) * 0.18);
        const x = cx + Math.cos(a) * r;
        const y = cy + Math.sin(a * 0.88) * r * 0.72;
        g.circle(x, y, Math.max(1.2, layout.cell * (0.025 + active * 0.04)))
          .fill({ color: i % 3 === 0 ? 0xffffff : colors[i % colors.length], alpha: active * 0.18 });
      }
    } else if (kind === "aurora") {
      for (let i = 0; i < count; i += 1) {
        const x = layout.w * (-0.18 + i / Math.max(1, count - 1) * 1.36);
        const top = -layout.cell * 2;
        const bottom = layout.h + layout.cell * 2;
        g.moveTo(x, top);
        for (let s = 0; s <= 12; s += 1) {
          const p = s / 12;
          g.lineTo(x + Math.sin(p * Math.PI * 2 + t * (0.38 + i * 0.02) + i) * layout.cell * (1.4 + active * 2.8), top + (bottom - top) * p);
        }
        g.stroke({
          color: colors[i % colors.length] || stage.accent,
          alpha: active * 0.052,
          width: layout.cell * (0.24 + active * 0.35),
        });
      }
    } else if (kind === "core") {
      const beamW = layout.boardW * (0.26 + active * 0.38);
      g.roundRect(cx - beamW / 2, -layout.cell, beamW, layout.h + layout.cell * 2, beamW / 2)
        .fill({ color: 0xffffff, alpha: active * 0.042 });
      for (let i = 0; i < count + 5; i += 1) {
        const phase = (t * 0.08 + i * 0.077) % 1;
        const radius = layout.boardW * (0.72 + phase * 3.6);
        g.circle(cx, cy, radius)
          .stroke({ color: i % 2 ? stage.accent : 0xffffff, alpha: active * (1 - phase) * 0.068, width: 1.2 + active * 3.8 });
      }
    } else {
      for (let i = 0; i < count + 2; i += 1) {
        const phase = t * (0.06 + i * 0.006) + i * 0.63;
        const radius = maxDim * (0.14 + i * 0.035 + active * 0.04);
        const x = cx + Math.cos(phase) * layout.boardW * (0.9 + i * 0.08);
        const y = cy + Math.sin(phase * 0.72) * layout.boardH * (0.22 + i * 0.025);
        g.circle(x, y, radius)
          .stroke({ color: colors[i % colors.length] || stage.accent, alpha: active * 0.018, width: Math.max(1, layout.cell * 0.055) });
      }
    }

    if (snapshot.combo > 0 || this.worldSurge > 0.08) {
      const burst = clamp(this.worldSurge * 0.48 + Math.min(0.28, snapshot.combo * 0.025), 0, 0.66);
      g.roundRect(layout.boardX - layout.boardW * 0.82, layout.boardY + layout.boardH * 0.64, layout.boardW * 2.64, layout.cell * (1.4 + active * 2.2), layout.cell)
        .fill({ color: 0xffffff, alpha: burst * 0.06 });
      g.roundRect(layout.boardX - layout.boardW * 0.9, layout.boardY + layout.boardH * 0.64 + layout.cell * 0.22, layout.boardW * 2.8, Math.max(2, layout.cell * 0.09), layout.cell * 0.04)
        .fill({ color: stage.accent, alpha: burst * 0.18 });
    }
  }

  drawDepthCurtains(layout, stage, t, energy, snapshot, cx, cy) {
    const g = this.bg;
    const lite = this.quality.coarse;
    const colors = stageFxColors(stage);
    const count = lite ? 3 : 7;
    const arrangement = this.arrangement;
    const zone = snapshot.zoneActive ? 1 : 0;
    const widthBase = Math.max(layout.cell * 0.7, layout.boardW * 0.018);
    for (let sideIndex = 0; sideIndex < 2; sideIndex += 1) {
      const side = sideIndex === 0 ? -1 : 1;
      const anchorX = side < 0 ? layout.boardX - layout.boardW * 0.44 : layout.boardX + layout.boardW * 1.44;
      for (let i = 0; i < count; i += 1) {
        const color = colors[(i + sideIndex) % colors.length] || stage.accent;
        const phase = t * (0.14 + i * 0.017) + i * 1.77 + sideIndex * 0.9;
        const spread = layout.boardW * (0.6 + i * 0.18 + arrangement * 0.22);
        const x0 = anchorX + Math.sin(phase) * layout.boardW * 0.18;
        const y0 = layout.h * (-0.08 + i / Math.max(1, count - 1) * 1.08);
        const segments = lite ? 7 : 13;
        g.moveTo(x0, y0);
        for (let s = 1; s <= segments; s += 1) {
          const p = s / segments;
          const x = x0 + side * Math.sin(p * Math.PI * 1.15 + phase) * spread * (0.16 + p * 0.36);
          const y = y0 + (p - 0.5) * layout.h * 0.46 + Math.cos(phase + p * 5.2) * layout.cell * (1.4 + arrangement);
          g.lineTo(x, y);
        }
        g.stroke({
          color,
          alpha: (0.018 + arrangement * 0.05 + energy * 0.035 + zone * 0.04) * (1 - i * 0.055),
          width: widthBase * (1.4 + i * 0.42 + energy * 1.8),
        });
      }
    }

    if (!lite) {
      const haloCount = 8;
      for (let i = 0; i < haloCount; i += 1) {
        const phase = (t * 0.08 + i / haloCount + this.phrasePulse * 0.08) % 1;
        const radius = layout.boardW * (1.2 + phase * (2.4 + arrangement));
        g.circle(cx, cy, radius)
          .stroke({
            color: i % 2 ? colors[1] || stage.accent : colors[0] || 0xffffff,
            alpha: (1 - phase) * (0.018 + arrangement * 0.035 + this.phrasePulse * 0.05),
            width: 0.9 + energy * 2.4,
          });
      }
    }
  }

  updateDistortion(layout, t, energy, beatPulse, snapshot) { var __oc132;
    const sprite = this.distortionSprite;
    if (!sprite) return;
    const cover = Math.max(layout.w, layout.h) / 128;
    sprite.position.set(layout.w / 2 + Math.sin(t * 0.19) * layout.w * 0.08, layout.h / 2 + Math.cos(t * 0.16) * layout.h * 0.06);
    sprite.scale.set(cover * (1.65 + energy * 0.24));
    sprite.rotation = t * 0.045;
    if (!(((__oc132 = this.distortionFilter) === null || __oc132 === void 0 ? void 0 : __oc132.scale))) return;
    const strength = this.quality.coarse
      ? 0
      : clamp(0.35 + this.arrangement * 3.6 + this.worldSurge * 8.5 + this.zonePulse * 7 + beatPulse * 3.8 + (snapshot.combo || 0) * 0.24, 0, 16);
    this.distortionFilter.scale.x = Math.sin(t * 0.7) * strength;
    this.distortionFilter.scale.y = Math.cos(t * 0.61) * strength * 0.72;
  }

  drawStagePlate(layout, stage, t, energy, beatPulse, cx, cy) { var __oc133, __oc134, __oc135, __oc136, __oc137;
    const sprite = this.bgPlate;
    const texture = (((__oc133 = this.stageArtTextures) === null || __oc133 === void 0 ? void 0 : __oc133[stage === null || stage === void 0 ? void 0 : stage.kind])) || this.bgPlateTexture || this.bgPlateFallbackTexture;
    if (!sprite || !texture) return;
    if (sprite.texture !== texture) {
      sprite.texture = texture;
      this.bgPlateTexture = texture;
      (((__oc135 = (__oc134 = sprite.anchor) === null || __oc134 === void 0 ? void 0 : __oc134.set) === null || __oc135 === void 0 ? void 0 : __oc135.call(__oc134, 0.5)));
      sprite.visible = true;
    }
    if (!sprite.visible) sprite.visible = true;
    const tw = texture.width || (((__oc136 = sprite.texture) === null || __oc136 === void 0 ? void 0 : __oc136.width)) || 1;
    const th = texture.height || (((__oc137 = sprite.texture) === null || __oc137 === void 0 ? void 0 : __oc137.height)) || 1;
    const scale = Math.max(layout.w / tw, layout.h / th) * (1.018 + this.arrangement * 0.012 + energy * 0.03 + beatPulse * 0.015 + this.stagePulse * 0.018);
    const driftX = Math.sin(t * 0.055 + this.stagePulse) * layout.w * 0.018;
    const driftY = Math.cos(t * 0.047 + this.worldSurge) * layout.h * 0.014;
    const tint = stage.kind === "ember"
      ? 0xffb06a
      : stage.kind === "signal"
        ? 0xff9bed
        : stage.kind === "aurora"
          ? 0xa8c6ff
          : stage.kind === "core"
            ? 0xeaf7ff
            : 0xffffff;
    const baseAlpha = stage.kind === "tide" ? 0.58 : stage.kind === "core" ? 0.4 : 0.34;
    sprite.tint = tint;
    sprite.alpha = clamp(baseAlpha * (0.48 + this.arrangement * 0.62) + energy * 0.1 + this.worldSurge * 0.09 + beatPulse * 0.045 + this.stagePulse * 0.12, 0.18, 0.9);
    sprite.scale.set(scale);
    sprite.position.set(layout.w / 2 + driftX, layout.h / 2 + driftY);
    sprite.rotation = Math.sin(t * 0.026) * 0.012 + this.cameraRoll * 0.24;
  }

  drawStageMotifs(layout, stage, t, energy, snapshot, cx, cy) {
    const g = this.bg;
    const colors = stageFxColors(stage);
    const kind = stage.kind || "tide";
    const pulse = this.stagePulse + this.worldSurge + this.zonePulse * 0.65;
    const lite = this.quality.coarse;

    if (kind === "ember") {
      for (let i = 0; i < (lite ? 5 : 9); i += 1) {
        const y = layout.h * (0.18 + i * 0.085);
        const drift = (t * (18 + i * 2.5) + i * 31) % (layout.w + 220);
        g.moveTo(drift - 190, y + Math.sin(t * 0.8 + i) * 24);
        g.lineTo(drift - 40, y - 20 + Math.cos(t * 0.4 + i) * 12);
        g.stroke({ color: colors[i % colors.length], alpha: 0.08 + energy * 0.11, width: 1 + energy * 3 });
      }
      g.circle(cx, layout.boardY + layout.boardH + layout.cell * 1.5, layout.boardW * (1.1 + energy * 0.7))
        .fill({ color: stage.accent, alpha: 0.04 + energy * 0.08 });
    } else if (kind === "signal") {
      for (let i = 0; i < (lite ? 5 : 10); i += 1) {
        const phase = (t * 0.12 + i * 0.1) % 1;
        g.circle(cx, cy, layout.boardW * (0.72 + phase * (3.8 + i * 0.1)))
          .stroke({ color: i % 2 ? colors[0] : colors[1], alpha: (1 - phase) * (0.035 + energy * 0.065), width: 1 + energy * 2.5 });
      }
      const dotCount = lite ? 22 : 42;
      for (let i = 0; i < dotCount; i += 1) {
        const a = i / dotCount * Math.PI * 2 + t * 0.08;
        const r = layout.boardW * (1.5 + Math.sin(i * 2.7) * 0.36);
        g.circle(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.72, 1.2 + energy * 2.8)
          .fill({ color: colors[i % colors.length], alpha: 0.08 + energy * 0.16 });
      }
    } else if (kind === "aurora") {
      for (let i = 0; i < (lite ? 4 : 8); i += 1) {
        const baseX = layout.w * (-0.1 + i * 0.18 + Math.sin(t * 0.12 + i) * 0.03);
        g.moveTo(baseX, -40);
        for (let y = -40; y <= layout.h + 60; y += Math.max(lite ? 46 : 26, layout.h / (lite ? 14 : 24))) {
          const x = baseX + y * 0.18 + Math.sin(y * 0.014 + t * (0.9 + i * 0.04)) * (28 + energy * 42);
          g.lineTo(x, y);
        }
        g.stroke({ color: colors[i % colors.length], alpha: 0.035 + energy * 0.09, width: 6 + energy * 10 });
      }
    } else if (kind === "core") {
      const beamW = layout.boardW * (0.18 + energy * 0.16 + pulse * 0.24);
      g.roundRect(cx - beamW / 2, -layout.cell, beamW, layout.h + layout.cell * 2, beamW / 2)
        .fill({ color: 0xffffff, alpha: 0.025 + energy * 0.085 + pulse * 0.08 });
      const ringCount = lite ? 4 : 7;
      for (let i = 0; i < ringCount; i += 1) {
        const phase = (t * 0.18 + i / ringCount) % 1;
        g.circle(cx, cy, layout.boardW * (0.64 + phase * 2.5))
          .stroke({ color: i % 2 ? stage.accent : 0xffffff, alpha: (1 - phase) * (0.04 + energy * 0.11), width: 1.4 + energy * 3.5 });
      }
    } else {
      const waveCount = lite ? (layout.portrait ? 4 : 6) : (layout.portrait ? 8 : 12);
      for (let i = 0; i < waveCount; i += 1) {
        const y = layout.h * (0.12 + i / (waveCount + 0.5) * 0.78);
        const amp = 14 + energy * 42 + i * 1.4;
        const step = Math.max(lite ? 34 : 16, layout.w / (lite ? 18 : 32));
        g.moveTo(-30, y);
        for (let x = -30; x <= layout.w + 36; x += step) {
          const yy = y + Math.sin(x * 0.015 + t * (0.96 + i * 0.055) + i) * amp;
          g.lineTo(x, yy);
        }
        g.stroke({ color: colors[i % colors.length] || stage.accent, alpha: 0.035 + energy * 0.085, width: 1.2 + energy * 2.6 });
      }
    }
  }

  drawParticleSwarm(layout, stage, t, energy, snapshot) {
    const cx = layout.boardX + layout.boardW / 2;
    const cy = layout.boardY + layout.boardH / 2;
    const colors = stageFxColors(stage);
    const stageWarm = stage.kind === "ember" || stage.kind === "core";
    const arrangement = this.arrangement;
    const baseAlpha = (layout.portrait ? 0.28 : 0.3) + arrangement * (layout.portrait ? 0.24 : 0.3);
    const zoneBoost = snapshot.zoneActive ? 0.5 : 0;
    const comboBoost = Math.min(0.32, snapshot.combo * 0.048);
    const flowBoost = 0.72 + arrangement * 0.52 + this.zonePulse * 0.9 + this.stagePulse * 0.8 + this.worldSurge * 0.65;
    const orbitScale = layout.portrait ? 0.62 : 1;
    const verticalScale = layout.portrait ? 0.84 : 1;
    this.swarmTick = (this.swarmTick + 1) % 120;
    if (this.quality.coarse && this.swarmTick % 2 === 1) return;

    for (const entry of this.swarmSprites) {
      const p = entry.particle;
      const travel = (p.lane + t * 0.022 * p.speed * flowBoost + this.stagePulse * 0.04 + this.worldSurge * 0.05) % 1;
      const ribbon = p.band < 0.64;
      let x;
      let y;
      let rotation = 0;
      if (ribbon) {
        if (stage.kind === "ember") {
          const angle = -Math.PI * 0.15 + travel * Math.PI * 1.22 + p.phase * 0.08;
          const rx = layout.boardW * (1.0 + p.orbit * 2.25) * orbitScale;
          const ry = layout.boardH * (0.44 + p.orbit * 0.34) * verticalScale;
          x = cx + Math.cos(angle) * rx * p.side + Math.sin(t * 1.2 + p.phase) * 26;
          y = layout.boardY + layout.boardH * (0.88 - p.orbit * 0.3) - Math.abs(Math.sin(angle)) * ry + Math.cos(t * 0.7 + p.phase) * 20;
          rotation = -Math.PI * 0.5 + angle * 0.2;
        } else if (stage.kind === "signal" || stage.kind === "core") {
          const angle = travel * Math.PI * 2 + p.phase;
          const rx = layout.boardW * (0.95 + p.orbit * 2.25) * orbitScale;
          const ry = layout.boardH * (0.3 + p.orbit * 0.48) * verticalScale;
          x = cx + Math.cos(angle) * rx + Math.sin(t * 0.8 + p.phase) * 18;
          y = cy + Math.sin(angle * 0.78) * ry + Math.cos(t * 0.7 + p.phase) * 16;
          rotation = angle + Math.PI * 0.5;
        } else {
          const angle = -Math.PI * 1.08 + travel * Math.PI * 1.78;
          const rx = layout.boardW * (0.98 + p.orbit * 2.05) * orbitScale;
          const ry = layout.boardH * (0.22 + p.orbit * 0.58) * verticalScale;
          const crest = stage.kind === "aurora" ? Math.sin(travel * Math.PI * 2 + p.phase) * layout.boardH * 0.18 * verticalScale : 0;
          x = cx + Math.cos(angle) * rx + Math.sin(t * 0.72 + p.phase) * 22;
          y = layout.boardY + layout.boardH * (0.08 + p.orbit * 0.16) + Math.sin(angle) * ry + crest + Math.cos(t * 0.8 + p.phase) * 15;
          rotation = angle + Math.PI * 0.5;
        }
      } else if (p.band < 0.86) {
        const angle = travel * Math.PI * 2 + p.phase;
        const sideBias = stage.kind === "aurora" ? Math.sin(t * 0.13 + p.phase) : p.side;
        const rx = layout.boardW * (1.16 + p.orbit * 2.55) * orbitScale;
        const ry = layout.boardH * (0.5 + p.orbit * 0.45) * verticalScale;
        x = cx + sideBias * rx + Math.cos(angle) * layout.boardW * (0.22 + p.depth * 0.34) * orbitScale;
        y = cy + Math.sin(angle * 0.72) * ry + Math.cos(t * 0.5 + p.phase) * 24;
        rotation = angle;
      } else {
        const drift = (travel + p.phase * 0.03) % 1;
        const angle = p.phase + t * 0.06 * p.side;
        x = ((p.seed * 37.1 + drift * layout.w * (1.15 + p.depth * 0.45)) % (layout.w + 180)) - 90;
        y = layout.h * ((p.seed * 0.013) % 1) + Math.sin(angle) * (22 + p.depth * 34);
        rotation = angle;
      }
      const nearBoard = x > layout.boardX - layout.boardW * 0.2
        && x < layout.boardX + layout.boardW * 1.2
        && y > layout.boardY - layout.cell * 1.2
        && y < layout.boardY + layout.boardH + layout.cell * 1.2;
      const insideBoard = x > layout.boardX - layout.cell * 0.25
        && x < layout.boardX + layout.boardW + layout.cell * 0.25
        && y > layout.boardY - layout.cell * 0.25
        && y < layout.boardY + layout.boardH + layout.cell * 0.25;
      if (insideBoard || (nearBoard && p.band > 0.7) || x < -64 || x > layout.w + 64 || y < -64 || y > layout.h + 64) {
        this.hideParticleNode(entry.sprite);
        if (entry.glow) this.hideParticleNode(entry.glow);
        continue;
      }

      const twinkle = 0.48 + Math.sin(t * (3.6 + p.speed * 1.8) + p.phase) * 0.36;
      const color = p.colorBias > 0.72
        ? 0xffffff
        : (p.colorBias > 0.42 ? colors[0] : (stageWarm ? 0xffd36e : (colors[1] || stage.accent)));
      const stageAlpha = stage.kind === "core" ? 0.12 : 0;
      const alpha = clamp(baseAlpha * twinkle + energy * 0.32 + arrangement * 0.12 + zoneBoost + comboBoost + stageAlpha, 0.055, 0.98);
      const size = p.size * (0.96 + arrangement * 0.5 + energy * 2.75 + this.worldSurge * 1.7 + (snapshot.zoneActive ? 2.1 : 0));
      const spriteScale = Math.max(0.048, size / 14);
      const lensScale = p.band < 0.24 ? 2.05 : 1;
      this.showParticleNode(entry.sprite, x, y, color, alpha, spriteScale * (ribbon ? 1.86 : 1.18) * lensScale, rotation);
      if (entry.glow) {
        this.showParticleNode(
          entry.glow,
          x,
          y,
          color,
          alpha * (snapshot.zoneActive ? 0.54 : 0.34),
          spriteScale * (snapshot.zoneActive ? 7.8 : 5.6),
          rotation,
        );
      }
    }
  }

  updateMeteors(layout, stage, dt, energy) {
    const g = this.bg;
    const spawnChance = ((this.quality.coarse ? 0.012 : 0.024) + energy * 0.018) * (0.55 + this.arrangement * 0.75);
    if (Math.random() < spawnChance && this.meteors.length < (this.quality.coarse ? 8 : 18)) {
      const fromLeft = Math.random() > 0.5;
      this.meteors.push({
        x: fromLeft ? -40 : layout.w + 40,
        y: Math.random() * layout.h * 0.78,
        vx: (fromLeft ? 1 : -1) * (5 + Math.random() * 7),
        vy: 2.2 + Math.random() * 3.6,
        life: 70 + Math.random() * 60,
        maxLife: 110,
        color: Math.random() > 0.5 ? stage.accent : stageFxColor(stage, Math.floor(Math.random() * stageFxColors(stage).length)),
      });
    }
    const decay = dt / 16.67;
    this.meteors = this.meteors.filter((m) => {
      m.life -= decay;
      m.x += m.vx * decay;
      m.y += m.vy * decay;
      if (m.life <= 0 || m.y > layout.h + 80 || m.x < -120 || m.x > layout.w + 120) return false;
      const alpha = clamp(m.life / m.maxLife, 0, 1);
      g.moveTo(m.x, m.y);
      g.lineTo(m.x - m.vx * 7, m.y - m.vy * 7);
      g.stroke({ color: m.color, alpha: 0.16 + alpha * 0.5, width: 1.5 + energy * 2.5 });
      g.circle(m.x, m.y, 1.6 + energy * 2).fill({ color: 0xffffff, alpha: 0.32 + alpha * 0.44 });
      return true;
    });
  }

  drawBoard(layout, snapshot, dt = 16.67) {
    const g = this.board;
    const stage = snapshot.stage || STAGES[0];
    const shakeX = (Math.random() - 0.5) * this.shake;
    const shakeY = (Math.random() - 0.5) * this.shake;
    const bx = layout.boardX + shakeX;
    const by = layout.boardY + shakeY;
    const cell = layout.cell;
    g.clear();
    this.beginBlockSprites();

    const boardEnergy = clamp(this.arrangement * 0.24 + this.inputHeat * 0.22 + this.zonePulse + this.comboPulse * 0.55 + (snapshot.combo >= 2 ? 0.18 : 0), 0, 1);
    const framePulse = Math.max(boardEnergy, this.worldSurge * 0.62, this.beatHit * 0.2, this.phrasePulse * 0.28);
    g.roundRect(bx - 44, by - 44, layout.boardW + 88, layout.boardH + 88, 12)
      .fill({ color: stage.accent, alpha: 0.018 + framePulse * 0.042 });
    g.roundRect(bx - 34, by - 34, layout.boardW + 68, layout.boardH + 68, 10)
      .stroke({ color: stage.accent, alpha: 0.035 + framePulse * 0.18, width: Math.max(4, cell * (0.22 + framePulse * 0.32)) });
    g.roundRect(bx - 24, by - 24, layout.boardW + 48, layout.boardH + 48, 8)
      .stroke({ color: 0xffffff, alpha: 0.018 + framePulse * 0.11, width: Math.max(1.6, cell * (0.08 + framePulse * 0.1)) });
    g.roundRect(bx - 28, by - 28, layout.boardW + 56, layout.boardH + 56, 8)
      .fill({ color: 0x000000, alpha: 0.18 + boardEnergy * 0.18 });
    g.roundRect(bx - 18, by - 18, layout.boardW + 36, layout.boardH + 36, 6)
      .stroke({ color: stage.accent, alpha: 0.05 + boardEnergy * 0.22, width: 7 + boardEnergy * 12 });
    g.roundRect(bx - 7, by - 7, layout.boardW + 14, layout.boardH + 14, 4)
      .fill({ color: 0x00030a, alpha: 0.42 })
      .stroke({ color: stage.accent, alpha: 0.34 + boardEnergy * 0.52, width: 1.2 + boardEnergy * 2.4 });
    g.rect(bx, by, layout.boardW, layout.boardH)
      .fill({ color: 0x01040a, alpha: 0.82 });
    g.rect(bx + 1, by + 1, layout.boardW - 2, layout.boardH - 2)
      .stroke({ color: 0xffffff, alpha: 0.08 + boardEnergy * 0.12, width: 1 });

    if (snapshot.danger && !this.motionPreference.matches) {
      const dangerPulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.009);
      g.rect(bx + 1, by + 1, layout.boardW - 2, cell * 4)
        .fill({ color: 0xff4d6d, alpha: 0.06 + dangerPulse * 0.1 });
      g.rect(bx + 1, by + 1, layout.boardW - 2, Math.max(2, cell * 0.1))
        .fill({ color: 0xff5d73, alpha: 0.35 + dangerPulse * 0.45 });
    }

    const scanY = by + ((performance.now() * 0.035) % layout.boardH);
    g.rect(bx + 1, scanY, layout.boardW - 2, 1.4 + boardEnergy * 3)
      .fill({ color: stage.accent, alpha: 0.035 + boardEnergy * 0.1 });

    for (let x = 1; x < COLS; x += 1) {
      const px = bx + x * cell;
      g.moveTo(px, by);
      g.lineTo(px, by + layout.boardH);
      g.stroke({ color: 0xffffff, alpha: 0.035, width: 1 });
    }
    for (let y = 1; y < ROWS; y += 1) {
      const py = by + y * cell;
      g.moveTo(bx, py);
      g.lineTo(bx + layout.boardW, py);
      g.stroke({ color: 0xffffff, alpha: 0.03, width: 1 });
    }

    for (let y = 0; y < ROWS; y += 1) {
      for (let x = 0; x < COLS; x += 1) {
        const px = bx + x * cell;
        const py = by + y * cell;
        const cellData = snapshot.grid[y][x];
        if (cellData) this.drawBlock(g, px, py, cell, stageCellColor(stage, cellData, cellData.color), 0.95, false);
      }
    }

    if (snapshot.zoneLines > 0 || snapshot.zoneActive) {
      const stored = Math.min(ROWS, snapshot.zoneLines);
      for (let i = 0; i < stored; i += 1) {
        const yy = by + layout.boardH - (i + 1) * Math.max(4, cell * 0.28);
        g.rect(bx + 3, yy, layout.boardW - 6, Math.max(3, cell * 0.16))
          .fill({ color: i % 2 ? stage.accent : 0xffffff, alpha: 0.18 + this.zonePulse * 0.28 });
      }
    }

    const lockProgress = snapshot.lockProgress || 0;
    const activeAlpha = snapshot.zoneActive
      ? 1
      : (lockProgress > 0 ? clamp(0.84 + Math.sin(performance.now() * 0.024) * 0.16, 0.72, 1) : 0.98);
    this.drawPiece(g, snapshot.ghost, bx, by, cell, 0.22, true, stage);
    if (!this.motionPreference.matches) this.drawPieceAura(g, snapshot.active, bx, by, cell, stage, snapshot.zoneActive);
    this.drawPiece(g, snapshot.active, bx, by, cell, activeAlpha, false, stage);

    if (snapshot.zoneActive) {
      const progressH = layout.boardH * (1 - snapshot.zoneProgress);
      g.rect(bx - 15, by + layout.boardH - progressH, 5, progressH)
        .fill({ color: 0xffffff, alpha: 0.72 });
    }
    if (this.zoneBannerText) {
      if (snapshot.zoneActive && snapshot.zoneLines > 0) {
        const labelW = Math.min(136, Math.max(108, layout.boardW * 0.48));
        const labelX = bx + layout.boardW / 2 - labelW / 2;
        const labelY = Math.min(layout.h - 32, by + layout.boardH + 10);
        this.drawLabelPill(g, labelX, labelY, labelW, 24, `+${snapshot.zoneLines} ZONE`, stage.accent || 0xffffff);
        this.zoneBannerText.text = `+${snapshot.zoneLines} ZONE`;
        this.zoneBannerText.position.set(labelX + labelW / 2, labelY + 5);
        this.zoneBannerText.visible = true;
      } else {
        this.zoneBannerText.visible = false;
      }
    }

    this.drawMiniPanel(g, layout.hold, "HOLD", snapshot.holdType ? [snapshot.holdType] : [], stage, snapshot.canHold !== false, this.holdLabelText);
    this.drawMiniPanel(g, layout.next, "NEXT", snapshot.queue, stage, true, this.nextLabelText);
    this.endBlockSprites();

    this.shake = Math.max(0, this.shake - 0.8 * ((dt || 16.67) / 16.67));
  }

  drawPiece(g, piece, bx, by, cell, alpha, ghost, stage = STAGES[0]) {
    if (!piece) return;
    const color = stagePieceColor(stage, piece.type, piece.color);
    for (let y = 0; y < piece.matrix.length; y += 1) {
      for (let x = 0; x < piece.matrix[y].length; x += 1) {
        if (!piece.matrix[y][x]) continue;
        const gy = piece.y + y;
        if (gy < 0) continue;
        const px = bx + (piece.x + x) * cell;
        const py = by + gy * cell;
        if (ghost) {
          const inset = cell * 0.14;
          const ghostSize = cell - inset * 2;
          g.roundRect(px + inset, py + inset, ghostSize, ghostSize, Math.max(1.5, cell * 0.06))
            .fill({ color, alpha: 0.14 })
            .stroke({ color, alpha: 0.56, width: Math.max(1.2, cell * 0.055) });
          g.roundRect(px + inset * 1.4, py + inset * 1.4, cell - inset * 2.8, cell - inset * 2.8, Math.max(1, cell * 0.04))
            .stroke({ color: 0xffffff, alpha: alpha * 0.9, width: Math.max(0.8, cell * 0.025) });
        } else {
          this.drawBlock(g, px, py, cell, color, alpha, true);
          const edgeInset = Math.max(1, cell * 0.045);
          g.roundRect(px + edgeInset, py + edgeInset, cell - edgeInset * 2, cell - edgeInset * 2, Math.max(2, cell * 0.075))
            .stroke({ color: 0xffffff, alpha: alpha * 0.94, width: Math.max(1.6, cell * 0.08) });
          g.roundRect(px + edgeInset * 1.8, py + edgeInset * 1.8, cell - edgeInset * 3.6, cell - edgeInset * 3.6, Math.max(1.5, cell * 0.055))
            .stroke({ color, alpha: alpha, width: Math.max(1.2, cell * 0.052) });
        }
      }
    }
  }

  drawPieceAura(g, piece, bx, by, cell, stage, zoneActive) {
    if (!piece) return;
    const t = performance.now() * 0.006;
    const pulse = 0.5 + Math.sin(t) * 0.5;
    const color = stagePieceColor(stage, piece.type, piece.color || ((stage === null || stage === void 0 ? void 0 : stage.accent)) || 0xffffff);
    for (let y = 0; y < piece.matrix.length; y += 1) {
      for (let x = 0; x < piece.matrix[y].length; x += 1) {
        if (!piece.matrix[y][x]) continue;
        const gy = piece.y + y;
        if (gy < 0) continue;
        const px = bx + (piece.x + x) * cell;
        const py = by + gy * cell;
        const inset = cell * (zoneActive ? 0.02 : 0.08);
        const spill = cell * (zoneActive ? 0.36 : 0.22);
        g.roundRect(px + inset - spill, py + inset - spill, cell - inset * 2 + spill * 2, cell - inset * 2 + spill * 2, Math.max(2, cell * 0.14))
          .fill({ color, alpha: (zoneActive ? 0.16 : 0.08) + pulse * (zoneActive ? 0.08 : 0.04) });
        g.roundRect(px + inset - spill * 0.45, py + inset - spill * 0.45, cell - inset * 2 + spill * 0.9, cell - inset * 2 + spill * 0.9, Math.max(2, cell * 0.1))
          .stroke({ color: 0xffffff, alpha: 0.16 + pulse * 0.16, width: Math.max(1, cell * 0.035) });
      }
    }
  }

  drawBlock(g, x, y, size, color, alpha, hot) {
    const gap = Math.max(1.2, size * 0.075);
    const radius = Math.max(1.5, size * 0.06);
    const outer = size - gap * 2;
    const innerGap = gap * 1.62;
    const inner = size - innerGap * 2;
    const glow = hot ? 0.72 : 0.38;
    if (hot) {
      g.roundRect(x + gap - size * 0.18, y + gap - size * 0.18, outer + size * 0.36, outer + size * 0.36, radius + 4)
        .fill({ color, alpha: alpha * 0.18 });
      g.roundRect(x + gap - size * 0.28, y + gap - size * 0.28, outer + size * 0.56, outer + size * 0.56, radius + 5)
        .stroke({ color, alpha: alpha * 0.22, width: Math.max(2.4, size * 0.12) });
    }
    g.roundRect(x + gap, y + gap, outer, outer, radius)
      .fill({ color, alpha: alpha * (hot ? 0.32 : 0.26) })
      .stroke({ color, alpha: alpha * (hot ? 0.98 : 0.82), width: Math.max(1.15, size * 0.07) });
    g.roundRect(x + innerGap, y + innerGap, inner, inner, radius)
      .fill({ color: 0x01040a, alpha: alpha * (hot ? 0.5 : 0.62) })
      .stroke({ color: 0xffffff, alpha: alpha * glow, width: Math.max(0.85, size * 0.045) });
    g.roundRect(x + innerGap + inner * 0.08, y + innerGap + inner * 0.08, inner * 0.84, inner * 0.84, Math.max(1.2, radius * 0.7))
      .fill({ color, alpha: alpha * (hot ? 0.16 : 0.1) });
    g.circle(x + size * 0.5, y + size * 0.5, Math.max(1.8, size * 0.12))
      .fill({ color: 0xffffff, alpha: alpha * (hot ? 0.18 : 0.1) });
    g.rect(x + innerGap, y + innerGap, inner, Math.max(2, size * 0.14))
      .fill({ color: 0xffffff, alpha: alpha * (hot ? 0.46 : 0.3) });
    g.rect(x + innerGap, y + innerGap, Math.max(2, size * 0.12), inner)
      .fill({ color: 0xffffff, alpha: alpha * 0.18 });
    if (size >= 13) {
      g.moveTo(x + innerGap * 1.06, y + size - innerGap * 1.08);
      g.lineTo(x + size - innerGap * 1.08, y + innerGap * 1.06);
      g.stroke({ color: 0xffffff, alpha: alpha * 0.18, width: Math.max(0.8, size * 0.035) });
      g.moveTo(x + size - innerGap * 0.94, y + size - innerGap * 1.08);
      g.lineTo(x + size * 0.54, y + size * 0.54);
      g.stroke({ color, alpha: alpha * 0.34, width: Math.max(0.8, size * 0.035) });
      g.circle(x + size * 0.73, y + size * 0.28, Math.max(1.1, size * 0.06))
        .fill({ color: 0xffffff, alpha: alpha * (hot ? 0.42 : 0.28) });
      g.moveTo(x + innerGap * 1.18, y + innerGap * 1.28);
      g.lineTo(x + size - innerGap * 1.2, y + innerGap * 1.28);
      g.stroke({ color: 0xffffff, alpha: alpha * (hot ? 0.18 : 0.11), width: Math.max(0.65, size * 0.026) });
      g.moveTo(x + innerGap * 1.18, y + size - innerGap * 1.28);
      g.lineTo(x + size - innerGap * 1.2, y + size - innerGap * 1.28);
      g.stroke({ color, alpha: alpha * 0.22, width: Math.max(0.65, size * 0.026) });
    }
    this.showBlockSprite(x, y, size, color, alpha, hot);
  }

  drawMiniPanel(g, panel, label, types, stage, enabled = true, labelNode = null) {
    if (!panel || panel.y < 0) {
      if (labelNode) labelNode.visible = false;
      return;
    }
    g.roundRect(panel.x, panel.y, panel.w, panel.h, 8)
      .fill({ color: 0x040b16, alpha: 0.62 })
      .stroke({ color: stage.accent || 0x68e9ff, alpha: enabled ? 0.3 : 0.14, width: 1 });
    if (labelNode) {
      labelNode.text = label;
      labelNode.alpha = enabled ? 0.86 : 0.44;
      labelNode.position.set(panel.x + panel.w / 2, panel.y + 5);
      labelNode.visible = true;
    } else {
      g.moveTo(panel.x + 6, panel.y + 8);
      g.lineTo(panel.x + Math.min(panel.w - 6, 26), panel.y + 8);
      g.stroke({ color: 0xffffff, alpha: 0.34, width: 1 });
    }
    const max = panel.h > 80 ? Math.min(3, types.length) : Math.min(1, types.length);
    const pieceAlpha = enabled ? 0.92 : 0.36;
    for (let i = 0; i < max; i += 1) {
      const type = types[i];
      if (!type) continue;
      const matrix = trimmedMatrix(PIECES[type].matrix);
      const color = stagePieceColor(stage, type, PIECES[type].color);
      const slotH = (panel.h - 22) / Math.max(1, max);
      const scale = Math.min((panel.w - 14) / matrix[0].length, (slotH - 8) / matrix.length, 18);
      const offsetY = panel.y + 20 + i * slotH + (slotH - matrix.length * scale) / 2;
      const offsetX = panel.x + (panel.w - matrix[0].length * scale) / 2;
      for (let y = 0; y < matrix.length; y += 1) {
        for (let x = 0; x < matrix[y].length; x += 1) {
          if (!matrix[y][x]) continue;
          this.drawBlock(g, offsetX + x * scale, offsetY + y * scale, scale, color, pieceAlpha, false);
        }
      }
    }
  }

  drawTinyText(g, text, x, y, color, alpha) {
    const width = text.length * 4.5;
    g.rect(x, y, width, 1.5).fill({ color, alpha });
    g.rect(x, y + 5, width * 0.64, 1.5).fill({ color, alpha: alpha * 0.55 });
  }

  drawLabelPill(g, x, y, w, h, text, color) {
    g.roundRect(x, y, w, h, 8).fill({ color: 0x050e1c, alpha: 0.88 }).stroke({ color, alpha: 0.62, width: 1 });
  }

  pieceLock(cells, stage, intense = false) {
    if (!this.app || !Array.isArray(cells) || cells.length === 0) return;
    const layout = this.layout();
    const color = stageCellColor(stage, cells[0], ((stage === null || stage === void 0 ? void 0 : stage.accent)) || 0xffffff);
    const cx = cells.reduce((sum, cell) => sum + (layout.boardX + cell.col * layout.cell + layout.cell / 2), 0) / cells.length;
    const cy = cells.reduce((sum, cell) => sum + (layout.boardY + cell.row * layout.cell + layout.cell / 2), 0) / cells.length;
    cells.forEach((cell) => {
      const x = layout.boardX + cell.col * layout.cell + layout.cell / 2;
      const y = layout.boardY + cell.row * layout.cell + layout.cell / 2;
      const cellColor = stageCellColor(stage, cell, color);
      this.lockFlashes.push({
        x,
        y,
        color: cellColor,
        size: layout.cell * (intense ? 1.08 : 0.86),
        life: intense ? 24 : 14,
        maxLife: intense ? 24 : 14,
      });
      const sparkleCount = intense ? 4 : 1;
      for (let i = 0; i < sparkleCount; i += 1) {
        const a = Math.random() * Math.PI * 2;
        const speed = intense ? 1.6 + Math.random() * 3.8 : 0.55 + Math.random() * 1.45;
        this.spawnParticle(
          x + (Math.random() - 0.5) * layout.cell * 0.36,
          y + (Math.random() - 0.5) * layout.cell * 0.36,
          Math.random() > 0.35 ? cellColor : 0xffffff,
          intense ? 1.9 + Math.random() * 4.2 : 1.0 + Math.random() * 2.1,
          Math.cos(a) * speed,
          Math.sin(a) * speed,
          intense ? 24 + Math.random() * 20 : 14 + Math.random() * 11,
          intense ? 0.74 : 0.42,
        );
      }
    });
    if (intense) {
      this.screenBursts.push({
        x: cx,
        y: cy,
        radius: layout.boardW * 0.7,
        color: 0xffffff,
        alpha: 0.24,
        width: 2.4,
        life: 24,
        maxLife: 24,
      });
    }
  }

  drawParticles(layout, dt) {
    const g = this.fx;
    const glow = this.glow;
    g.clear();
    ((glow === null || glow === void 0 ? void 0 : glow.clear()));
    const decay = dt / 16.67;
    this.lightFields = this.lightFields.filter((field) => { var __oc138;
      field.life -= decay;
      if (field.life <= 0) return false;
      const alpha = clamp(field.life / field.maxLife, 0, 1);
      const p = 1 - alpha;
      const radius = field.radius * (1 + p * (((__oc138 = field.growth) !== null && __oc138 !== void 0 ? __oc138 : 0.55)));
      const x = field.x + Math.sin(p * Math.PI) * (field.swayX || 0);
      const y = field.y + Math.sin(p * Math.PI) * (field.swayY || 0);
      const color = field.color || 0xffffff;
      ((glow === null || glow === void 0 ? void 0 : glow.circle(x, y, radius).fill({ color, alpha: alpha * field.alpha * 0.18 })));
      ((glow === null || glow === void 0 ? void 0 : glow.circle(x, y, radius * 0.44).fill({ color: 0xffffff, alpha: alpha * field.alpha * 0.08 })));
      return true;
    });
    this.screenBursts = this.screenBursts.filter((burst) => { var __oc139, __oc140;
      burst.life -= decay;
      if (burst.life <= 0) return false;
      const alpha = clamp(burst.life / burst.maxLife, 0, 1);
      const growth = 1 - alpha;
      const cx = (((__oc139 = burst.x) !== null && __oc139 !== void 0 ? __oc139 : (layout.boardX + layout.boardW / 2)));
      const cy = (((__oc140 = burst.y) !== null && __oc140 !== void 0 ? __oc140 : (layout.boardY + layout.boardH / 2)));
      const radius = burst.radius * (0.38 + growth * 1.85);
      ((glow === null || glow === void 0 ? void 0 : glow.circle(cx, cy, radius * 0.92).fill({ color: burst.color, alpha: alpha * burst.alpha * 0.055 })));
      g.circle(cx, cy, radius)
        .stroke({ color: burst.color, alpha: alpha * burst.alpha, width: burst.width * (0.8 + growth * 2.4) });
      g.circle(cx, cy, radius * 0.62)
        .fill({ color: burst.color, alpha: alpha * burst.alpha * 0.08 });
      return true;
    });
    this.clearRays = this.clearRays.filter((ray) => {
      ray.life -= decay;
      if (ray.life <= 0) return false;
      const alpha = clamp(ray.life / ray.maxLife, 0, 1);
      const p = 1 - alpha;
      const sway = Math.sin(p * Math.PI * 2 + ray.phase) * ray.sway;
      const angle = ray.angle + ray.spin * p;
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      const length = ray.length * (0.42 + p * 0.92);
      const width = ray.width * (0.3 + alpha * 1.35);
      const cx = ray.x + dx * ray.speed * p + Math.cos(angle + Math.PI / 2) * sway;
      const cy = ray.y + dy * ray.speed * p + Math.sin(angle + Math.PI / 2) * sway;
      const x1 = cx - dx * length * 0.5;
      const y1 = cy - dy * length * 0.5;
      const x2 = cx + dx * length * 0.5;
      const y2 = cy + dy * length * 0.5;
      ((glow === null || glow === void 0 ? void 0 : glow.moveTo(x1, y1)));
      ((glow === null || glow === void 0 ? void 0 : glow.lineTo(x2, y2)));
      ((glow === null || glow === void 0 ? void 0 : glow.stroke({ color: ray.color, alpha: alpha * ray.alpha * 0.12, width: width * 5.4 })));
      g.moveTo(x1, y1);
      g.lineTo(x2, y2);
      g.stroke({ color: ray.color, alpha: alpha * ray.alpha * 0.58, width });
      g.moveTo(cx - dx * length * 0.16, cy - dy * length * 0.16);
      g.lineTo(cx + dx * length * 0.16, cy + dy * length * 0.16);
      g.stroke({ color: 0xffffff, alpha: alpha * ray.alpha * 0.72, width: Math.max(0.8, width * 0.22) });
      return true;
    });
    this.shockBands = this.shockBands.filter((band) => {
      band.life -= decay;
      if (band.life <= 0) return false;
      const alpha = clamp(band.life / band.maxLife, 0, 1);
      const p = 1 - alpha;
      if (band.orientation === "vertical") {
        const x = band.x + Math.sin(p * Math.PI) * band.sway;
        const w = band.width * (0.4 + p * 2.2);
        ((glow === null || glow === void 0 ? void 0 : glow.roundRect(x - w, -layout.cell, w * 2, layout.h + layout.cell * 2, w).fill({ color: band.color, alpha: alpha * band.alpha * 0.06 })));
        g.roundRect(x - w / 2, -layout.cell, w, layout.h + layout.cell * 2, w / 2)
          .fill({ color: band.color, alpha: alpha * band.alpha * 0.22 });
      } else {
        const y = band.y + Math.sin(p * Math.PI) * band.sway;
        const h = band.height * (0.4 + p * 2.4);
        ((glow === null || glow === void 0 ? void 0 : glow.roundRect(-layout.cell, y - h, layout.w + layout.cell * 2, h * 2, h).fill({ color: band.color, alpha: alpha * band.alpha * 0.075 })));
        g.roundRect(-layout.cell, y - h / 2, layout.w + layout.cell * 2, h, h / 2)
          .fill({ color: band.color, alpha: alpha * band.alpha * 0.26 });
      }
      return true;
    });
    this.lockFlashes = this.lockFlashes.filter((flash) => {
      flash.life -= decay;
      if (flash.life <= 0) return false;
      const alpha = clamp(flash.life / flash.maxLife, 0, 1);
      const p = 1 - alpha;
      const size = flash.size * (1 + p * 0.9);
      const half = size / 2;
      g.roundRect(flash.x - half - 4, flash.y - half - 4, size + 8, size + 8, Math.max(2, size * 0.08))
        .fill({ color: flash.color, alpha: alpha * 0.16 });
      g.roundRect(flash.x - half, flash.y - half, size, size, Math.max(2, size * 0.06))
        .stroke({ color: flash.color, alpha: alpha * 0.7, width: 1.4 + p * 2.2 });
      g.circle(flash.x, flash.y, Math.max(1.8, size * 0.08))
        .fill({ color: 0xffffff, alpha: alpha * 0.46 });
      return true;
    });
    this.resonancePips = this.resonancePips.filter((pip) => {
      pip.life -= decay;
      if (pip.life <= 0) return false;
      const alpha = clamp(pip.life / pip.maxLife, 0, 1);
      const p = 1 - alpha;
      const radius = pip.radius * (0.4 + p * 1.6);
      const x = pip.x + pip.vx * p;
      const y = pip.y + pip.vy * p;
      ((glow === null || glow === void 0 ? void 0 : glow.circle(x, y, radius * 1.9).fill({ color: pip.color, alpha: alpha * pip.alpha * 0.05 })));
      g.circle(x, y, radius)
        .stroke({ color: pip.color, alpha: alpha * pip.alpha, width: 1.1 + p * 2.4 });
      g.circle(x, y, Math.max(1.4, radius * 0.1))
        .fill({ color: 0xffffff, alpha: alpha * pip.alpha * 0.56 });
      return true;
    });
    this.dropTrails = this.dropTrails.filter((trail) => { var __oc141, __oc142, __oc143;
      trail.life -= decay;
      if (trail.life <= 0) return false;
      const alpha = clamp(trail.life / trail.maxLife, 0, 1);
      const x = trail.x + Math.sin((1 - alpha) * Math.PI) * trail.sway;
      const top = Math.min(trail.y1, trail.y2);
      const height = Math.abs(trail.y2 - trail.y1);
      const width = trail.width * (0.45 + alpha * 1.2);
      ((glow === null || glow === void 0 ? void 0 : glow.roundRect(x - width * 1.4, top, width * 2.8, height, width * 1.4).fill({ color: trail.color, alpha: alpha * 0.035 })));
      g.roundRect(x - width / 2, top, width, height, width / 2)
        .fill({ color: trail.color, alpha: alpha * (((__oc141 = trail.alpha) !== null && __oc141 !== void 0 ? __oc141 : 0.12)) });
      g.roundRect(x - width * 0.11, top, width * 0.22, height, width * 0.11)
        .fill({ color: 0xffffff, alpha: alpha * (((__oc142 = trail.coreAlpha) !== null && __oc142 !== void 0 ? __oc142 : 0.34)) });
      g.moveTo(x, top);
      g.lineTo(x, top + height);
      g.stroke({ color: 0xffffff, alpha: alpha * (((__oc143 = trail.lineAlpha) !== null && __oc143 !== void 0 ? __oc143 : 0.42)), width: Math.max(0.8, width * 0.06) });
      return true;
    });
    this.impactRings = this.impactRings.filter((ring) => {
      ring.life -= decay;
      if (ring.life <= 0) return false;
      const alpha = clamp(ring.life / ring.maxLife, 0, 1);
      const growth = 1 - alpha;
      if (ring.kind === "landing") {
        const w = ring.width * (0.42 + growth * 1.05);
        const h = ring.height * (0.38 + growth * 1.65);
        g.roundRect(ring.x - w / 2, ring.y - h / 2, w, h, h / 2)
          .stroke({ color: ring.color, alpha: alpha * 0.58, width: 2 + growth * 5 });
        g.roundRect(layout.boardX - layout.cell * 0.5, ring.y - h * 0.16, layout.boardW + layout.cell, Math.max(3, h * 0.18), Math.max(2, h * 0.09))
          .fill({ color: 0xffffff, alpha: alpha * 0.18 });
      } else {
        const radius = ring.radius * (0.3 + growth * 1.5);
        g.circle(ring.x, ring.y, radius)
          .stroke({ color: ring.color, alpha: alpha * 0.5, width: 1.5 + growth * 4 });
      }
      return true;
    });
    this.rowSweeps = this.rowSweeps.filter((sweep) => {
      sweep.life -= decay;
      if (sweep.life <= 0) return false;
      const alpha = clamp(sweep.life / sweep.maxLife, 0, 1);
      const p = 1 - alpha;
      const headX = sweep.dir > 0
        ? layout.boardX + layout.boardW * p
        : layout.boardX + layout.boardW * (1 - p);
      const tail = layout.boardW * (0.18 + p * 0.35);
      const x = sweep.dir > 0 ? headX - tail : headX;
      g.roundRect(x, sweep.y - sweep.height / 2, tail, sweep.height, sweep.height / 2)
        .fill({ color: sweep.color, alpha: alpha * 0.28 });
      g.roundRect(headX - sweep.height * 0.16, sweep.y - sweep.height * 0.62, sweep.height * 0.32, sweep.height * 1.24, sweep.height * 0.16)
        .fill({ color: 0xffffff, alpha: alpha * 0.72 });
      return true;
    });
    this.clearCores = this.clearCores.filter((core) => {
      core.life -= decay;
      if (core.life <= 0) return false;
      const alpha = clamp(core.life / core.maxLife, 0, 1);
      const p = 1 - alpha;
      const height = core.height * (0.72 + p * 1.38);
      const glowH = height * (1.9 + p * 1.2);
      ((glow === null || glow === void 0 ? void 0 : glow.roundRect(layout.boardX - layout.cell * 0.9, core.y - glowH * 0.8, layout.boardW + layout.cell * 1.8, glowH * 1.6, glowH * 0.8).fill({ color: core.color, alpha: alpha * core.alpha * 0.12 })));
      g.roundRect(layout.boardX - layout.cell * 0.58, core.y - glowH / 2, layout.boardW + layout.cell * 1.16, glowH, glowH / 2)
        .fill({ color: core.color, alpha: alpha * core.alpha * 0.18 });
      g.roundRect(layout.boardX - layout.cell * 0.22, core.y - height / 2, layout.boardW + layout.cell * 0.44, height, height / 2)
        .fill({ color: 0xffffff, alpha: alpha * core.alpha * 0.72 });
      g.roundRect(layout.boardX + layout.cell * 0.16, core.y - height * 0.18, layout.boardW - layout.cell * 0.32, Math.max(2, height * 0.36), Math.max(1, height * 0.18))
        .fill({ color: core.color, alpha: alpha * core.alpha * 0.52 });
      return true;
    });
    this.clearTiles = this.clearTiles.filter((tile) => {
      tile.life -= decay;
      tile.x += tile.vx * decay;
      tile.y += tile.vy * decay;
      tile.vy += 0.018 * decay;
      tile.rotation += tile.spin * decay;
      if (tile.life <= 0) return false;
      const alpha = clamp(tile.life / tile.maxLife, 0, 1);
      const size = tile.size * (0.44 + alpha * 0.76);
      const half = size / 2;
      const ca = Math.cos(tile.rotation);
      const sa = Math.sin(tile.rotation);
      const pts = [
        [-half, -half],
        [half, -half * 0.82],
        [half * 0.86, half],
        [-half * 0.92, half * 0.78],
      ].map(([dx, dy]) => ({
        x: tile.x + dx * ca - dy * sa,
        y: tile.y + dx * sa + dy * ca,
      }));
      ((glow === null || glow === void 0 ? void 0 : glow.circle(tile.x, tile.y, size * 1.2).fill({ color: tile.color, alpha: alpha * 0.05 })));
      g.roundRect(tile.x - half - 4, tile.y - half - 4, size + 8, size + 8, Math.max(2, size * 0.08))
        .fill({ color: tile.color, alpha: alpha * 0.18 });
      g.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i += 1) g.lineTo(pts[i].x, pts[i].y);
      g.lineTo(pts[0].x, pts[0].y);
      g.fill({ color: tile.color, alpha: alpha * 0.84 });
      g.stroke({ color: 0xffffff, alpha: alpha * 0.52, width: 1 });
      g.moveTo(pts[3].x * 0.62 + pts[0].x * 0.38, pts[3].y * 0.62 + pts[0].y * 0.38);
      g.lineTo(pts[1].x * 0.66 + pts[2].x * 0.34, pts[1].y * 0.66 + pts[2].y * 0.34);
      g.stroke({ color: 0xffffff, alpha: alpha * 0.2, width: 1 });
      return true;
    });
    this.beams = this.beams.filter((beam) => { var __oc144, __oc145, __oc146, __oc147, __oc148;
      beam.life -= decay;
      if (beam.life <= 0) return false;
      const alpha = clamp(beam.life / beam.maxLife, 0, 1);
      if (beam.kind === "vertical") {
        if (beam.style === "drop") {
          const top = (((__oc144 = beam.top) !== null && __oc144 !== void 0 ? __oc144 : layout.boardY));
          const bottom = (((__oc145 = beam.bottom) !== null && __oc145 !== void 0 ? __oc145 : (layout.boardY + layout.boardH)));
          const h = Math.max(1, bottom - top);
          const w = beam.width * (0.45 + alpha * 0.7);
          const color = beam.color || 0xffffff;
          const beamAlpha = (((__oc146 = beam.alpha) !== null && __oc146 !== void 0 ? __oc146 : 1));
          ((glow === null || glow === void 0 ? void 0 : glow.roundRect(beam.x - w * 2.2, top, w * 4.4, h, w * 2.2).fill({ color, alpha: alpha * 0.045 * beamAlpha })));
          g.roundRect(beam.x - w * 1.2, top, w * 2.4, h, w)
            .fill({ color, alpha: alpha * 0.08 * beamAlpha });
          g.roundRect(beam.x - w * 0.22, top, w * 0.44, h, w * 0.22)
            .fill({ color: 0xffffff, alpha: alpha * 0.24 * beamAlpha });
          g.moveTo(beam.x - w * 0.58, top);
          g.lineTo(beam.x - w * 0.18, bottom);
          g.moveTo(beam.x + w * 0.42, top);
          g.lineTo(beam.x + w * 0.12, bottom);
          g.stroke({ color: 0xffffff, alpha: alpha * 0.24 * beamAlpha, width: Math.max(0.8, w * 0.08) });
        } else {
          const w = beam.width * (0.7 + alpha * 0.9);
          const color = beam.color || 0xffffff;
          const beamAlpha = (((__oc147 = beam.alpha) !== null && __oc147 !== void 0 ? __oc147 : 1));
          ((glow === null || glow === void 0 ? void 0 : glow.roundRect(beam.x - w * 1.35, layout.boardY - layout.cell, w * 2.7, layout.boardH + layout.cell * 2, w).fill({ color, alpha: alpha * 0.12 * beamAlpha })));
          g.roundRect(beam.x - w / 2, layout.boardY - layout.cell, w, layout.boardH + layout.cell * 2, w / 2)
            .fill({ color, alpha: (0.14 + alpha * 0.58) * beamAlpha });
          g.roundRect(beam.x - w * 0.18, layout.boardY - layout.cell, w * 0.36, layout.boardH + layout.cell * 2, w * 0.18)
            .fill({ color: 0xffffff, alpha: (0.3 + alpha * 0.82) * beamAlpha });
        }
      } else {
        const beamAlpha = (((__oc148 = beam.alpha) !== null && __oc148 !== void 0 ? __oc148 : 1));
        const beamColor = beam.color || 0xffffff;
        ((glow === null || glow === void 0 ? void 0 : glow.roundRect(layout.boardX - layout.cell * 2.2, beam.y - beam.height * 1.05, layout.boardW + layout.cell * 4.4, beam.height * 2.1, beam.height).fill({ color: beamColor, alpha: alpha * 0.12 * beamAlpha })));
        g.roundRect(layout.boardX - layout.cell, beam.y - beam.height / 2, layout.boardW + layout.cell * 2, beam.height, beam.height / 2)
          .fill({ color: beamColor, alpha: (0.14 + alpha * 0.5) * beamAlpha });
        g.roundRect(layout.boardX - layout.cell * 0.55, beam.y - beam.height * 0.16, layout.boardW + layout.cell * 1.1, beam.height * 0.32, beam.height * 0.16)
          .fill({ color: 0xffffff, alpha: (0.18 + alpha * 0.56) * beamAlpha });
      }
      return true;
    });
    this.clearWaves = this.clearWaves.filter((wave) => {
      wave.life -= decay;
      wave.x += wave.speed * decay;
      if (wave.life <= 0) return false;
      const alpha = clamp(wave.life / wave.maxLife, 0, 1);
      const width = wave.width * (1.1 - alpha * 0.25);
      g.roundRect(wave.x - width * 0.5, wave.y - wave.height * 0.5, width, wave.height, wave.height * 0.5)
        .fill({ color: wave.color, alpha: 0.1 + alpha * 0.38 });
      g.roundRect(wave.x - width * 0.44, wave.y - wave.height * 0.18, width * 0.88, wave.height * 0.36, wave.height * 0.18)
        .fill({ color: 0xffffff, alpha: 0.12 + alpha * 0.34 });
      g.moveTo(wave.x - width * 0.5, wave.y);
      g.lineTo(wave.x + width * 0.5, wave.y);
      g.stroke({ color: 0xffffff, alpha: 0.22 + alpha * 0.62, width: 1.8 + wave.power });
      return true;
    });
    this.particles = this.particles.filter((p) => {
      p.life -= decay;
      p.x += p.vx * decay;
      p.y += p.vy * decay;
      p.vy += p.gravity * decay;
      if (p.life <= 0) {
        this.hideParticleNode(p.sprite);
        return false;
      }
      const alpha = clamp(p.life / p.maxLife, 0, 1);
      if (p.sprite) {
        p.rotation += p.spin * decay;
        const textureScale = p.textureKind === "comet" ? 1.55 : p.textureKind === "nova" ? 1.3 : p.textureKind === "lens" ? 1.8 : 1;
        this.showParticleNode(p.sprite, p.x, p.y, p.color, alpha * p.alpha, Math.max(0.04, p.size * (0.5 + alpha) / 18) * textureScale, p.rotation);
      } else {
        g.circle(p.x, p.y, p.size * (0.5 + alpha)).fill({ color: p.color, alpha: alpha * p.alpha });
      }
      return true;
    });
  }

  drawFlash(layout, dt, beatState = null, stage = STAGES[0]) { var __oc149;
    this.flashLayer.clear();
    (((__oc149 = this.glareLayer) === null || __oc149 === void 0 ? void 0 : __oc149.clear()));
    const stageCue = clamp(((beatState === null || beatState === void 0 ? void 0 : beatState.stageCue)) || 0, 0, 1);
    const phraseCue = clamp(((beatState === null || beatState === void 0 ? void 0 : beatState.phrase)) || 0, 0, 1);
    const fillCue = clamp(((beatState === null || beatState === void 0 ? void 0 : beatState.fill)) || 0, 0, 1);
    const tensionCue = clamp(((beatState === null || beatState === void 0 ? void 0 : beatState.tension)) || 0, 0, 1);
    this.drawScreenGlare(layout, stage, beatState, dt);
    this.drawStageTransitionCinematic(layout, stage, dt);
    const musicCue = Math.max(stageCue, phraseCue * 0.56, fillCue * 0.44);
    if (musicCue > 0.02 || tensionCue > 0.05) {
      const color = ((stage === null || stage === void 0 ? void 0 : stage.accent)) || 0x68e9ff;
      const alpha = clamp(stageCue * 0.16 + phraseCue * 0.035 + fillCue * 0.05 + tensionCue * 0.026, 0, 0.2);
      this.flashLayer.rect(0, 0, layout.w, layout.h)
        .fill({ color, alpha });
      const scanCount = this.quality.coarse ? 3 : 5;
      for (let i = 0; i < scanCount; i += 1) {
        const y = layout.h * ((performance.now() * 0.00012 * (1 + i * 0.12) + i / scanCount + musicCue * 0.04) % 1);
        this.flashLayer.rect(0, y, layout.w, Math.max(1.2, layout.cell * (0.03 + musicCue * 0.035)))
          .fill({ color: i % 2 ? 0xffffff : color, alpha: alpha * (0.28 + i * 0.06) });
      }
      if (stageCue > 0.02) {
        const cx = layout.boardX + layout.boardW / 2;
        const cy = layout.boardY + layout.boardH / 2;
        this.flashLayer.circle(cx, cy, layout.boardW * (1.2 + (1 - stageCue) * 2.0))
          .stroke({ color: 0xffffff, alpha: stageCue * 0.28, width: 1.8 + stageCue * 5.2 });
        this.flashLayer.circle(cx, cy, layout.boardW * (0.78 + (1 - stageCue) * 1.1))
          .fill({ color, alpha: stageCue * 0.045 });
      }
    }
    if (this.chromaticPulse > 0) {
      const pulse = this.chromaticPulse;
      const drift = Math.max(1, layout.cell * 0.1) * pulse;
      const alpha = pulse * 0.16;
      this.flashLayer.roundRect(layout.boardX - 10 - drift, layout.boardY - 10, layout.boardW + 20, layout.boardH + 20, 6)
        .stroke({ color: 0x68e9ff, alpha, width: 1.2 + pulse * 2.4 });
      this.flashLayer.roundRect(layout.boardX - 10 + drift, layout.boardY - 10, layout.boardW + 20, layout.boardH + 20, 6)
        .stroke({ color: 0xff5bd4, alpha: alpha * 0.9, width: 1.2 + pulse * 2.4 });
      this.flashLayer.rect(0, layout.boardY + layout.boardH * 0.52 - drift * 0.5, layout.w, Math.max(1, layout.cell * 0.035))
        .fill({ color: 0xffffff, alpha: alpha * 0.5 });
      this.chromaticPulse = Math.max(0, this.chromaticPulse - dt * 0.0034);
    }
    if (this.flash > 0) {
      this.flashLayer.rect(0, 0, layout.w, layout.h).fill({ color: 0xffffff, alpha: this.flash });
      this.flash = Math.max(0, this.flash - dt * 0.0018);
    }
  }

  drawScreenGlare(layout, stage, beatState = null) {
    const g = this.glareLayer;
    if (!g) return;
    const t = performance.now() * 0.001;
    const clearCue = clamp(((beatState === null || beatState === void 0 ? void 0 : beatState.clear)) || 0, 0, 1);
    const dropCue = clamp(((beatState === null || beatState === void 0 ? void 0 : beatState.drop)) || 0, 0, 1);
    const stageCue = clamp(((beatState === null || beatState === void 0 ? void 0 : beatState.stageCue)) || 0, 0, 1);
    const phraseCue = clamp(((beatState === null || beatState === void 0 ? void 0 : beatState.phrase)) || 0, 0, 1);
    const cuePulse = clamp(
      clearCue * 0.78
      + dropCue * 0.38
      + stageCue * 0.9
      + phraseCue * 0.36
      + this.worldSurge * 0.52
      + this.stagePulse * 0.54
      + this.zonePulse * 0.24
      + this.flash * 0.36,
      0,
      1,
    );
    const ambient = clamp(
      0.022
      + this.arrangement * 0.05
      + this.inputHeat * 0.035
      + this.zonePulse * 0.04
      + (((beatState === null || beatState === void 0 ? void 0 : beatState.pulse)) || 0) * 0.035,
      0,
      0.14,
    );
    const pulse = Math.max(cuePulse, ambient);
    if (pulse <= 0.015) return;
    const cx = layout.boardX + layout.boardW / 2;
    const cy = layout.boardY + layout.boardH / 2;
    const color = ((stage === null || stage === void 0 ? void 0 : stage.accent)) || 0x68e9ff;
    const white = pulse > 0.48 ? 0xffffff : color;
    const h = Math.max(layout.cell * 0.8, layout.h * (0.035 + pulse * 0.035));
    const y = cy + Math.sin(t * 1.7) * layout.cell * 0.8;

    g.roundRect(-layout.w * 0.18, y - h * 0.5, layout.w * 1.36, h, h * 0.5)
      .fill({ color, alpha: pulse * 0.1 });
    g.roundRect(-layout.w * 0.12, y - Math.max(1, h * 0.08), layout.w * 1.24, Math.max(2, h * 0.16), Math.max(1, h * 0.08))
      .fill({ color: white, alpha: pulse * 0.28 });
    g.roundRect(cx - layout.boardW * (0.32 + pulse * 0.3), -layout.cell, layout.boardW * (0.64 + pulse * 0.6), layout.h + layout.cell * 2, layout.boardW * 0.28)
      .fill({ color: white, alpha: pulse * 0.035 });

    const rayCount = this.quality.coarse ? 5 : 11;
    for (let i = 0; i < rayCount; i += 1) {
      const a = -0.55 + i / Math.max(1, rayCount - 1) * 1.1 + Math.sin(t * 0.3 + i) * 0.08;
      const len = layout.w * (0.45 + pulse * 0.38 + (i % 3) * 0.05);
      const x1 = cx + Math.cos(a + Math.PI) * len * 0.28;
      const y1 = cy + Math.sin(a + Math.PI) * len * 0.16;
      const x2 = cx + Math.cos(a) * len;
      const y2 = cy + Math.sin(a) * len * 0.58;
      g.moveTo(x1, y1);
      g.lineTo(x2, y2);
      g.stroke({
        color: i % 3 === 0 ? 0xffffff : color,
        alpha: pulse * (0.034 + (i % 2) * 0.018),
        width: Math.max(1.2, layout.cell * (0.04 + pulse * 0.05)),
      });
    }
  }

  drawStageTransitionCinematic(layout, stage, dt) {
    const transition = this.stageTransition;
    if (!transition) return;
    transition.life -= dt / 16.67;
    if (transition.life <= 0) {
      this.stageTransition = null;
      return;
    }
    const g = this.flashLayer;
    const p = 1 - clamp(transition.life / transition.maxLife, 0, 1);
    const easeIn = smoothstep(clamp(p * 1.7, 0, 1));
    const easeOut = 1 - smoothstep(clamp((p - 0.26) / 0.74, 0, 1));
    const alpha = clamp(easeIn * easeOut, 0, 1);
    const color = transition.color || ((stage === null || stage === void 0 ? void 0 : stage.accent)) || 0xffffff;
    const accent = transition.accent || stageFxColor(stage, 2);
    const cx = layout.boardX + layout.boardW / 2;
    const cy = layout.boardY + layout.boardH / 2;
    const gate = smoothstep(clamp((p - 0.08) / 0.82, 0, 1));
    const close = 1 - smoothstep(clamp((p - 0.58) / 0.42, 0, 1));
    const gateAlpha = alpha * clamp(0.42 + gate * close, 0, 1);

    g.rect(0, 0, layout.w, layout.h)
      .fill({ color: 0x000006, alpha: alpha * 0.42 });
    g.rect(0, 0, layout.w, layout.h)
      .fill({ color, alpha: alpha * 0.16 });
    g.rect(0, 0, layout.w, layout.h)
      .fill({ color: accent, alpha: alpha * 0.08 });

    const curtainW = layout.w * (0.18 + p * 1.15);
    g.roundRect(-curtainW * 0.48, -layout.cell, curtainW, layout.h + layout.cell * 2, curtainW * 0.18)
      .fill({ color, alpha: alpha * 0.3 });
    g.roundRect(layout.w - curtainW * 0.52, -layout.cell, curtainW, layout.h + layout.cell * 2, curtainW * 0.18)
      .fill({ color: accent, alpha: alpha * 0.24 });
    g.roundRect(cx - layout.boardW * (0.55 + gate * 0.18), -layout.cell, layout.boardW * (1.1 + gate * 0.36), layout.h + layout.cell * 2, layout.boardW * 0.18)
      .fill({ color: 0xffffff, alpha: gateAlpha * 0.05 });

    const sideGlow = Math.max(layout.cell * 2, layout.boardW * (0.08 + gate * 0.08));
    g.roundRect(layout.boardX - sideGlow * 0.72, layout.boardY - layout.cell, sideGlow, layout.boardH + layout.cell * 2, sideGlow * 0.42)
      .fill({ color, alpha: gateAlpha * 0.22 });
    g.roundRect(layout.boardX + layout.boardW - sideGlow * 0.28, layout.boardY - layout.cell, sideGlow, layout.boardH + layout.cell * 2, sideGlow * 0.42)
      .fill({ color: accent, alpha: gateAlpha * 0.2 });
    g.roundRect(layout.boardX - layout.cell * 0.24, layout.boardY - layout.cell * 1.1, layout.boardW + layout.cell * 0.48, layout.boardH + layout.cell * 2.2, 6)
      .stroke({ color: 0xffffff, alpha: gateAlpha * 0.38, width: 1.8 + gate * 4.8 });
    g.roundRect(layout.boardX - layout.cell * 0.62, layout.boardY - layout.cell * 1.52, layout.boardW + layout.cell * 1.24, layout.boardH + layout.cell * 3.04, 8)
      .stroke({ color, alpha: gateAlpha * 0.28, width: 1.2 + gate * 3.2 });

    const ringCount = this.quality.coarse ? 5 : 10;
    for (let i = 0; i < ringCount; i += 1) {
      const phase = clamp(p * 1.28 - i * 0.045, 0, 1);
      const radius = layout.boardW * (0.42 + phase * (2.72 + i * 0.2));
      g.circle(cx, cy, radius)
        .stroke({
          color: i % 3 === 0 ? 0xffffff : (i % 2 ? color : accent),
          alpha: alpha * (1 - phase * 0.5) * 0.34,
          width: 1.2 + alpha * (5.8 + i * 0.34),
        });
      if (!this.quality.coarse && i % 2 === 0) {
        g.circle(cx, cy, radius * 0.72)
          .stroke({ color, alpha: alpha * (1 - phase * 0.58) * 0.12, width: 8 + i });
      }
    }

    const sweepY = layout.boardY + layout.boardH * (0.18 + p * 0.64);
    g.roundRect(-layout.cell, sweepY - layout.cell * 0.92, layout.w + layout.cell * 2, layout.cell * (1.8 + alpha * 2.1), layout.cell)
      .fill({ color: 0xffffff, alpha: alpha * 0.28 });
    g.roundRect(-layout.cell, sweepY - layout.cell * 0.24, layout.w + layout.cell * 2, Math.max(2, layout.cell * 0.24), layout.cell * 0.1)
      .fill({ color, alpha: alpha * 0.44 });
    g.roundRect(-layout.cell, sweepY + layout.cell * 0.34, layout.w + layout.cell * 2, Math.max(1.5, layout.cell * 0.12), layout.cell * 0.08)
      .fill({ color: accent, alpha: alpha * 0.34 });

    const scanCount = this.quality.coarse ? 4 : 8;
    for (let i = 0; i < scanCount; i += 1) {
      const phase = (p + i / scanCount) % 1;
      const y = layout.h * phase;
      const h = Math.max(1.2, layout.cell * (0.04 + alpha * 0.06));
      g.rect(-layout.cell, y, layout.w + layout.cell * 2, h)
        .fill({ color: i % 2 ? accent : 0xffffff, alpha: alpha * (0.09 + i * 0.008) });
    }

    const rayCount = this.quality.coarse ? 6 : 12;
    for (let i = 0; i < rayCount; i += 1) {
      const spread = (i / Math.max(1, rayCount - 1) - 0.5) * Math.PI * 0.92;
      const a = -Math.PI / 2 + spread + Math.sin(p * Math.PI + i) * 0.08;
      const len = layout.h * (0.36 + gate * 0.32 + (i % 3) * 0.04);
      const x1 = cx + Math.cos(a + Math.PI) * layout.boardW * 0.18;
      const y1 = cy + Math.sin(a + Math.PI) * layout.boardH * 0.12;
      const x2 = cx + Math.cos(a) * len;
      const y2 = cy + Math.sin(a) * len;
      g.moveTo(x1, y1);
      g.lineTo(x2, y2);
      g.stroke({
        color: i % 3 === 0 ? 0xffffff : (i % 2 ? color : accent),
        alpha: gateAlpha * 0.18,
        width: Math.max(1.1, layout.cell * (0.045 + gate * 0.06)),
      });
    }
  }

  lineClear(rows, lines, stage, cells = []) {
    const layout = this.layout();
    const color = stageFxColor(stage, lines);
    this.worldSurge = Math.max(this.worldSurge, 0.62 + lines * 0.2);
    this.beatHit = Math.max(this.beatHit, lines >= 4 ? 1 : 0.62);
    this.phrasePulse = Math.max(this.phrasePulse, lines >= 4 ? 1 : 0.62);
    this.inputHeat = Math.max(this.inputHeat, 0.4 + lines * 0.12);
    this.chromaticPulse = Math.max(this.chromaticPulse, lines >= 4 ? 1 : 0.52);
    this.cameraPulse = Math.max(this.cameraPulse, lines >= 4 ? 1 : 0.48 + lines * 0.12);
    this.cameraRoll += (Math.random() > 0.5 ? 1 : -1) * (lines >= 4 ? 0.016 : 0.006 + lines * 0.0015);
    const clearColor = lines >= 4 ? 0xffffff : stageFxColor(stage, lines + 1);
    const centerY = rows.length
      ? rows.reduce((sum, row) => sum + layout.boardY + row * layout.cell + layout.cell / 2, 0) / rows.length
      : layout.boardY + layout.boardH / 2;
    const centerX = layout.boardX + layout.boardW / 2;
    const rayCount = Math.min(this.quality.coarse ? 18 : 38, 12 + lines * 7);
    for (let i = 0; i < rayCount; i += 1) {
      const side = i % 2 ? 1 : -1;
      const angle = (Math.random() - 0.5) * 0.38 + (side > 0 ? 0 : Math.PI);
      this.clearRays.push({
        x: centerX + (Math.random() - 0.5) * layout.boardW * 0.36,
        y: centerY + (Math.random() - 0.5) * layout.cell * Math.max(1, lines),
        angle,
        length: layout.w * (lines >= 4 ? 0.58 + Math.random() * 0.54 : 0.36 + Math.random() * 0.34),
        width: Math.max(1.4, layout.cell * (0.09 + Math.random() * 0.1 + lines * 0.022)),
        speed: layout.boardW * (0.25 + Math.random() * 0.42),
        color: Math.random() > 0.42 ? clearColor : color,
        alpha: lines >= 4 ? 0.96 : 0.7,
        sway: layout.cell * (0.12 + Math.random() * 0.26),
        spin: (Math.random() - 0.5) * 0.18,
        phase: Math.random() * Math.PI * 2,
        life: 26 + lines * 6 + Math.random() * 16,
        maxLife: 26 + lines * 6 + Math.random() * 16,
      });
    }
    this.lightFields.push({
      x: centerX,
      y: centerY,
      radius: layout.boardW * (lines >= 4 ? 1.45 : 0.96),
      color: clearColor,
      alpha: lines >= 4 ? 0.72 : 0.45,
      growth: lines >= 4 ? 1.1 : 0.72,
      life: 34 + lines * 7,
      maxLife: 34 + lines * 7,
    });
    this.lightFields.push({
      x: centerX,
      y: layout.boardY + layout.boardH * 0.48,
      radius: Math.max(layout.w, layout.h) * (lines >= 4 ? 0.72 : 0.48),
      color,
      alpha: lines >= 4 ? 0.36 : 0.18,
      growth: lines >= 4 ? 0.62 : 0.42,
      life: 44 + lines * 8,
      maxLife: 44 + lines * 8,
    });
    this.screenBursts.push({
      x: centerX,
      y: centerY,
      radius: layout.boardW * (lines >= 4 ? 1.8 : 1.15),
      color: clearColor,
      alpha: lines >= 4 ? 0.5 : 0.28,
      width: lines >= 4 ? 4.2 : 2.6,
      life: 38 + lines * 8,
      maxLife: 38 + lines * 8,
    });
    if (lines >= 3) {
      this.screenBursts.push({
        x: centerX,
        y: centerY,
        radius: layout.boardW * (lines >= 4 ? 2.32 : 1.72),
        color,
        alpha: lines >= 4 ? 0.34 : 0.22,
        width: lines >= 4 ? 6.4 : 4.2,
        life: 46 + lines * 9,
        maxLife: 46 + lines * 9,
      });
      this.shockBands.push({
        orientation: "vertical",
        x: centerX,
        width: Math.max(layout.cell * 0.62, 14 + lines * 4),
        color: clearColor,
        alpha: lines >= 4 ? 0.42 : 0.24,
        sway: layout.cell * 0.16,
        life: 34 + lines * 5,
        maxLife: 34 + lines * 5,
      });
    }
    this.shockBands.push({
      orientation: "horizontal",
      y: centerY,
      height: Math.max(layout.cell * 1.5, 24 + lines * 9),
      color: clearColor,
      alpha: lines >= 4 ? 0.9 : 0.58,
      sway: layout.cell * 0.18,
      life: 28 + lines * 5,
      maxLife: 28 + lines * 5,
    });
    this.shockBands.push({
      orientation: "horizontal",
      y: centerY - layout.cell * 0.42,
      height: Math.max(layout.cell * (2.4 + lines * 0.35), 36 + lines * 11),
      color: 0xffffff,
      alpha: lines >= 4 ? 0.62 : 0.34,
      sway: layout.cell * 0.26,
      life: 20 + lines * 4,
      maxLife: 20 + lines * 4,
    });
    this.clearWaves.push({
      x: centerX,
      y: centerY,
      speed: 0,
      width: layout.w * (lines >= 4 ? 2.75 : 2.1),
      height: Math.max(layout.cell * (2.3 + lines * 0.46), 44 + lines * 12),
      color: clearColor,
      power: lines + 2,
      life: 34 + lines * 7,
      maxLife: 34 + lines * 7,
    });
    this.clearWaves.push({
      x: centerX,
      y: centerY,
      speed: 0,
      width: layout.w * (lines >= 4 ? 2.1 : 1.65),
      height: Math.max(layout.cell * (0.72 + lines * 0.22), 18 + lines * 5),
      color: 0xffffff,
      power: lines + 3,
      life: 18 + lines * 5,
      maxLife: 18 + lines * 5,
    });
    if (lines >= 4) {
      this.lightFields.push({
        x: centerX,
        y: centerY,
        radius: Math.max(layout.w, layout.h) * 0.82,
        color: 0xffffff,
        alpha: 0.3,
        growth: 0.28,
        life: 42,
        maxLife: 42,
      });
      for (let i = 0; i < (this.quality.coarse ? 6 : 16); i += 1) {
        const angle = (i / (this.quality.coarse ? 6 : 16)) * Math.PI * 2 + Math.random() * 0.18;
        this.clearRays.push({
          x: centerX,
          y: centerY,
          angle,
          length: layout.w * (0.38 + Math.random() * 0.32),
          width: Math.max(1.2, layout.cell * (0.07 + Math.random() * 0.06)),
          speed: layout.boardW * (0.22 + Math.random() * 0.28),
          color: Math.random() > 0.32 ? 0xffffff : clearColor,
          alpha: 0.76,
          sway: layout.cell * 0.18,
          spin: (Math.random() - 0.5) * 0.16,
          phase: Math.random() * Math.PI * 2,
          life: 36 + Math.random() * 18,
          maxLife: 54,
        });
      }
    }
    rows.forEach((row) => {
      const y = layout.boardY + row * layout.cell + layout.cell / 2;
      this.clearCores.push({
        y,
        height: Math.max(20, layout.cell * (1.3 + lines * 0.24)),
        color: clearColor,
        alpha: lines >= 4 ? 1 : 0.88,
        life: 30 + lines * 7,
        maxLife: 30 + lines * 7,
      });
      this.rowSweeps.push({
        y,
        dir: 1,
        height: Math.max(18, layout.cell * (1.05 + lines * 0.16)),
        color: clearColor,
        life: 28 + lines * 4,
        maxLife: 28 + lines * 4,
      });
      this.rowSweeps.push({
        y,
        dir: -1,
        height: Math.max(16, layout.cell * (0.9 + lines * 0.12)),
        color,
        life: 34 + lines * 5,
        maxLife: 34 + lines * 5,
      });
      this.clearWaves.push({
        x: layout.boardX + layout.boardW / 2,
        y,
        speed: (Math.random() > 0.5 ? 1 : -1) * (2.2 + lines * 0.8),
        width: layout.w * (lines >= 4 ? 2.0 : 1.45),
        height: Math.max(28, layout.cell * (1.58 + lines * 0.28)),
        color,
        power: lines,
        life: 38 + lines * 8,
        maxLife: 38 + lines * 8,
      });
      this.beams.push({
        kind: "horizontal",
        y,
        height: Math.max(32, layout.cell * (1.8 + lines * 0.32)),
        color,
        alpha: lines >= 4 ? 0.92 : 0.68,
        life: 32 + lines * 6,
        maxLife: 32 + lines * 6,
      });
      this.beams.push({
        kind: "horizontal",
        y,
        height: Math.max(18, layout.cell * (0.82 + lines * 0.18)),
        color: 0xffffff,
        alpha: lines >= 4 ? 0.76 : 0.36,
        life: 32 + lines * 6,
        maxLife: 32 + lines * 6,
      });
      if (lines >= 4 || (!this.quality.coarse && Math.random() > 0.4)) {
        this.clearRays.push({
          x: centerX,
          y,
          angle: (Math.random() > 0.5 ? 0 : Math.PI) + (Math.random() - 0.5) * 0.12,
          length: layout.w * (lines >= 4 ? 0.82 + Math.random() * 0.42 : 0.48 + Math.random() * 0.22),
          width: Math.max(1.2, layout.cell * (0.08 + lines * 0.02)),
          speed: layout.boardW * (0.26 + Math.random() * 0.42),
          color: Math.random() > 0.28 ? clearColor : color,
          alpha: lines >= 4 ? 0.82 : 0.48,
          sway: layout.cell * 0.12,
          spin: (Math.random() - 0.5) * 0.05,
          phase: Math.random() * Math.PI * 2,
          life: 32 + lines * 6,
          maxLife: 32 + lines * 6,
        });
      }
      for (let i = 0; i < Math.min(this.quality.maxParticles * 0.62, 118 + lines * 44); i += 1) {
        const outward = Math.random() > 0.45 ? (Math.random() > 0.5 ? 1 : -1) : 0;
        const texture = lines >= 4
          ? (Math.random() > 0.7 ? "nova" : (Math.random() > 0.54 ? "comet" : "streak"))
          : (Math.random() > 0.62 ? "cross" : (Math.random() > 0.48 ? "streak" : "shard"));
        this.spawnParticle(
          layout.boardX + Math.random() * layout.boardW,
          y + (Math.random() - 0.5) * layout.cell,
          Math.random() > 0.36 ? color : 0xffffff,
          2.8 + Math.random() * (lines >= 4 ? 8.4 : 5.8),
          outward * (3.8 + Math.random() * (6.4 + lines * 1.45)) + (Math.random() - 0.5) * 3.2,
          (Math.random() - 0.5) * (3.2 + lines * 1.3),
          42 + Math.random() * 42 + lines * 6,
          lines >= 4 ? 1 : 0.92,
          texture,
        );
      }
    });
    const sourceCells = cells.length
      ? cells
      : rows.flatMap((row) => Array.from({ length: COLS }, (_, col) => ({ row, col, color })));
    for (const cellInfo of sourceCells) {
      const px = layout.boardX + cellInfo.col * layout.cell + layout.cell / 2;
      const py = layout.boardY + cellInfo.row * layout.cell + layout.cell / 2;
      const side = cellInfo.col < COLS / 2 ? -1 : 1;
      this.clearTiles.push({
        x: px,
        y: py,
        vx: side * (1.8 + Math.random() * (3.2 + lines)) + (Math.random() - 0.5) * 1.4,
        vy: (Math.random() - 0.5) * (2.4 + lines * 0.5),
        color: Math.random() > 0.22 ? stageCellColor(stage, cellInfo, color) : 0xffffff,
        size: layout.cell * (0.88 + Math.random() * 0.16),
        life: 28 + Math.random() * 18 + lines * 6,
        maxLife: 28 + Math.random() * 18 + lines * 6,
        rotation: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.12,
      });
      if (!this.quality.coarse || Math.random() > 0.35) {
        this.spawnParticle(
          px,
          py,
          Math.random() > 0.3 ? clearColor : stageCellColor(stage, cellInfo, color),
          layout.cell * (0.12 + Math.random() * 0.18),
          side * (4.4 + Math.random() * 7.5),
          (Math.random() - 0.5) * (2.4 + lines),
          34 + Math.random() * 24 + lines * 4,
          lines >= 4 ? 1 : 0.78,
          lines >= 4 ? (Math.random() > 0.5 ? "nova" : "comet") : (Math.random() > 0.45 ? "diamond" : "streak"),
        );
      }
    }
    this.impactRings.push({
      kind: "clear",
      x: centerX,
      y: layout.boardY + layout.boardH / 2,
      radius: layout.boardW * (lines >= 4 ? 1.35 : 0.9),
      color: clearColor,
      life: 44 + lines * 5,
      maxLife: 44 + lines * 5,
    });
    this.comboPulse = Math.max(this.comboPulse, 0.75);
    this.flash = Math.max(this.flash, lines >= 4 ? 0.56 : 0.24);
    this.shake = Math.max(this.shake, lines >= 4 ? 18 : 8);
  }

  zoneBurst(lines, stage) {
    const layout = this.layout();
    const color = stageFxColor(stage, lines);
    const count = Math.min(this.quality.maxParticles, 140 + lines * 28);
    const cx = layout.boardX + layout.boardW / 2;
    const cy = layout.boardY + layout.boardH * 0.56;
    this.worldSurge = 1;
    this.chromaticPulse = Math.max(this.chromaticPulse, 0.86);
    this.cameraPulse = Math.max(this.cameraPulse, 0.82);
    this.cameraRoll += 0.012;
    this.lightFields.push({
      x: cx,
      y: cy,
      radius: layout.boardW * (1.2 + Math.min(1.6, lines * 0.06)),
      color,
      alpha: 0.85,
      growth: 1.2,
      life: 68,
      maxLife: 68,
    });
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const speed = 3.2 + Math.random() * (10 + lines * 0.36);
      this.spawnParticle(cx, cy, Math.random() > 0.38 ? color : 0xffffff, 2.6 + Math.random() * 7, Math.cos(a) * speed, Math.sin(a) * speed, 52 + Math.random() * 44, 0.95, Math.random() > 0.5 ? "star" : "diamond");
    }
    for (let i = 0; i < 5; i += 1) {
      this.clearWaves.push({
        x: cx,
        y: cy + (i - 2) * layout.cell * 0.7,
        speed: (i % 2 ? 1 : -1) * (2.4 + i * 0.25),
        width: layout.w * 2.1,
        height: Math.max(36, layout.cell * 2.4),
        color: i % 2 ? color : 0xffffff,
        power: 4,
        life: 50 + i * 5,
        maxLife: 50 + i * 5,
      });
    }
    this.flash = Math.max(this.flash, 0.42);
    this.shake = Math.max(this.shake, 18);
    this.comboPulse = 1;
  }

  stageClearTransition(stage, nextStage, info = {}) {
    if (!this.app) return;
    const layout = this.layout();
    const oldColor = stageFxColor(stage, Math.max(1, info.lines || 1));
    const nextColor = stageFxColor(nextStage, 0);
    const fxColors = [...stageFxColors(stage), ...stageFxColors(nextStage)];
    const rows = Array.isArray(info.rows) ? info.rows : [];
    const cx = layout.boardX + layout.boardW / 2;
    const clearY = rows.length
      ? rows.reduce((sum, row) => sum + layout.boardY + row * layout.cell + layout.cell / 2, 0) / rows.length
      : layout.boardY + layout.boardH * 0.62;
    const gateY = layout.boardY + layout.boardH * 0.48;
    const intensity = clamp(0.58 + (info.lines || 1) * 0.13 + (info.combo || 0) * 0.035, 0.72, 1.18);

    this.stagePulse = 1;
    this.worldSurge = 1;
    this.phrasePulse = 1;
    this.beatHit = 1;
    this.cameraPulse = 1;
    this.chromaticPulse = Math.max(this.chromaticPulse, 0.92);
    this.flash = Math.max(this.flash, 0.32);
    this.shake = Math.max(this.shake, this.quality.coarse ? 9 : 15);
    this.cameraRoll += (Math.random() > 0.5 ? 1 : -1) * 0.022;

    this.lightFields.push({
      x: cx,
      y: clearY,
      radius: layout.boardW * 1.8,
      color: oldColor,
      alpha: 0.88,
      growth: 1.45,
      life: 58,
      maxLife: 58,
    });
    this.lightFields.push({
      x: cx,
      y: gateY,
      radius: Math.max(layout.w, layout.h) * 0.78,
      color: nextColor,
      alpha: 0.52,
      growth: 0.82,
      life: 86,
      maxLife: 86,
    });
    this.lightFields.push({
      x: cx,
      y: layout.boardY + layout.boardH * 0.18,
      radius: layout.boardW * 1.05,
      color: 0xffffff,
      alpha: 0.28,
      growth: 0.6,
      life: 44,
      maxLife: 44,
      swayY: layout.cell * 0.7,
    });

    this.screenBursts.push({
      x: cx,
      y: gateY,
      radius: layout.boardW * 2.35,
      color: nextColor,
      alpha: 0.56,
      width: 6,
      life: 70,
      maxLife: 70,
    });
    this.screenBursts.push({
      x: cx,
      y: clearY,
      radius: layout.boardW * 1.55,
      color: 0xffffff,
      alpha: 0.46,
      width: 4.4,
      life: 48,
      maxLife: 48,
    });

    this.shockBands.push({
      orientation: "horizontal",
      y: clearY,
      height: Math.max(layout.cell * 2.4, 48),
      color: 0xffffff,
      alpha: 0.68,
      sway: layout.cell * 0.22,
      life: 42,
      maxLife: 42,
    });
    this.shockBands.push({
      orientation: "horizontal",
      y: gateY,
      height: Math.max(layout.cell * 3.4, 72),
      color: nextColor,
      alpha: 0.48,
      sway: layout.cell * 0.34,
      life: 70,
      maxLife: 70,
    });
    this.shockBands.push({
      orientation: "vertical",
      x: cx,
      width: Math.max(layout.cell * 2.1, layout.boardW * 0.24),
      color: nextColor,
      alpha: 0.46,
      sway: layout.cell * 0.16,
      life: 64,
      maxLife: 64,
    });

    this.beams.push({
      kind: "horizontal",
      y: clearY,
      height: Math.max(44, layout.cell * 2.35),
      color: oldColor,
      alpha: 0.92,
      life: 38,
      maxLife: 38,
    });
    this.beams.push({
      kind: "horizontal",
      y: gateY,
      height: Math.max(52, layout.cell * 2.9),
      color: nextColor,
      alpha: 0.72,
      life: 58,
      maxLife: 58,
    });
    this.beams.push({
      kind: "vertical",
      x: cx,
      width: Math.max(layout.cell * 1.25, layout.boardW * 0.15),
      color: 0xffffff,
      alpha: 0.5,
      life: 48,
      maxLife: 48,
    });

    const waveCount = this.quality.coarse ? 4 : 7;
    for (let i = 0; i < waveCount; i += 1) {
      const y = layout.boardY + layout.boardH * (0.14 + i / Math.max(1, waveCount - 1) * 0.78);
      this.clearWaves.push({
        x: cx + (i % 2 ? -layout.boardW * 0.34 : layout.boardW * 0.34),
        y,
        speed: (i % 2 ? 1 : -1) * (2.8 + i * 0.22),
        width: layout.w * (1.62 + intensity * 0.34),
        height: Math.max(28, layout.cell * (1.18 + i * 0.08)),
        color: i % 3 === 0 ? 0xffffff : (i % 2 ? nextColor : oldColor),
        power: 4 + Math.min(4, info.lines || 1),
        life: 44 + i * 4,
        maxLife: 44 + i * 4,
      });
    }

    const rayCount = this.quality.coarse ? 16 : 34;
    for (let i = 0; i < rayCount; i += 1) {
      const angle = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.35 + (i % 4 === 0 ? Math.PI : 0);
      this.clearRays.push({
        x: cx + (Math.random() - 0.5) * layout.boardW * 0.62,
        y: gateY + (Math.random() - 0.5) * layout.boardH * 0.42,
        angle,
        length: layout.w * (0.34 + Math.random() * 0.44),
        width: Math.max(1.1, layout.cell * (0.05 + Math.random() * 0.08)),
        speed: layout.boardW * (0.18 + Math.random() * 0.42),
        color: Math.random() > 0.42 ? nextColor : 0xffffff,
        alpha: 0.68,
        sway: layout.cell * (0.14 + Math.random() * 0.18),
        spin: (Math.random() - 0.5) * 0.16,
        phase: Math.random() * Math.PI * 2,
        life: 44 + Math.random() * 24,
        maxLife: 68,
      });
    }

    const particleCount = Math.min(this.quality.maxParticles * 0.9, this.quality.coarse ? 210 : 440);
    for (let i = 0; i < particleCount; i += 1) {
      const fromRow = Math.random() > 0.34;
      const x = fromRow
        ? layout.boardX + Math.random() * layout.boardW
        : cx + (Math.random() - 0.5) * layout.boardW * 0.92;
      const y = fromRow
        ? clearY + (Math.random() - 0.5) * layout.cell * Math.max(1, rows.length || 1)
        : gateY + (Math.random() - 0.5) * layout.boardH * 0.52;
      const angle = Math.atan2(y - gateY, x - cx) + (Math.random() - 0.5) * 0.6;
      const speed = 2.8 + Math.random() * (8.5 + intensity * 2.8);
      const color = Math.random() > 0.24
        ? (fxColors[Math.floor(Math.random() * fxColors.length)] || nextColor)
        : 0xffffff;
      this.spawnParticle(
        x,
        y,
        color,
        2.2 + Math.random() * 7.4,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed - Math.random() * 1.6,
        48 + Math.random() * 50,
        0.86,
        Math.random() > 0.62 ? "comet" : (Math.random() > 0.42 ? "nova" : "streak"),
      );
    }
  }

  stageShift(stage) { var __oc150, __oc151, __oc152;
    if (!this.app) return;
    const layout = this.layout();
    const color = stageFxColor(stage, 0);
    const accent = stageFxColor(stage, 2);
    const fxColors = stageFxColors(stage);
    this.stagePulse = 1;
    this.worldSurge = 1;
    this.phrasePulse = 1;
    this.cameraPulse = 1;
    this.cameraRoll += (Math.random() > 0.5 ? 1 : -1) * 0.018;
    this.flash = Math.max(this.flash, 0.26);
    this.shake = Math.max(this.shake, this.quality.coarse ? 7 : 12);
    this.chromaticPulse = Math.max(this.chromaticPulse, 0.76);
    this.stageTransition = {
      color,
      accent,
      life: this.quality.coarse ? 82 : 112,
      maxLife: this.quality.coarse ? 82 : 112,
    };
    const cx = layout.boardX + layout.boardW / 2;
    const cy = layout.boardY + layout.boardH * 0.28;
    const texture = (((__oc150 = this.stageArtTextures) === null || __oc150 === void 0 ? void 0 : __oc150[stage === null || stage === void 0 ? void 0 : stage.kind]));
    if (texture && this.bgPlate && this.bgPlate.texture !== texture) {
      this.bgPlate.texture = texture;
      this.bgPlateTexture = texture;
      (((__oc152 = (__oc151 = this.bgPlate.anchor) === null || __oc151 === void 0 ? void 0 : __oc151.set) === null || __oc152 === void 0 ? void 0 : __oc152.call(__oc151, 0.5)));
      this.bgPlate.visible = true;
    }
    this.lightFields.push({
      x: cx,
      y: cy,
      radius: layout.boardW * 1.7,
      color,
      alpha: 0.68,
      growth: 1.1,
      life: 70,
      maxLife: 70,
      swayY: layout.cell * 0.5,
    });
    this.lightFields.push({
      x: layout.w / 2,
      y: layout.h / 2,
      radius: Math.max(layout.w, layout.h) * 0.84,
      color: accent,
      alpha: 0.44,
      growth: 0.62,
      life: 92,
      maxLife: 92,
    });
    this.lightFields.push({
      x: cx,
      y: layout.boardY + layout.boardH * 0.54,
      radius: layout.boardW * 1.16,
      color: 0xffffff,
      alpha: 0.24,
      growth: 0.4,
      life: 46,
      maxLife: 46,
    });
    this.screenBursts.push({
      x: cx,
      y: layout.boardY + layout.boardH / 2,
      radius: layout.boardW * 2.45,
      color,
      alpha: 0.52,
      width: 6.2,
      life: 76,
      maxLife: 76,
    });
    this.screenBursts.push({
      x: layout.w / 2,
      y: layout.h / 2,
      radius: Math.max(layout.w, layout.h) * 0.48,
      color: 0xffffff,
      alpha: 0.3,
      width: 4.2,
      life: 64,
      maxLife: 64,
    });
    this.shockBands.push({
      orientation: "vertical",
      x: cx,
      width: Math.max(layout.cell * 1.8, layout.boardW * 0.2),
      color,
      alpha: 0.42,
      sway: layout.cell * 0.2,
      life: 70,
      maxLife: 70,
    });
    this.shockBands.push({
      orientation: "horizontal",
      y: layout.boardY + layout.boardH * 0.5,
      height: Math.max(layout.cell * 2.4, 52),
      color: 0xffffff,
      alpha: 0.32,
      sway: layout.cell * 0.18,
      life: 58,
      maxLife: 58,
    });
    this.beams.push({
      kind: "vertical",
      x: cx,
      width: Math.max(layout.cell * 1.55, layout.boardW * 0.18),
      color: 0xffffff,
      alpha: 0.48,
      life: 52,
      maxLife: 52,
    });
    this.beams.push({
      kind: "horizontal",
      y: layout.boardY + layout.boardH * 0.5,
      height: Math.max(layout.cell * 2.1, 44),
      color,
      alpha: 0.62,
      life: 64,
      maxLife: 64,
    });
    for (let i = 0; i < Math.min(this.quality.maxParticles * 0.86, this.quality.coarse ? 230 : 380); i += 1) {
      const a = Math.random() * Math.PI * 2;
      const speed = 2.2 + Math.random() * 9.2;
      const c = Math.random() > 0.35 ? color : (fxColors[Math.floor(Math.random() * fxColors.length)] || 0xffffff);
      this.spawnParticle(
        cx + (Math.random() - 0.5) * layout.boardW * 0.34,
        cy + (Math.random() - 0.5) * layout.boardH * 0.22,
        c,
        2.2 + Math.random() * 7.2,
        Math.cos(a) * speed,
        Math.sin(a) * speed,
        54 + Math.random() * 48,
        0.88,
        Math.random() > 0.58 ? "comet" : (Math.random() > 0.42 ? "star" : "flare"),
      );
    }
    for (let i = 0; i < (this.quality.coarse ? 8 : 20); i += 1) {
      const angle = -Math.PI * 0.35 + Math.random() * Math.PI * 0.7 + (i % 2 ? 0 : Math.PI);
      this.clearRays.push({
        x: cx,
        y: cy + (Math.random() - 0.5) * layout.boardH * 0.22,
        angle,
        length: layout.w * (0.3 + Math.random() * 0.38),
        width: Math.max(1.2, layout.cell * (0.07 + Math.random() * 0.08)),
        speed: layout.boardW * (0.22 + Math.random() * 0.34),
        color: Math.random() > 0.4 ? color : 0xffffff,
        alpha: 0.64,
        sway: layout.cell * 0.2,
        spin: (Math.random() - 0.5) * 0.12,
        phase: Math.random() * Math.PI * 2,
        life: 44 + Math.random() * 26,
        maxLife: 70,
      });
    }
    const waveCount = this.quality.coarse ? 5 : 11;
    for (let i = 0; i < waveCount; i += 1) {
      const y = layout.boardY + layout.boardH * (0.12 + i / Math.max(1, waveCount - 1) * 0.76);
      this.clearWaves.push({
        x: layout.w * (i % 2 ? 0.18 : 0.82),
        y,
        speed: (i % 2 ? 1 : -1) * (1.8 + i * 0.16),
        width: layout.w * 1.7,
        height: Math.max(24, layout.cell * (1.18 + i * 0.06)),
        color: i % 3 === 0 ? 0xffffff : (i % 2 ? color : accent),
        power: 4,
        life: 48 + i * 4,
        maxLife: 48 + i * 4,
      });
    }
  }

  zoneIgnite(stage) {
    if (!this.app) return;
    const layout = this.layout();
    const color = stageFxColor(stage, 0);
    const cx = layout.boardX + layout.boardW / 2;
    const cy = layout.boardY + layout.boardH / 2;
    this.zonePulse = 1;
    this.worldSurge = 1;
    this.flash = Math.max(this.flash, 0.42);
    this.chromaticPulse = Math.max(this.chromaticPulse, 1);
    this.shake = Math.max(this.shake, 12);
    this.lightFields.push({
      x: cx,
      y: cy,
      radius: layout.boardW * 1.65,
      color,
      alpha: 0.86,
      growth: 0.92,
      life: 66,
      maxLife: 66,
    });
    this.screenBursts.push({
      x: cx,
      y: cy,
      radius: layout.boardW * 1.9,
      color: 0xffffff,
      alpha: 0.5,
      width: 4,
      life: 54,
      maxLife: 54,
    });
    this.shockBands.push({
      orientation: "vertical",
      x: cx,
      width: Math.max(layout.cell * 2.8, layout.boardW * 0.32),
      color: 0xffffff,
      alpha: 0.84,
      sway: layout.cell * 0.1,
      life: 58,
      maxLife: 58,
    });
    this.beams.push({
      kind: "vertical",
      x: cx,
      width: Math.max(layout.cell * 2.2, layout.boardW * 0.24),
      life: 46,
      maxLife: 46,
    });
    for (let i = 0; i < Math.min(this.quality.maxParticles * 0.7, 220); i += 1) {
      const x = layout.boardX + Math.random() * layout.boardW;
      const y = layout.boardY + layout.boardH + Math.random() * 20;
      this.spawnParticle(x, y, Math.random() > 0.5 ? color : 0xffffff, 2.2 + Math.random() * 5.4, (Math.random() - 0.5) * 5, -3 - Math.random() * 8, 54 + Math.random() * 46, 0.9, Math.random() > 0.5 ? "streak" : "star");
    }
  }

  actionPulse(kind, snapshot, amount = 1) { var __oc153;
    if (!this.app || !((snapshot === null || snapshot === void 0 ? void 0 : snapshot.active))) return;
    const layout = this.layout();
    const piece = snapshot.active;
    const color = stagePieceColor(snapshot.stage, piece.type, piece.color || (((__oc153 = snapshot.stage) === null || __oc153 === void 0 ? void 0 : __oc153.accent)) || 0xffffff);
    const cx = layout.boardX + (piece.x + piece.matrix[0].length / 2) * layout.cell;
    const cy = layout.boardY + (piece.y + piece.matrix.length / 2) * layout.cell;
    const count = kind === "drop" ? 46 + Math.min(42, amount * 1.7) : kind === "rotate" ? 28 : 12;
    this.inputHeat = Math.max(this.inputHeat, kind === "drop" ? 0.7 : kind === "rotate" ? 0.46 : 0.32);
    if (kind === "drop") {
      const dropPower = clamp((amount || 1) / 24, 0, 1);
      this.worldSurge = Math.max(this.worldSurge, 0.48 + dropPower * 0.4);
      this.chromaticPulse = Math.max(this.chromaticPulse, 0.48 + dropPower * 0.3);
      this.cameraPulse = Math.max(this.cameraPulse, 0.42 + Math.min(0.46, amount * 0.016));
      this.cameraRoll += (Math.random() > 0.5 ? 1 : -1) * (0.006 + dropPower * 0.007);
      this.flash = Math.max(this.flash, 0.045 + dropPower * 0.045);
    }
    const pipCount = kind === "move" ? 2 : kind === "rotate" ? 5 : 4;
    for (let i = 0; i < pipCount; i += 1) {
      const a = kind === "move"
        ? (piece.x < COLS / 2 ? Math.PI : 0) + (Math.random() - 0.5) * 0.7
        : Math.random() * Math.PI * 2;
      this.resonancePips.push({
        x: cx + Math.cos(a) * layout.cell * 0.42,
        y: cy + Math.sin(a) * layout.cell * 0.42,
        vx: Math.cos(a) * layout.cell * (kind === "drop" ? 1.7 : 0.9),
        vy: Math.sin(a) * layout.cell * (kind === "drop" ? 1.1 : 0.7),
        radius: layout.cell * (kind === "drop" ? 0.38 : 0.26),
        color: Math.random() > 0.28 ? color : 0xffffff,
        alpha: kind === "drop" ? 0.62 : 0.5,
        life: kind === "drop" ? 22 : 16,
        maxLife: kind === "drop" ? 22 : 16,
      });
    }
    for (let i = 0; i < Math.min(count, this.quality.coarse ? 44 : 88); i += 1) {
      const a = kind === "drop"
        ? -Math.PI + Math.random() * Math.PI
        : Math.random() * Math.PI * 2;
      const speed = kind === "drop" ? 2.2 + Math.random() * 6.6 : 0.9 + Math.random() * 3.2;
      this.spawnParticle(
        cx + (Math.random() - 0.5) * layout.cell * (kind === "drop" ? 1.0 : 1.4),
        cy + (Math.random() - 0.5) * layout.cell * (kind === "drop" ? 0.8 : 1.4),
        Math.random() > 0.35 ? color : 0xffffff,
        kind === "drop" ? 1.8 + Math.random() * 4.2 : 1.6 + Math.random() * 3.2,
        Math.cos(a) * speed,
        Math.sin(a) * speed + (kind === "drop" ? 2.1 : 0),
        kind === "drop" ? 26 + Math.random() * 26 : 20 + Math.random() * 20,
        kind === "drop" ? 0.54 : (kind === "move" ? 0.48 : 0.74),
        kind === "drop"
          ? (Math.random() > 0.72 ? "star" : (Math.random() > 0.42 ? "comet" : "streak"))
          : (kind === "rotate" ? "star" : "pin"),
      );
    }
    if (kind === "drop") {
      const dropDistance = Math.max(1, amount || 1);
      this.beatHit = Math.max(this.beatHit, 0.28);
      const landedCells = [];
      for (let y = 0; y < piece.matrix.length; y += 1) {
        for (let x = 0; x < piece.matrix[y].length; x += 1) {
          if (!piece.matrix[y][x]) continue;
          const px = layout.boardX + (piece.x + x) * layout.cell + layout.cell / 2;
          const py = layout.boardY + (piece.y + y) * layout.cell + layout.cell / 2;
          landedCells.push({ x: px, y: py });
          this.dropTrails.push({
            x: px,
            y1: Math.max(layout.boardY - layout.cell, py - dropDistance * layout.cell),
            y2: py + layout.cell * 0.42,
            width: Math.max(3.5, layout.cell * 0.2),
            color,
            sway: (Math.random() - 0.5) * layout.cell * 0.16,
            alpha: 0.15,
            coreAlpha: 0.44,
            lineAlpha: 0.56,
            life: 14 + Math.min(12, dropDistance * 0.72),
            maxLife: 14 + Math.min(12, dropDistance * 0.72),
          });
          if (!this.quality.coarse) {
            [-1, 1].forEach((direction) => {
              this.dropTrails.push({
                x: px + direction * layout.cell * 0.16,
                y1: Math.max(layout.boardY - layout.cell, py - dropDistance * layout.cell * 0.88),
                y2: py + layout.cell * 0.3,
                width: Math.max(2.2, layout.cell * 0.1),
                color: direction < 0 ? 0x68e9ff : 0xff5bd4,
                sway: direction * layout.cell * 0.12,
                alpha: 0.12,
                coreAlpha: 0.28,
                lineAlpha: 0.38,
                life: 12 + Math.min(10, dropDistance * 0.58),
                maxLife: 12 + Math.min(10, dropDistance * 0.58),
              });
            });
          }
          this.impactRings.push({
            kind: "landing",
            x: px,
            y: py + layout.cell * 0.34,
            width: layout.cell * (1.5 + Math.min(1.8, dropDistance * 0.08)),
            height: layout.cell * 0.72,
            color: Math.random() > 0.26 ? color : 0xffffff,
            life: 24 + Math.min(14, dropDistance),
            maxLife: 24 + Math.min(14, dropDistance),
          });
        }
      }
      const impactY = landedCells.length
        ? landedCells.reduce((sum, block) => sum + block.y, 0) / landedCells.length
        : cy;
      const dropPower = clamp(dropDistance / 24, 0, 1);
      this.lightFields.push({
        x: cx,
        y: impactY,
        radius: Math.max(layout.boardW * 0.48, layout.cell * (2.2 + dropDistance * 0.08)),
        color,
        alpha: 0.32,
        growth: 0.62,
        life: 22 + Math.min(10, dropDistance * 0.36),
        maxLife: 22 + Math.min(10, dropDistance * 0.36),
      });
      this.lightFields.push({
        x: cx,
        y: impactY,
        radius: Math.max(layout.boardW * (0.82 + dropPower * 0.38), layout.cell * (4.2 + dropDistance * 0.12)),
        color: 0xffffff,
        alpha: 0.18 + dropPower * 0.18,
        growth: 0.46,
        life: 24 + Math.min(12, dropDistance * 0.45),
        maxLife: 24 + Math.min(12, dropDistance * 0.45),
      });
      this.screenBursts.push({
        x: cx,
        y: impactY,
        radius: Math.max(layout.boardW * 0.9, layout.cell * (4 + dropDistance * 0.18)),
        color: 0xffffff,
        alpha: 0.26,
        width: 3.2,
        life: 32 + Math.min(18, dropDistance * 1.1),
        maxLife: 32 + Math.min(18, dropDistance * 1.1),
      });
      this.screenBursts.push({
        x: cx,
        y: impactY,
        radius: Math.max(layout.boardW * 0.66, layout.cell * (3.2 + dropDistance * 0.14)),
        color,
        alpha: 0.34 + dropPower * 0.12,
        width: 2.2,
        life: 20 + Math.min(12, dropDistance * 0.68),
        maxLife: 20 + Math.min(12, dropDistance * 0.68),
      });
      this.shockBands.push({
        orientation: "vertical",
        x: cx,
        width: Math.max(layout.cell * 0.28, 5 + dropDistance * 0.08),
        color: 0xffffff,
        alpha: 0.12,
        sway: layout.cell * 0.08,
        life: 14 + Math.min(10, dropDistance * 0.55),
        maxLife: 14 + Math.min(10, dropDistance * 0.55),
      });
      this.shockBands.push({
        orientation: "horizontal",
        y: impactY + layout.cell * 0.62,
        height: Math.max(layout.cell * 0.9, 18 + dropDistance * 0.35),
        color,
        alpha: 0.55,
        sway: layout.cell * 0.12,
        life: 22 + Math.min(14, dropDistance),
        maxLife: 22 + Math.min(14, dropDistance),
      });
      this.shockBands.push({
        orientation: "vertical",
        x: cx,
        width: Math.max(layout.cell * (0.86 + dropPower * 0.34), 14 + dropDistance * 0.16),
        color: 0xffffff,
        alpha: 0.28 + dropPower * 0.2,
        sway: layout.cell * 0.12,
        life: 20 + Math.min(12, dropDistance * 0.58),
        maxLife: 20 + Math.min(12, dropDistance * 0.58),
      });
      this.impactRings.push({
        kind: "landing",
        x: cx,
        y: impactY + layout.cell * 0.62,
        width: Math.max(layout.boardW * 0.68, layout.cell * (3 + dropDistance * 0.28)),
        height: Math.max(layout.cell * 1.25, layout.cell * (1.1 + dropDistance * 0.05)),
        color: 0xffffff,
        life: 32 + Math.min(18, dropDistance * 1.2),
        maxLife: 32 + Math.min(18, dropDistance * 1.2),
      });
      this.beams.push({
        kind: "vertical",
        style: "drop",
        x: cx,
        top: layout.boardY - layout.cell,
        bottom: impactY + layout.cell * 1.2,
        width: Math.max(layout.cell * (1.0 + dropPower * 0.45), 14 + dropDistance * 0.16),
        color: 0xffffff,
        alpha: 0.25 + dropPower * 0.18,
        life: 24 + Math.min(10, dropDistance * 0.5),
        maxLife: 24 + Math.min(10, dropDistance * 0.5),
      });
      this.beams.push({
        kind: "vertical",
        style: "drop",
        x: cx,
        top: Math.max(layout.boardY - layout.cell * 0.4, impactY - dropDistance * layout.cell - layout.cell * 0.7),
        bottom: impactY + layout.cell * 0.8,
        width: Math.max(layout.cell * 0.56, 8 + dropDistance * 0.12),
        color,
        alpha: 0.58 + dropPower * 0.18,
        life: 22 + Math.min(10, dropDistance * 0.45),
        maxLife: 22 + Math.min(10, dropDistance * 0.45),
      });
      for (let i = 0; i < (this.quality.coarse ? 7 : 15); i += 1) {
        const angle = -Math.PI + Math.random() * Math.PI;
        this.clearRays.push({
          x: cx + (Math.random() - 0.5) * layout.cell * 1.4,
          y: impactY + layout.cell * 0.3,
          angle,
          length: layout.boardW * (0.16 + Math.random() * 0.32),
          width: Math.max(1, layout.cell * (0.05 + Math.random() * 0.04)),
          speed: layout.cell * (4 + Math.random() * 7),
          color: Math.random() > 0.28 ? color : 0xffffff,
          alpha: 0.52,
          sway: layout.cell * 0.12,
          spin: (Math.random() - 0.5) * 0.16,
          phase: Math.random() * Math.PI * 2,
          life: 18 + Math.random() * 12,
          maxLife: 30,
        });
      }
      this.clearWaves.push({
        x: cx,
        y: impactY + layout.cell * 0.55,
        speed: 0,
        width: Math.max(layout.boardW * 0.9, layout.cell * (3 + amount * 0.22)),
        height: Math.max(30, layout.cell * 1.8),
        color,
        power: 2,
        life: 28,
        maxLife: 28,
      });
      this.lightFields.push({
        x: cx,
        y: layout.boardY + layout.boardH * 0.5,
        radius: layout.boardW * (0.62 + Math.min(0.36, dropDistance * 0.018)),
        color: 0xffffff,
        alpha: 0.12,
        growth: 0.34,
        life: 18,
        maxLife: 18,
      });
      this.shake = Math.max(this.shake, 6.5 + dropPower * 2.5);
    }
    if (kind === "rotate") this.comboPulse = Math.max(this.comboPulse, 0.22);
  }

  spawnParticle(x, y, color, size, vx, vy, life, alpha, textureKind = "") { var __oc154;
    while (this.particles.length >= this.quality.maxParticles) {
      const old = this.particles.shift();
      this.hideParticleNode(((old === null || old === void 0 ? void 0 : old.sprite)));
    }
    const sprite = this.acquireSparkSprite();
    const rotation = Math.random() * Math.PI * 2;
    if (sprite) {
      this.setParticleTexture(sprite, (((__oc154 = this.particleTextures) === null || __oc154 === void 0 ? void 0 : __oc154[textureKind])) || sprite.texture);
      this.showParticleNode(sprite, x, y, color, alpha, Math.max(0.04, size / 18), rotation);
    }
    this.particles.push({
      x,
      y,
      color,
      size,
      vx,
      vy,
      life,
      maxLife: life,
      gravity: 0.025,
      alpha,
      spin: (Math.random() - 0.5) * 0.08,
      rotation,
      textureKind,
      sprite,
    });
  }

  acquireSparkSprite() {
    if (!this.sparkSprites.length) return null;
    for (let i = 0; i < this.sparkSprites.length; i += 1) {
      const index = (this.sparkCursor + i) % this.sparkSprites.length;
      const sprite = this.sparkSprites[index];
      if (!sprite.active) {
        this.sparkCursor = (index + 1) % this.sparkSprites.length;
        return sprite;
      }
    }
    const old = this.particles.shift();
    this.hideParticleNode(((old === null || old === void 0 ? void 0 : old.sprite)));
    const sprite = this.sparkSprites[this.sparkCursor % this.sparkSprites.length];
    this.sparkCursor = (this.sparkCursor + 1) % this.sparkSprites.length;
    return sprite;
  }
}

class InputController {
  constructor(root, buttons, dispatch) { var __oc155, __oc156, __oc157, __oc158;
    this.root = root;
    this.buttons = buttons;
    this.dispatch = dispatch;
    this.repeatTimer = 0;
    this.repeatAction = "";
    this.heldRepeats = [];
    this.pointerStart = null;
    this.listeners = [];
    this.controlDrag = null;
    this.controlDragHandle = (((__oc155 = this.buttons) === null || __oc155 === void 0 ? void 0 : __oc155.querySelector("[data-control-drag]"))) || null;
    this.controlDragLabel = (((__oc156 = this.controlDragHandle) === null || __oc156 === void 0 ? void 0 : __oc156.querySelector("span"))) || null;
    this.controlResetButton = (((__oc157 = this.buttons) === null || __oc157 === void 0 ? void 0 : __oc157.querySelector("[data-control-reset]"))) || null;
    this.keyButtons = Array.from((((__oc158 = this.buttons) === null || __oc158 === void 0 ? void 0 : __oc158.querySelectorAll("button[data-action]"))) || []);
    this.keyDrag = null;
    this.layoutEditMode = false;
    this.layoutChangedInEdit = false;
    this.hasSavedKeyLayout = false;
    this.preFreeContainerStyle = null;
    this.bind();
    this.restoreControlPosition();
    this.updateControlEditLabel();
  }

  bind() {
    this.on(window, "keydown", (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey || this.isEditableTarget(event.target)) return;
      const action = this.keyToAction(event);
      if (!action) return;
      event.preventDefault();
      if (this.isRepeatAction(action) && event.repeat) return;
      this.dispatch(action);
      if (this.isRepeatAction(action)) {
        if (!this.heldRepeats.includes(action)) this.heldRepeats.push(action);
        this.startRepeat(action);
      }
    }, { passive: false });

    this.on(window, "keyup", (event) => {
      if (this.isEditableTarget(event.target)) return;
      const action = this.keyToAction(event);
      if (!action) return;
      if (this.isRepeatAction(action)) {
        this.heldRepeats = this.heldRepeats.filter((item) => item !== action);
        if (action === this.repeatAction) {
          const fallback = this.heldRepeats[this.heldRepeats.length - 1];
          if (fallback) this.startRepeat(fallback);
          else this.stopRepeat();
        }
      }
    }, { passive: true });

    // A key released in the browser chrome never delivers keyup, so the hold
    // repeat would keep walking or soft-dropping after the window is focused again.
    this.on(window, "blur", () => this.stopRepeat());
    this.on(document, "visibilitychange", () => {
      if (document.hidden) this.stopRepeat();
    });

    this.keyButtons.forEach((button) => {
      const action = button.dataset.action;
      this.on(button, "pointerdown", (event) => { var __oc159;
        if (this.layoutEditMode) {
          this.startKeyDrag(event, button);
          return;
        }
        event.preventDefault();
        try {
          (((__oc159 = button.setPointerCapture) === null || __oc159 === void 0 ? void 0 : __oc159.call(button, event.pointerId)));
        } catch (_err) {
          // Some synthetic or interrupted pointer streams cannot be captured.
        }
        this.dispatch(action);
        if (this.isRepeatAction(action)) {
          this.startRepeat(action);
        }
      });
      const stop = (event) => { var __oc160;
        if ((((__oc160 = this.keyDrag) === null || __oc160 === void 0 ? void 0 : __oc160.button)) === button) {
          this.endKeyDrag(event);
          return;
        }
        this.stopRepeat();
      };
      this.on(button, "pointermove", (event) => this.moveKeyDrag(event));
      this.on(button, "pointerup", stop);
      this.on(button, "pointercancel", stop);
      this.on(button, "pointerleave", stop);
    });

    if (this.controlDragHandle) {
      this.on(this.controlDragHandle, "pointerdown", (event) => this.startControlDrag(event));
      this.on(this.controlDragHandle, "pointermove", (event) => this.moveControlDrag(event));
      this.on(this.controlDragHandle, "pointerup", (event) => this.endControlDrag(event));
      this.on(this.controlDragHandle, "pointercancel", (event) => this.endControlDrag(event));
      this.on(this.controlDragHandle, "keydown", (event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        event.stopPropagation();
        if (!event.repeat) this.toggleLayoutEditMode();
      }, { passive: false });
    }

    if (this.controlResetButton) {
      this.on(this.controlResetButton, "pointerdown", (event) => {
        event.preventDefault();
        event.stopPropagation();
        this.resetCurrentControlLayout();
      }, { passive: false });
    }

    this.on(window, "pointermove", (event) => {
      if (this.controlDrag) this.moveControlDrag(event);
      if (this.keyDrag) this.moveKeyDrag(event);
    }, { passive: false });
    this.on(window, "pointerup", (event) => {
      if (this.controlDrag) this.endControlDrag(event);
      if (this.keyDrag) this.endKeyDrag(event);
    }, { passive: false });
    this.on(window, "pointercancel", (event) => {
      if (this.controlDrag) this.endControlDrag(event);
      if (this.keyDrag) this.endKeyDrag(event);
    }, { passive: false });

    const keepControlsOnScreen = () => {
      invalidateSafeAreaInsets();
      this.reclampControlPosition();
    };
    this.on(window, "resize", keepControlsOnScreen, { passive: true });
    this.on(window, "orientationchange", keepControlsOnScreen, { passive: true });

    this.on(this.root, "pointerdown", (event) => {
      if (event.target.closest("button, input, a, .screen-layer, .touch-controls")) return;
      this.pointerStart = { x: event.clientX, y: event.clientY, t: performance.now() };
    }, { passive: true });

    this.on(this.root, "pointerup", (event) => {
      if (!this.pointerStart || event.target.closest("button, input, a, .screen-layer, .touch-controls")) return;
      const dx = event.clientX - this.pointerStart.x;
      const dy = event.clientY - this.pointerStart.y;
      const adx = Math.abs(dx);
      const ady = Math.abs(dy);
      if (ady > 52 && dy > 0 && ady > adx * 1.2) {
        this.dispatch("drop");
      } else if (ady > 52 && dy < 0 && ady > adx * 1.2) {
        this.dispatch("hold");
      } else if (adx > 34 && adx > ady * 1.1) {
        const steps = clamp(Math.round(adx / 52), 1, 4);
        for (let i = 0; i < steps; i += 1) this.dispatch(dx > 0 ? "right" : "left");
      } else if (performance.now() - this.pointerStart.t < 280) {
        this.dispatch("rotate");
      }
      this.pointerStart = null;
    }, { passive: true });
  }

  on(target, type, handler, options) {
    if (!((target === null || target === void 0 ? void 0 : target.addEventListener))) return;
    target.addEventListener(type, handler, options);
    this.listeners.push(() => target.removeEventListener(type, handler, options));
  }

  isEditableTarget(target) {
    if (!target || typeof target !== "object") return false;
    const tag = String(target.tagName || "").toUpperCase();
    return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || !!target.isContentEditable;
  }

  isRepeatAction(action) {
    return action === "left" || action === "right" || action === "down";
  }

  keyToAction(event) {
    const key = String(event.key || "").toLowerCase();
    if (key === "arrowleft" || key === "a") return "left";
    if (key === "arrowright" || key === "d") return "right";
    if (key === "arrowdown" || key === "s") return "down";
    if (key === "arrowup" || key === "w" || key === "x") return "rotate";
    if (key === "z") return "rotate-ccw";
    if (key === "c" || key === "shift") return "hold";
    if (key === "e" || key === "q") return "zone";
    if (key === "m") return "mute";
    if (key === " " || key === "spacebar") return "drop";
    if (key === "enter" || key === "escape" || key === "p") return "pause";
    return "";
  }

  getLayoutViewport() { var __oc161, __oc162, __oc163, __oc164;
    const width = Math.round(
      (((__oc161 = window.visualViewport) === null || __oc161 === void 0 ? void 0 : __oc161.width))
      || window.innerWidth
      || (((__oc162 = document.documentElement) === null || __oc162 === void 0 ? void 0 : __oc162.clientWidth))
      || 1,
    );
    const height = Math.round(
      (((__oc163 = window.visualViewport) === null || __oc163 === void 0 ? void 0 : __oc163.height))
      || window.innerHeight
      || (((__oc164 = document.documentElement) === null || __oc164 === void 0 ? void 0 : __oc164.clientHeight))
      || 1,
    );
    return {
      w: Math.max(1, width),
      h: Math.max(1, height),
      orientation: width >= height ? "landscape" : "portrait",
    };
  }

  readJsonStorage(key) {
    const saved = readStorage(key, "");
    if (!saved) return null;
    try {
      return JSON.parse(saved);
    } catch (_err) {
      return null;
    }
  }

  normalizeViewport(viewport) {
    const w = Number(((viewport === null || viewport === void 0 ? void 0 : viewport.w)));
    const h = Number(((viewport === null || viewport === void 0 ? void 0 : viewport.h)));
    if (!Number.isFinite(w) || !Number.isFinite(h) || w <= 0 || h <= 0) return null;
    return { w, h };
  }

  viewportRatio(value, size) {
    if (!Number.isFinite(value) || !Number.isFinite(size) || size <= 0) return 0;
    return clamp(value / size, 0, 1);
  }

  scaleFromSavedViewport(value, savedSize, currentSize) {
    if (!Number.isFinite(value)) return value;
    if (!Number.isFinite(savedSize) || !Number.isFinite(currentSize) || savedSize <= 0 || currentSize <= 0) {
      return value;
    }
    return value * (currentSize / savedSize);
  }

  readControlPositionStore() {
    const stored = this.readJsonStorage(TOUCH_CONTROL_POSITION_KEY);
    if (((stored === null || stored === void 0 ? void 0 : stored.layouts)) && typeof stored.layouts === "object") {
      return { layouts: stored.layouts };
    }
    return { layouts: {} };
  }

  readLegacyControlPosition() {
    const point = this.readJsonStorage(TOUCH_CONTROL_POSITION_LEGACY_KEY);
    if (!Number.isFinite(((point === null || point === void 0 ? void 0 : point.x))) || !Number.isFinite(((point === null || point === void 0 ? void 0 : point.y)))) return null;
    return {
      x: Number(point.x),
      y: Number(point.y),
      viewport: this.normalizeViewport(point.viewport),
    };
  }

  readKeyLayoutStore() {
    const stored = this.readJsonStorage(TOUCH_CONTROL_KEY_LAYOUT_KEY);
    if (((stored === null || stored === void 0 ? void 0 : stored.layouts)) && typeof stored.layouts === "object") {
      return { layouts: stored.layouts };
    }
    return { layouts: {} };
  }

  readLegacyKeyLayout() {
    const layout = this.readJsonStorage(TOUCH_CONTROL_KEY_LAYOUT_LEGACY_KEY);
    if (!((layout === null || layout === void 0 ? void 0 : layout.items)) || typeof layout.items !== "object") return null;
    return {
      items: layout.items,
      viewport: this.normalizeViewport(layout.viewport),
    };
  }

  writeOrientationStore(key, store) {
    const layouts = ((store === null || store === void 0 ? void 0 : store.layouts)) || {};
    if (Object.keys(layouts).length === 0) {
      removeStorage(key);
      return;
    }
    writeStorage(key, JSON.stringify({
      version: 3,
      layouts,
    }));
  }

  restoreControlPosition(allowLegacy = true) { var __oc165;
    if (this.restoreKeyLayout(allowLegacy)) return;
    const viewport = this.getLayoutViewport();
    const store = this.readControlPositionStore();
    const stored = (((__oc165 = store.layouts) === null || __oc165 === void 0 ? void 0 : __oc165[viewport.orientation]));
    const legacy = allowLegacy && !stored ? this.readLegacyControlPosition() : null;
    const saved = stored || legacy;
    if (!saved || !Number.isFinite(saved.x) || !Number.isFinite(saved.y)) return;
    const savedViewport = this.normalizeViewport(saved.viewport);
    const x = Number.isFinite(saved.xRatio)
      ? saved.xRatio * viewport.w
      : this.scaleFromSavedViewport(Number(saved.x), ((savedViewport === null || savedViewport === void 0 ? void 0 : savedViewport.w)), viewport.w);
    const y = Number.isFinite(saved.yRatio)
      ? saved.yRatio * viewport.h
      : this.scaleFromSavedViewport(Number(saved.y), ((savedViewport === null || savedViewport === void 0 ? void 0 : savedViewport.h)), viewport.h);
    this.applyControlPosition(x, y, false);
    if (legacy) this.saveControlPosition();
  }

  resetCurrentControlLayout() {
    if (!this.buttons) return;
    const { orientation } = this.getLayoutViewport();
    const positionStore = this.readControlPositionStore();
    const keyLayoutStore = this.readKeyLayoutStore();
    delete positionStore.layouts[orientation];
    delete keyLayoutStore.layouts[orientation];
    this.writeOrientationStore(TOUCH_CONTROL_POSITION_KEY, positionStore);
    this.writeOrientationStore(TOUCH_CONTROL_KEY_LAYOUT_KEY, keyLayoutStore);
    removeStorage(TOUCH_CONTROL_POSITION_LEGACY_KEY);
    removeStorage(TOUCH_CONTROL_KEY_LAYOUT_LEGACY_KEY);
    this.stopRepeat();
    this.controlDrag = null;
    this.keyDrag = null;
    this.layoutEditMode = false;
    this.layoutChangedInEdit = false;
    this.hasSavedKeyLayout = Object.keys(keyLayoutStore.layouts).length > 0;
    this.clearFreeLayout();
    this.buttons.classList.remove("is-custom-position", "is-layout-editing", "is-dragging");
    this.buttons.style.left = "";
    this.buttons.style.top = "";
    this.buttons.style.right = "";
    this.buttons.style.bottom = "";
    this.buttons.style.transform = "";
    this.updateControlEditLabel();
  }

  startControlDrag(event) { var __oc166, __oc167;
    if (!this.buttons) return;
    event.preventDefault();
    event.stopPropagation();
    const rect = this.buttons.getBoundingClientRect();
    const freeLayout = this.buttons.classList.contains("is-free-layout");
    this.controlDrag = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      offsetX: event.clientX - rect.left,
      offsetY: event.clientY - rect.top,
      moved: false,
      freeLayout,
    };
    this.buttons.classList.add("is-dragging");
    try {
      (((__oc167 = (__oc166 = this.controlDragHandle) === null || __oc166 === void 0 ? void 0 : __oc166.setPointerCapture) === null || __oc167 === void 0 ? void 0 : __oc167.call(__oc166, event.pointerId)));
    } catch (_err) {
      // Drag still works without capture when the browser rejects it.
    }
  }

  moveControlDrag(event) {
    if (!this.controlDrag || event.pointerId !== this.controlDrag.pointerId) return;
    event.preventDefault();
    event.stopPropagation();
    const distance = Math.hypot(event.clientX - this.controlDrag.startX, event.clientY - this.controlDrag.startY);
    if (distance > 6) this.controlDrag.moved = true;
    if (this.controlDrag.freeLayout) return;
    this.applyControlPosition(
      event.clientX - this.controlDrag.offsetX,
      event.clientY - this.controlDrag.offsetY,
      false,
    );
  }

  endControlDrag(event) { var __oc168, __oc169, __oc170;
    if (!this.controlDrag || event.pointerId !== this.controlDrag.pointerId) return;
    event.preventDefault();
    event.stopPropagation();
    const distance = Math.hypot(event.clientX - this.controlDrag.startX, event.clientY - this.controlDrag.startY);
    if (distance > 6) this.controlDrag.moved = true;
    if (this.controlDrag.moved && !this.controlDrag.freeLayout) {
      this.applyControlPosition(
        event.clientX - this.controlDrag.offsetX,
        event.clientY - this.controlDrag.offsetY,
        false,
      );
    }
    const wasTap = !this.controlDrag.moved;
    const freeLayout = this.controlDrag.freeLayout;
    (((__oc168 = this.buttons) === null || __oc168 === void 0 ? void 0 : __oc168.classList.remove("is-dragging")));
    try {
      (((__oc170 = (__oc169 = this.controlDragHandle) === null || __oc169 === void 0 ? void 0 : __oc169.releasePointerCapture) === null || __oc170 === void 0 ? void 0 : __oc170.call(__oc169, event.pointerId)));
    } catch (_err) {
      // Pointer capture may already be gone after cancellation.
    }
    this.controlDrag = null;
    if (wasTap) {
      this.toggleLayoutEditMode();
    } else if (!freeLayout) {
      this.saveControlPosition();
    }
  }

  clampControlPosition(x, y) { var __oc171, __oc172, __oc173, __oc174;
    const rect = (((__oc172 = (__oc171 = this.buttons) === null || __oc171 === void 0 ? void 0 : __oc171.getBoundingClientRect) === null || __oc172 === void 0 ? void 0 : __oc172.call(__oc171)));
    if (!rect || rect.width <= 0 || rect.height <= 0) return { x, y };
    const padding = 8;
    const safeArea = safeAreaInsets();
    const vw = (((__oc173 = window.visualViewport) === null || __oc173 === void 0 ? void 0 : __oc173.width)) || window.innerWidth || rect.width;
    const vh = (((__oc174 = window.visualViewport) === null || __oc174 === void 0 ? void 0 : __oc174.height)) || window.innerHeight || rect.height;
    const minX = padding + safeArea.left;
    const maxX = Math.max(minX, vw - rect.width - padding - safeArea.right);
    const minY = padding + safeArea.top;
    const maxY = Math.max(minY, vh - rect.height - padding - safeArea.bottom);
    return {
      x: clamp(x, minX, maxX),
      y: clamp(y, minY, maxY),
    };
  }

  applyControlPosition(x, y, persist = true) {
    if (!this.buttons) return;
    const point = this.clampControlPosition(x, y);
    this.buttons.classList.add("is-custom-position");
    this.buttons.style.left = `${Math.round(point.x)}px`;
    this.buttons.style.top = `${Math.round(point.y)}px`;
    this.buttons.style.right = "auto";
    this.buttons.style.bottom = "auto";
    this.buttons.style.transform = "none";
    if (persist) this.saveControlPosition();
  }

  saveControlPosition() { var __oc175;
    if (!(((__oc175 = this.buttons) === null || __oc175 === void 0 ? void 0 : __oc175.classList.contains("is-custom-position")))) return;
    const rect = this.buttons.getBoundingClientRect();
    const viewport = this.getLayoutViewport();
    const store = this.readControlPositionStore();
    store.layouts[viewport.orientation] = {
      x: Math.round(rect.left),
      y: Math.round(rect.top),
      xRatio: this.viewportRatio(rect.left, viewport.w),
      yRatio: this.viewportRatio(rect.top, viewport.h),
      viewport: { w: viewport.w, h: viewport.h },
    };
    writeStorage(TOUCH_CONTROL_POSITION_KEY, JSON.stringify({
      version: 3,
      layouts: store.layouts,
    }));
  }

  reclampControlPosition() { var __oc176, __oc177, __oc178;
    if ((((__oc176 = this.buttons) === null || __oc176 === void 0 ? void 0 : __oc176.classList.contains("is-free-layout")))) {
      if (!this.restoreKeyLayout(false)) {
        const wasEditing = this.layoutEditMode;
        this.clearFreeLayout();
        if (wasEditing) {
          this.ensureFreeLayout();
          (((__oc177 = this.buttons) === null || __oc177 === void 0 ? void 0 : __oc177.classList.add("is-layout-editing")));
        }
      }
      return;
    }
    if (!(((__oc178 = this.buttons) === null || __oc178 === void 0 ? void 0 : __oc178.classList.contains("is-custom-position")))) return;
    const rect = this.buttons.getBoundingClientRect();
    this.applyControlPosition(rect.left, rect.top, false);
  }

  toggleLayoutEditMode() {
    if (!this.buttons) return;
    this.stopRepeat();
    if (this.layoutEditMode) {
      this.layoutEditMode = false;
      this.buttons.classList.remove("is-layout-editing");
      this.updateControlEditLabel();
      if (this.layoutChangedInEdit || this.hasSavedKeyLayout) {
        this.saveKeyLayout();
      } else {
        this.clearFreeLayout();
      }
      this.layoutChangedInEdit = false;
      return;
    }
    this.ensureFreeLayout();
    this.layoutEditMode = true;
    this.layoutChangedInEdit = false;
    this.buttons.classList.add("is-layout-editing");
    this.updateControlEditLabel();
  }

  updateControlEditLabel() {
    if (!this.controlDragHandle) return;
    const label = this.layoutEditMode ? TOUCH_EDIT_DONE_LABEL : TOUCH_EDIT_LABEL;
    if (this.controlDragLabel) this.controlDragLabel.textContent = label;
    this.controlDragHandle.setAttribute("aria-label", label);
    this.controlDragHandle.setAttribute("title", label);
    this.controlDragHandle.setAttribute("aria-pressed", this.layoutEditMode ? "true" : "false");
  }

  ensureFreeLayout(savedItems = null, savedViewport = null) { var __oc179, __oc180;
    if (!this.buttons || this.buttons.classList.contains("is-free-layout")) return;
    this.preFreeContainerStyle = {
      classIsCustom: this.buttons.classList.contains("is-custom-position"),
      left: this.buttons.style.left,
      top: this.buttons.style.top,
      right: this.buttons.style.right,
      bottom: this.buttons.style.bottom,
      transform: this.buttons.style.transform,
    };
    const buttonRects = new Map(this.keyButtons.map((button) => [button.dataset.action, button.getBoundingClientRect()]));
    const handleRect = (((__oc180 = (__oc179 = this.controlDragHandle) === null || __oc179 === void 0 ? void 0 : __oc179.getBoundingClientRect) === null || __oc180 === void 0 ? void 0 : __oc180.call(__oc179)));
    this.buttons.classList.add("is-free-layout");
    this.buttons.classList.remove("is-custom-position");
    this.buttons.style.left = "0px";
    this.buttons.style.top = "0px";
    this.buttons.style.right = "auto";
    this.buttons.style.bottom = "auto";
    this.buttons.style.transform = "none";
    if (this.controlDragHandle && handleRect) {
      this.applyFreeElementBox(this.controlDragHandle, handleRect.left, handleRect.top, handleRect.width, handleRect.height);
    }
    this.keyButtons.forEach((button) => {
      const action = button.dataset.action;
      const fallback = buttonRects.get(action);
      const saved = ((savedItems === null || savedItems === void 0 ? void 0 : savedItems[action]));
      const box = this.resolveKeyBox(saved, fallback, savedViewport);
      this.applyKeyPosition(button, box.x, box.y, box.w, box.h, false);
    });
  }

  clearFreeLayout() {
    if (!this.buttons) return;
    this.buttons.classList.remove("is-free-layout", "is-layout-editing");
    this.keyButtons.forEach((button) => {
      button.classList.remove("is-key-dragging");
      ["left", "top", "width", "height"].forEach((prop) => {
        button.style[prop] = "";
      });
    });
    if (this.controlDragHandle) {
      ["left", "top", "width", "height"].forEach((prop) => {
        this.controlDragHandle.style[prop] = "";
      });
    }
    const previous = this.preFreeContainerStyle;
    if (((previous === null || previous === void 0 ? void 0 : previous.classIsCustom))) this.buttons.classList.add("is-custom-position");
    else this.buttons.classList.remove("is-custom-position");
    this.buttons.style.left = ((previous === null || previous === void 0 ? void 0 : previous.left)) || "";
    this.buttons.style.top = ((previous === null || previous === void 0 ? void 0 : previous.top)) || "";
    this.buttons.style.right = ((previous === null || previous === void 0 ? void 0 : previous.right)) || "";
    this.buttons.style.bottom = ((previous === null || previous === void 0 ? void 0 : previous.bottom)) || "";
    this.buttons.style.transform = ((previous === null || previous === void 0 ? void 0 : previous.transform)) || "";
  }

  resolveKeyBox(saved, fallback, savedViewport = null) {
    const viewport = this.getLayoutViewport();
    const sourceViewport = this.normalizeViewport(savedViewport || ((saved === null || saved === void 0 ? void 0 : saved.viewport)));
    const savedX = Number(((saved === null || saved === void 0 ? void 0 : saved.x)));
    const savedY = Number(((saved === null || saved === void 0 ? void 0 : saved.y)));
    const savedW = Number(((saved === null || saved === void 0 ? void 0 : saved.w)));
    const savedH = Number(((saved === null || saved === void 0 ? void 0 : saved.h)));
    const x = Number.isFinite(Number(((saved === null || saved === void 0 ? void 0 : saved.xRatio))))
      ? Number(saved.xRatio) * viewport.w
      : Number.isFinite(savedX)
        ? this.scaleFromSavedViewport(savedX, ((sourceViewport === null || sourceViewport === void 0 ? void 0 : sourceViewport.w)), viewport.w)
        : ((fallback === null || fallback === void 0 ? void 0 : fallback.left));
    const y = Number.isFinite(Number(((saved === null || saved === void 0 ? void 0 : saved.yRatio))))
      ? Number(saved.yRatio) * viewport.h
      : Number.isFinite(savedY)
        ? this.scaleFromSavedViewport(savedY, ((sourceViewport === null || sourceViewport === void 0 ? void 0 : sourceViewport.h)), viewport.h)
        : ((fallback === null || fallback === void 0 ? void 0 : fallback.top));
    return {
      x: Number.isFinite(x) ? x : 0,
      y: Number.isFinite(y) ? y : 0,
      w: savedW > 0 ? savedW : ((fallback === null || fallback === void 0 ? void 0 : fallback.width)) || 54,
      h: savedH > 0 ? savedH : ((fallback === null || fallback === void 0 ? void 0 : fallback.height)) || 52,
    };
  }

  restoreKeyLayout(allowLegacy = true) { var __oc181, __oc182, __oc183;
    const viewport = this.getLayoutViewport();
    const store = this.readKeyLayoutStore();
    const stored = (((__oc181 = store.layouts) === null || __oc181 === void 0 ? void 0 : __oc181[viewport.orientation]));
    const legacy = allowLegacy && !stored ? this.readLegacyKeyLayout() : null;
    const layout = stored || legacy;
    if (!((layout === null || layout === void 0 ? void 0 : layout.items)) || typeof layout.items !== "object") return false;
    const wasEditing = this.layoutEditMode;
    if ((((__oc182 = this.buttons) === null || __oc182 === void 0 ? void 0 : __oc182.classList.contains("is-free-layout")))) this.clearFreeLayout();
    this.ensureFreeLayout(layout.items, this.normalizeViewport(layout.viewport));
    if (wasEditing) (((__oc183 = this.buttons) === null || __oc183 === void 0 ? void 0 : __oc183.classList.add("is-layout-editing")));
    this.hasSavedKeyLayout = true;
    this.reclampKeyPositions(false);
    if (legacy) this.saveKeyLayout();
    return true;
  }

  clampKeyPosition(x, y, width, height) { var __oc184, __oc185;
    const padding = 8;
    const safeArea = safeAreaInsets();
    const vw = (((__oc184 = window.visualViewport) === null || __oc184 === void 0 ? void 0 : __oc184.width)) || window.innerWidth || width;
    const vh = (((__oc185 = window.visualViewport) === null || __oc185 === void 0 ? void 0 : __oc185.height)) || window.innerHeight || height;
    const minX = padding + safeArea.left;
    const minY = padding + safeArea.top;
    const maxX = Math.max(minX, vw - width - padding - safeArea.right);
    const maxY = Math.max(minY, vh - height - padding - safeArea.bottom);
    return {
      x: clamp(x, minX, maxX),
      y: clamp(y, minY, maxY),
    };
  }

  applyFreeElementBox(element, x, y, width, height) {
    if (!element) return;
    const point = this.clampKeyPosition(x, y, width, height);
    element.style.left = `${Math.round(point.x)}px`;
    element.style.top = `${Math.round(point.y)}px`;
    element.style.width = `${Math.round(width)}px`;
    element.style.height = `${Math.round(height)}px`;
  }

  applyKeyPosition(button, x, y, width, height, persist = true) {
    if (!button) return;
    this.applyFreeElementBox(button, x, y, width, height);
    if (persist) this.saveKeyLayout();
  }

  saveKeyLayout() { var __oc186;
    if (!(((__oc186 = this.buttons) === null || __oc186 === void 0 ? void 0 : __oc186.classList.contains("is-free-layout")))) return;
    const viewport = this.getLayoutViewport();
    const store = this.readKeyLayoutStore();
    const items = {};
    this.keyButtons.forEach((button) => {
      const action = button.dataset.action;
      const rect = button.getBoundingClientRect();
      items[action] = {
        x: Math.round(rect.left),
        y: Math.round(rect.top),
        w: Math.round(rect.width),
        h: Math.round(rect.height),
        xRatio: this.viewportRatio(rect.left, viewport.w),
        yRatio: this.viewportRatio(rect.top, viewport.h),
      };
    });
    this.hasSavedKeyLayout = true;
    store.layouts[viewport.orientation] = {
      viewport: { w: viewport.w, h: viewport.h },
      items,
    };
    writeStorage(TOUCH_CONTROL_KEY_LAYOUT_KEY, JSON.stringify({
      version: 3,
      layouts: store.layouts,
    }));
  }

  reclampKeyPositions(persist = true) { var __oc187;
    if (!(((__oc187 = this.buttons) === null || __oc187 === void 0 ? void 0 : __oc187.classList.contains("is-free-layout")))) return;
    this.keyButtons.forEach((button) => {
      const rect = button.getBoundingClientRect();
      this.applyKeyPosition(button, rect.left, rect.top, rect.width, rect.height, false);
    });
    if (this.controlDragHandle) {
      const rect = this.controlDragHandle.getBoundingClientRect();
      this.applyFreeElementBox(this.controlDragHandle, rect.left, rect.top, rect.width, rect.height);
    }
    if (persist) this.saveKeyLayout();
  }

  startKeyDrag(event, button) { var __oc188;
    if (!button || !this.layoutEditMode) return;
    event.preventDefault();
    event.stopPropagation();
    this.stopRepeat();
    this.ensureFreeLayout();
    const rect = button.getBoundingClientRect();
    this.keyDrag = {
      button,
      pointerId: event.pointerId,
      offsetX: event.clientX - rect.left,
      offsetY: event.clientY - rect.top,
      width: rect.width,
      height: rect.height,
    };
    button.classList.add("is-key-dragging");
    try {
      (((__oc188 = button.setPointerCapture) === null || __oc188 === void 0 ? void 0 : __oc188.call(button, event.pointerId)));
    } catch (_err) {
      // Individual key dragging still works without pointer capture.
    }
  }

  moveKeyDrag(event) {
    if (!this.keyDrag || event.pointerId !== this.keyDrag.pointerId) return;
    event.preventDefault();
    event.stopPropagation();
    this.layoutChangedInEdit = true;
    this.applyKeyPosition(
      this.keyDrag.button,
      event.clientX - this.keyDrag.offsetX,
      event.clientY - this.keyDrag.offsetY,
      this.keyDrag.width,
      this.keyDrag.height,
      false,
    );
  }

  endKeyDrag(event) { var __oc189;
    if (!this.keyDrag || event.pointerId !== this.keyDrag.pointerId) return;
    event.preventDefault();
    event.stopPropagation();
    const button = this.keyDrag.button;
    button.classList.remove("is-key-dragging");
    try {
      (((__oc189 = button.releasePointerCapture) === null || __oc189 === void 0 ? void 0 : __oc189.call(button, event.pointerId)));
    } catch (_err) {
      // Pointer capture may already be gone after cancellation.
    }
    this.keyDrag = null;
    this.layoutChangedInEdit = true;
    this.saveKeyLayout();
  }

  startRepeat(action) {
    this.stopRepeat();
    this.repeatAction = action;
    this.repeatTimer = window.setTimeout(() => {
      this.repeatTimer = window.setInterval(() => this.dispatch(this.repeatAction), action === "down" ? 32 : 46);
    }, 112);
  }

  stopRepeat() {
    if (this.repeatTimer) {
      window.clearTimeout(this.repeatTimer);
      window.clearInterval(this.repeatTimer);
      this.repeatTimer = 0;
    }
    this.repeatAction = "";
    this.heldRepeats = [];
  }

  dispose() {
    this.stopRepeat();
    this.controlDrag = null;
    this.listeners.splice(0).reverse().forEach((dispose) => {
      try {
        dispose();
      } catch (_err) {
        // Listener cleanup is best effort.
      }
    });
  }
}

class LumenShiftApp {
  constructor() {
    this.root = document.getElementById("game-root");
    this.pixiRoot = document.getElementById("pixi-root");
    this.view = new PixiView(this.pixiRoot);
    this.audio = new AudioDirector();
    this.rank = new RankClient();
    this.modeKey = "journey";
    this.rankOnly = false;
    this.lastAudioMixAt = 0;
    this.hardDropLockPending = false;
    this.runSubmitted = false;
    this.lastHudLayoutKey = "";
    this.hudCache = {};
    this.elements = {
      menu: document.getElementById("menu-screen"),
      pause: document.getElementById("pause-screen"),
      result: document.getElementById("result-screen"),
      play: document.getElementById("play-button"),
      rank: document.getElementById("rank-button"),
      home: document.getElementById("home-button"),
      soundButton: document.getElementById("sound-button"),
      pauseButton: document.getElementById("pause-button"),
      resume: document.getElementById("resume-button"),
      restart: document.getElementById("restart-button"),
      again: document.getElementById("again-button"),
      menuButton: document.getElementById("menu-button"),
      submit: document.getElementById("submit-score"),
      nickname: document.getElementById("nickname-input"),
      submitStatus: document.getElementById("submit-status"),
      ranking: document.getElementById("ranking-list"),
      score: document.getElementById("score-value"),
      lines: document.getElementById("lines-value"),
      level: document.getElementById("level-value"),
      combo: document.getElementById("combo-value"),
      speedLv: document.getElementById("speed-lv-value"),
      areaLines: document.getElementById("area-lines-value"),
      areaLinesGoal: document.getElementById("area-lines-goal"),
      zoneButton: document.getElementById("zone-button"),
      zoneValue: document.getElementById("zone-value"),
      zoneGaugeFill: document.getElementById("zone-gauge-fill"),
      holdButton: document.getElementById("hold-button"),
      time: document.getElementById("time-value"),
      areaScore: document.getElementById("area-score-value"),
      maxRing: document.getElementById("max-ring"),
      stage: document.getElementById("stage-name"),
      lumenFill: document.getElementById("lumen-fill"),
      eventLabel: document.getElementById("event-label"),
      zoneVeil: document.getElementById("zone-veiler"),
      finalScore: document.getElementById("final-score"),
      resultTitle: document.getElementById("result-title"),
      resultMode: document.getElementById("result-mode"),
      resultStats: document.getElementById("result-stats"),
      controls: document.getElementById("touch-controls"),
    };
    this.elements.nickname.value = readStorage("nickname", "");
    this.core = new FallingBlockCore(this.makeCallbacks());
    this.core.status = "menu";
    this.setMenuShell(true);
    this.input = new InputController(this.root, this.elements.controls, (action) => this.handleAction(action));
  }

  async init() {
    this.bindDom();
    this.applyModeSelection();
    this.updateMuteButton();
    await this.view.init((dt) => this.frame(dt));
    this.view.render(this.core.snapshot(), 16);
    this.view.present();
    this.updateHud(this.core.snapshot());
  }

  bindDom() {
    document.querySelectorAll(".mode-card").forEach((button) => {
      button.addEventListener("click", () => {
        this.modeKey = button.dataset.mode || "journey";
        writeStorage("mode", this.modeKey);
        this.applyModeSelection();
      });
    });
    this.elements.play.addEventListener("pointerdown", () => this.audio.beginUserGestureAudio(0), { passive: true });
    this.elements.play.addEventListener("click", () => this.startGame("journey"));
    this.elements.rank.addEventListener("click", () => {
      this.playUiSound("ranking");
      this.openRankingOnly();
    });
    this.elements.home.addEventListener("click", () => {
      this.audio.ui("back");
      this.openMenu();
    });
    if (this.elements.soundButton) {
      this.elements.soundButton.addEventListener("click", () => this.toggleMute());
    }
    this.elements.pauseButton.addEventListener("click", () => this.togglePause());
    this.elements.resume.addEventListener("click", () => this.togglePause(false));
    this.elements.restart.addEventListener("click", () => this.startGame(this.modeKey));
    this.elements.again.addEventListener("click", () => this.startGame(this.modeKey));
    this.elements.menuButton.addEventListener("click", () => {
      this.audio.ui("back");
      this.openMenu();
    });
    if (this.elements.holdButton) {
      this.elements.holdButton.addEventListener("click", () => this.handleAction("hold"));
    }
    if (this.elements.zoneButton) {
      this.elements.zoneButton.addEventListener("click", () => this.handleAction("zone"));
    }
    this.elements.submit.addEventListener("click", () => this.submitScore());
    this.elements.nickname.addEventListener("change", () => writeStorage("nickname", this.elements.nickname.value.trim()));
    this.elements.nickname.addEventListener("keydown", (event) => {
      if (event.key === "Enter" && !this.elements.submit.disabled) {
        event.preventDefault();
        this.submitScore();
      }
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        if (this.core.status === "playing") this.togglePause(true);
        this.audio.suspend();
      } else if (this.core.status === "playing") {
        this.audio.resume(true);
      }
    });
    window.addEventListener("pagehide", () => this.audio.suspend());
  }

  makeCallbacks() {
    return {
      onMove: () => { var __oc190, __oc191;
        this.audio.move();
        this.view.actionPulse("move", (((__oc191 = (__oc190 = this.core) === null || __oc190 === void 0 ? void 0 : __oc190.snapshot) === null || __oc191 === void 0 ? void 0 : __oc191.call(__oc190))));
        this.haptic(4);
      },
      onRotate: () => { var __oc192, __oc193;
        this.audio.rotate();
        this.view.actionPulse("rotate", (((__oc193 = (__oc192 = this.core) === null || __oc192 === void 0 ? void 0 : __oc192.snapshot) === null || __oc193 === void 0 ? void 0 : __oc193.call(__oc192))));
        this.haptic(7);
      },
      onSoftDrop: () => { var __oc194, __oc195;
        this.audio.softDrop();
        this.view.actionPulse("move", (((__oc195 = (__oc194 = this.core) === null || __oc194 === void 0 ? void 0 : __oc194.snapshot) === null || __oc195 === void 0 ? void 0 : __oc195.call(__oc194))));
        this.haptic(3);
      },
      onHardDrop: (distance) => { var __oc196, __oc197;
        this.hardDropLockPending = true;
        this.audio.drop();
        this.view.actionPulse("drop", (((__oc197 = (__oc196 = this.core) === null || __oc196 === void 0 ? void 0 : __oc196.snapshot) === null || __oc197 === void 0 ? void 0 : __oc197.call(__oc196))), distance);
        this.haptic([16, 26, 20]);
      },
      onHold: () => { var __oc198, __oc199;
        this.audio.playSfx("hold", -8);
        this.view.actionPulse("rotate", (((__oc199 = (__oc198 = this.core) === null || __oc198 === void 0 ? void 0 : __oc198.snapshot) === null || __oc199 === void 0 ? void 0 : __oc199.call(__oc198))));
        this.haptic(8);
      },
      onLock: (info) => { var __oc200;
        const stage = STAGES[this.core.stageIndex] || STAGES[0];
        const intense = this.hardDropLockPending;
        this.hardDropLockPending = false;
        this.audio.lock((((__oc200 = info.cells) === null || __oc200 === void 0 ? void 0 : __oc200.length)) || 0);
        this.view.pieceLock(info.cells, stage, intense);
      },
      onStage: (index, stage, stageWindow = null) => { var __oc201;
        this.audio.setStage(index);
        this.view.stageShift(stage);
        const stageNumber = (((__oc201 = stageWindow === null || stageWindow === void 0 ? void 0 : stageWindow.stageNumber) !== null && __oc201 !== void 0 ? __oc201 : index + 1));
        if (stageNumber > 1) {
          const stageLabel = `STAGE ${String(stageNumber).padStart(2, "0")}\n${((stage === null || stage === void 0 ? void 0 : stage.name)) || ""}`;
          this.view.showStageTitle(stageLabel, stage);
          this.showStageSplash(stageLabel);
        }
      },
      onClear: (info) => { var __oc202;
        const stage = STAGES[this.core.stageIndex] || STAGES[0];
        this.audio.clear(info.lines, info.combo, info.zoneActive);
        this.view.lineClear(info.rows, info.lines, stage, info.cells);
        if (info.lumenReady) {
          this.audio.playSfx("chargeFull", -4);
          this.audio.playStinger("zoneReady", -5);
        } else if (!info.zoneActive && this.core.lumen > 0) {
          this.audio.playSfx("chargeSmall", -14);
        }
        if (info.stageCleared) {
          const nextStage = STAGES[(((__oc202 = info.stageWindowAfter) === null || __oc202 === void 0 ? void 0 : __oc202.stageIndex))] || STAGES[0];
          this.view.stageClearTransition(stage, nextStage, info);
        }
        const label = this.clearLabel(info.lines, info.combo, info.zoneActive, info.tSpin, info.backToBack);
        this.showEvent(info.lumenReady && info.lines < 4 && !info.tSpin ? `${label} · ZONE READY` : label);
        this.haptic(info.lines >= 4 || info.tSpin ? [28, 36, 42] : [14, 20, 10]);
        this.rank.record({
          type: "clear",
          lines: info.lines,
          combo: info.combo,
          level: info.level,
          delta: info.delta,
        });
      },
      onZoneStart: () => {
        this.audio.zoneStart();
        this.view.zoneIgnite(STAGES[this.core.stageIndex] || STAGES[0]);
        this.showEvent("LUMEN ZONE");
        this.setZoneVeil(true);
        this.haptic([18, 28, 18, 28, 32]);
      },
      onZoneEnd: (info) => {
        const stage = STAGES[this.core.stageIndex] || STAGES[0];
        this.audio.zoneEnd(info.lines);
        this.view.zoneBurst(info.lines, stage);
        this.haptic(info.lines > 0 ? [24, 28, 24, 36, 44] : 18);
        if (info.delta > 0) {
          this.showEvent(`${info.lines} LINE BURST`);
          this.rank.record({
            type: "zone_bonus",
            zone_lines: info.lines,
            level: info.level,
            delta: info.delta,
          });
        } else {
          this.showEvent("ZONE FADE");
        }
        this.setZoneVeil(false);
      },
      onEvent: (label) => this.showEvent(label),
      onFinish: (title, snapshot) => this.openResult(title, snapshot),
    };
  }

  haptic(pattern) {
    try {
      if (navigator.vibrate) navigator.vibrate(pattern);
    } catch (_err) {
      // Haptics are optional and browser/device dependent.
    }
  }

  frame(dt) {
    const safeDt = Math.min(Math.max(Number(dt) || 16.67, 0), 100);
    if (this.core.status === "playing") this.core.tick(safeDt);
    const snapshot = this.core.snapshot();
    const beatState = this.audio.getBeatState(snapshot, safeDt);
    // Opaque menus and pause screens do not need a particle scene behind them.
    if (this.core.status === 'playing') {
      this.view.render(snapshot, safeDt, beatState);
      this.view.present();
    }
    const now = performance.now();
    if (now - this.lastAudioMixAt > 48) {
      this.audio.updateMix(snapshot);
      this.lastAudioMixAt = now;
    }
    this.updateHud(snapshot);
  }

  toggleMute() {
    const nextMuted = !this.audio.muted;
    this.audio.setMuted(nextMuted, this.core.status === "playing");
    this.updateMuteButton();
    if (!nextMuted) this.audio.ui("click");
  }

  updateMuteButton() {
    const button = this.elements.soundButton;
    if (!button) return;
    const muted = !!this.audio.muted;
    button.classList.toggle("is-muted", muted);
    button.setAttribute("aria-pressed", muted ? "true" : "false");
    const label = PAGE_LANG === "en"
      ? (muted ? "Unmute audio (M)" : "Mute audio (M)")
      : (muted ? "사운드 켜기 (M)" : "사운드 음소거 (M)");
    button.setAttribute("aria-label", label);
    button.setAttribute("title", label);
  }

  async playUiSound(kind) {
    await this.audio.unlock({ startMusic: false });
    this.audio.ui(kind);
  }

  async startGame(modeKey) { var __oc203;
    this.modeKey = modeKey || this.modeKey || "journey";
    writeStorage("mode", this.modeKey);
    this.audio.beginUserGestureAudio(0);
    this.hideAllScreens();
    this.setZoneVeil(false, true);
    await this.audio.unlock({ startMusic: true });
    this.rank = new RankClient();
    this.hardDropLockPending = false;
    this.runSubmitted = false;
    if (this.elements.submit) this.elements.submit.disabled = false;
    if ((((__oc203 = MODES[this.modeKey]) === null || __oc203 === void 0 ? void 0 : __oc203.ranked))) this.rank.start().catch(() => null);
    this.core.callbacks = this.makeCallbacks();
    this.core.reset(this.modeKey);
  }

  handleAction(action) {
    if (action === "mute") {
      this.toggleMute();
      return;
    }
    if (this.elements.menu.classList.contains("is-hidden") === false) {
      if (action === "drop" || action === "rotate" || action === "pause") this.startGame("journey");
      return;
    }
    if (this.core.status === "finished") return;
    this.audio.recoverBackingFromGesture();
    if (action === "pause") {
      this.togglePause();
      return;
    }
    if (this.core.status !== "playing") return;
    if (action === "left") this.core.move(-1);
    else if (action === "right") this.core.move(1);
    else if (action === "down") this.core.stepDown(true);
    else if (action === "rotate") this.core.rotate(1);
    else if (action === "rotate-ccw") this.core.rotate(-1);
    else if (action === "drop") this.core.hardDrop();
    else if (action === "hold") this.core.hold();
    else if (action === "zone") this.core.activateZone();
  }

  togglePause(forcePause) {
    if (this.core.status === "menu" || this.core.status === "finished") return;
    if (forcePause === true && this.core.status !== "playing") return;
    const status = forcePause === true ? (this.core.status = "paused") : this.core.togglePause();
    this.audio.ui(status === "paused" ? "pause" : "resume");
    if (status === "paused") {
      this.input.stopRepeat();
      this.audio.suspend();
      this.elements.pause.classList.remove("is-hidden");
    } else if (status === "playing") {
      this.audio.resume(true);
      this.elements.pause.classList.add("is-hidden");
    }
  }

  openMenu() {
    this.input.stopRepeat();
    this.audio.stopZoneLoop();
    this.audio.suspend();
    this.core.status = "menu";
    this.setMenuShell(true);
    this.setZoneVeil(false, true);
    this.applyModeSelection();
    this.elements.menu.classList.remove("is-hidden");
    this.elements.pause.classList.add("is-hidden");
    this.elements.result.classList.add("is-hidden");
  }

  async openRankingOnly() {
    this.rankOnly = true;
    this.hideAllScreens();
    this.elements.result.classList.remove("is-hidden");
    this.elements.resultTitle.textContent = "Ranking";
    this.elements.resultMode.textContent = "LUMEN SHIFT";
    this.elements.finalScore.textContent = "";
    if (this.elements.resultStats) this.elements.resultStats.innerHTML = "";
    this.elements.submitStatus.textContent = "";
    this.elements.nickname.parentElement.classList.add("is-hidden");
    await this.renderRanks();
  }

  openResult(title, snapshot) { var __oc204, __oc205, __oc206;
    this.input.stopRepeat();
    this.hideAllScreens();
    this.rankOnly = false;
    this.elements.result.classList.remove("is-hidden");
    this.audio.stopZoneLoop();
    const isVictory = title === "Sprint Clear" || title === "Journey Complete";
    if (isVictory) {
      this.audio.playSfx("chargeFull", -2);
      this.audio.playStinger("zoneEndSuccess", -2);
    } else {
      this.audio.ui("gameOver");
      this.audio.playStinger("gameOver", -4);
    }
    this.elements.nickname.parentElement.classList.toggle("is-hidden", !(((__oc204 = MODES[snapshot.modeKey]) === null || __oc204 === void 0 ? void 0 : __oc204.ranked)) || snapshot.score <= 0);
    if (this.elements.submit) this.elements.submit.disabled = !!this.runSubmitted;
    this.elements.resultTitle.textContent = title;
    this.elements.resultMode.textContent = (((__oc205 = MODES[snapshot.modeKey]) === null || __oc205 === void 0 ? void 0 : __oc205.label)) || "Journey";
    this.elements.finalScore.textContent = formatScore(snapshot.score);
    if (this.elements.resultStats) {
      const stageLabel = `ST ${String(snapshot.stageNumber || 1).padStart(2, "0")}`;
      const chips = [
        stageLabel,
        `${snapshot.lines || 0} LINES`,
        `${snapshot.maxCombo || 0} COMBO`,
      ];
      if (snapshot.totalZoneLines > 0) chips.push(`${snapshot.totalZoneLines} ZONE`);
      this.elements.resultStats.innerHTML = chips.map((item) => `<span class="result-stat-chip">${this.escape(item)}</span>`).join("");
    }
    this.elements.submitStatus.textContent = (((__oc206 = MODES[snapshot.modeKey]) === null || __oc206 === void 0 ? void 0 : __oc206.ranked)) ? "" : "Relax records stay local.";
    this.renderRanks().catch(() => null);
  }

  hideAllScreens() {
    this.setMenuShell(false);
    this.elements.menu.classList.add("is-hidden");
    this.elements.pause.classList.add("is-hidden");
    this.elements.result.classList.add("is-hidden");
  }

  setMenuShell(active) {
    this.root.classList.toggle("is-menu-mode", !!active);
  }

  async submitScore() { var __oc207;
    if (this.runSubmitted || this.elements.submit.disabled) return;
    const name = this.elements.nickname.value.trim().slice(0, 20) || "Player";
    writeStorage("nickname", name);
    const snapshot = this.core.snapshot();
    if (!(((__oc207 = MODES[snapshot.modeKey]) === null || __oc207 === void 0 ? void 0 : __oc207.ranked))) {
      this.elements.submitStatus.textContent = "Relax mode is not ranked.";
      return;
    }
    this.elements.submit.disabled = true;
    this.elements.submitStatus.textContent = "Submitting...";
    try {
      const data = await this.rank.submit(name, snapshot.score, {
        mode: snapshot.modeKey,
        lines: snapshot.lines,
        level: snapshot.level,
        max_combo: snapshot.maxCombo,
        zone_lines: snapshot.totalZoneLines,
        elapsed_ms: Math.floor(snapshot.elapsed),
      });
      this.runSubmitted = true;
      this.audio.ui("submit");
      this.elements.submitStatus.textContent = data.pending ? "Record kept. Ranking will sync automatically." : `Rank ${data.rank || "-"} saved.`;
      await this.renderRanks();
    } catch (err) {
      this.audio.ui("error");
      this.elements.submitStatus.textContent = err.message || "Submit failed.";
    } finally {
      this.elements.submit.disabled = !!this.runSubmitted;
    }
  }

  async renderRanks() {
    this.elements.ranking.innerHTML = '<div class="rank-row"><span>...</span><strong>Loading</strong><span></span></div>';
    try {
      const rows = await this.rank.fetchTop(20);
      if (rows.length === 0) {
        this.elements.ranking.innerHTML = '<div class="rank-row"><span>-</span><strong>No records yet</strong><span></span></div>';
        return;
      }
      this.elements.ranking.innerHTML = rows.map((row, index) => (
        `<div class="rank-row"><span>${index + 1}</span><strong>${this.escape(row.player_name || "Player")}</strong><span>${formatScore(row.score)}</span></div>`
      )).join("");
    } catch (_err) {
      this.elements.ranking.innerHTML = '<div class="rank-row"><span>!</span><strong>Ranking offline</strong><span></span></div>';
    }
  }

  updateHud(snapshot) { var __oc208, __oc209, __oc210;
    const layout = this.view.app ? this.view.layout() : null;
    if (layout) {
      const safeArea = safeAreaInsets();
      const hudDefaultY = safeArea.top + (layout.portrait && window.innerHeight <= 720 ? 22 : 28);
      const hudY = layout.portrait
        ? hudDefaultY
        : Math.max(safeArea.top + 8, Math.round(layout.boardY - 64));
      const eventRightRoom = Math.max(0, window.innerWidth - safeArea.right - layout.boardX - layout.boardW - 12);
      const eventLeftRoom = Math.max(0, layout.boardX - safeArea.left - 12);
      const eventUseRight = eventRightRoom >= eventLeftRoom;
      const eventSideRoom = eventUseRight ? eventRightRoom : eventLeftRoom;
      const eventHasSideRoom = !layout.portrait && eventSideRoom >= 150;
      const eventY = layout.portrait
        ? Math.max(safeArea.top + 70, Math.round(layout.boardY - (window.innerHeight <= 720 ? 40 : 42)))
        : (eventHasSideRoom ? Math.round(layout.boardY + 6) : Math.max(safeArea.top + 8, Math.round(layout.boardY - 34)));
      const eventWidth = Math.min(300, Math.floor(eventSideRoom));
      const eventX = eventUseRight
        ? Math.round(layout.boardX + layout.boardW + 12)
        : Math.round(safeArea.left + 12);
      const effectHudY = Math.round(layout.boardY + layout.boardH * (layout.portrait ? 0.58 : 0.56));
      const panelGap = 6;
      const panelWidth = layout.portrait
        ? clamp(Math.floor(layout.boardX - panelGap - 7), 50, 78)
        : 78;
      const leftX = Math.max(7, Math.round(layout.boardX - panelWidth - panelGap));
      const rightX = layout.portrait
        ? Math.min(window.innerWidth - panelWidth - 7, Math.round(layout.boardX + layout.boardW + panelGap))
        : Math.min(window.innerWidth - panelWidth - 12, Math.round(layout.boardX + layout.boardW + 22));
      const holdX = layout.hold ? Math.round(layout.hold.x) : -9999;
      const holdY = layout.hold ? Math.round(layout.hold.y) : -9999;
      const holdW = layout.hold ? Math.round(layout.hold.w) : 44;
      const holdH = layout.hold ? Math.round(layout.hold.h) : 44;
      const layoutKey = `${layout.w}x${layout.h}:${layout.boardX}:${layout.boardY}:${layout.boardW}:${layout.boardH}:${hudY}:${eventY}:${eventX}:${effectHudY}:${panelWidth}:${leftX}:${rightX}:${holdX}:${holdY}:${holdW}:${holdH}`;
      if (this.lastHudLayoutKey !== layoutKey) {
        this.lastHudLayoutKey = layoutKey;
        this.root.style.setProperty("--board-x", `${Math.round(layout.boardX)}px`);
        this.root.style.setProperty("--board-y", `${Math.round(layout.boardY)}px`);
        this.root.style.setProperty("--board-w", `${Math.round(layout.boardW)}px`);
        this.root.style.setProperty("--board-h", `${Math.round(layout.boardH)}px`);
        this.root.style.setProperty("--hud-y", `${hudY}px`);
        this.root.style.setProperty("--event-label-y", `${eventY}px`);
        this.root.style.setProperty("--event-label-x", eventHasSideRoom ? `${eventX}px` : "50%");
        this.root.style.setProperty("--event-label-w", eventHasSideRoom ? `${eventWidth}px` : "min(360px, calc(100vw - 36px))");
        this.root.style.setProperty("--event-label-transform", eventHasSideRoom ? "none" : "translateX(-50%)");
        this.root.style.setProperty("--effect-hud-y", `${effectHudY}px`);
        this.root.style.setProperty("--effect-hud-w", `${panelWidth}px`);
        this.root.style.setProperty("--effect-hud-left-x", `${leftX}px`);
        this.root.style.setProperty("--effect-hud-right-x", `${rightX}px`);
        this.root.style.setProperty("--hold-x", `${holdX}px`);
        this.root.style.setProperty("--hold-y", `${holdY}px`);
        this.root.style.setProperty("--hold-w", `${holdW}px`);
        this.root.style.setProperty("--hold-h", `${holdH}px`);
      }
    }
    const setCachedText = (key, element, value) => {
      if (!element) return;
      const next = String(value);
      if (this.hudCache[key] !== next) {
        this.hudCache[key] = next;
        element.textContent = next;
      }
    };
    const mode = snapshot.mode || MODES[snapshot.modeKey] || MODES.journey;
    const areaGoal = (((__oc208 = snapshot.stageLineGoal) !== null && __oc208 !== void 0 ? __oc208 : stageLineGoalForMode(snapshot.modeKey, mode)));
    setCachedText("score", this.elements.score, formatScore(snapshot.score));
    setCachedText("lines", this.elements.lines, snapshot.lines);
    setCachedText("level", this.elements.level, snapshot.level);
    setCachedText("combo", this.elements.combo, snapshot.combo);
    setCachedText("speedLv", this.elements.speedLv, snapshot.speedLevel || snapshot.level);
    setCachedText("areaLines", this.elements.areaLines, (((__oc209 = snapshot.stageLines) !== null && __oc209 !== void 0 ? __oc209 : snapshot.lines)));
    setCachedText("areaLinesGoal", this.elements.areaLinesGoal, Number.isFinite(areaGoal) ? areaGoal : STAGE_LINE_GOAL);
    if (this.elements.time) setCachedText("time", this.elements.time, this.formatTime(snapshot.elapsed));
    if (this.elements.areaScore) setCachedText("areaScore", this.elements.areaScore, formatScore(snapshot.score));
    if (this.elements.maxRing) {
      const ready = snapshot.lumen >= 0.3 || snapshot.zoneActive;
      if (this.hudCache.maxRing !== ready) {
        this.hudCache.maxRing = ready;
        this.elements.maxRing.classList.toggle("is-ready", ready);
      }
    }
    const stageText = `Score · ST ${String(snapshot.stageNumber || 1).padStart(2, "0")}`;
    setCachedText("stage", this.elements.stage, stageText);
    const fillWidth = `${(clamp((((__oc210 = snapshot.stageProgress) !== null && __oc210 !== void 0 ? __oc210 : 0)), 0, 1) * 100).toFixed(1)}%`;
    if (this.elements.lumenFill && this.hudCache.lumenFill !== fillWidth) {
      this.hudCache.lumenFill = fillWidth;
      this.elements.lumenFill.style.width = fillWidth;
    }
    const zoneReady = !snapshot.zoneActive && snapshot.lumen >= 0.3;
    const zoneLabel = snapshot.zoneActive
      ? `${Math.max(0, (snapshot.zoneTimer || 0) / 1000).toFixed(1)}s`
      : (zoneReady ? "READY" : `${Math.round(clamp(snapshot.lumen || 0, 0, 1) * 100)}%`);
    setCachedText("zoneValue", this.elements.zoneValue, zoneLabel);
    const zoneGaugePct = snapshot.zoneActive
      ? `${(clamp(1 - (snapshot.zoneProgress || 0), 0, 1) * 100).toFixed(1)}%`
      : `${(clamp(snapshot.lumen || 0, 0, 1) * 100).toFixed(1)}%`;
    if (this.elements.zoneGaugeFill && this.hudCache.zoneGaugeFill !== zoneGaugePct) {
      this.hudCache.zoneGaugeFill = zoneGaugePct;
      this.elements.zoneGaugeFill.style.width = zoneGaugePct;
    }
    if (this.elements.zoneButton) {
      const zoneStateKey = `${zoneReady ? 1 : 0}:${snapshot.zoneActive ? 1 : 0}`;
      if (this.hudCache.zoneState !== zoneStateKey) {
        this.hudCache.zoneState = zoneStateKey;
        this.elements.zoneButton.disabled = !zoneReady;
        this.elements.zoneButton.classList.toggle("is-ready", zoneReady);
        this.elements.zoneButton.classList.toggle("is-active", !!snapshot.zoneActive);
      }
    }
    if (this.elements.holdButton) {
      const holdDisabled = snapshot.canHold === false;
      if (this.hudCache.holdDisabled !== holdDisabled) {
        this.hudCache.holdDisabled = holdDisabled;
        this.elements.holdButton.disabled = holdDisabled;
      }
    }
  }

  formatTime(ms) {
    const total = Math.max(0, Math.floor((ms || 0) / 1000));
    const min = Math.floor(total / 60);
    const sec = total % 60;
    return `${String(min).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  }

  clearLabel(lines, combo, zoneActive, tSpin = false, backToBack = false) {
    let base = lines === 4 ? "LUMEN CLEAR" : lines === 3 ? "TRIPLE" : lines === 2 ? "DOUBLE" : "SINGLE";
    if (tSpin) base = lines === 3 ? "T-SPIN TRIPLE" : lines === 2 ? "T-SPIN DOUBLE" : "T-SPIN SINGLE";
    if (backToBack && (lines >= 4 || tSpin)) base = `B2B ${base}`;
    if (zoneActive) return `${base} +${combo}`;
    if (combo >= 4) return `${base} COMBO ${combo}`;
    return base;
  }

  showEvent(label) {
    if (!label || !window.gsap) {
      this.elements.eventLabel.textContent = label || "";
      return;
    }
    this.elements.eventLabel.textContent = label;
    window.gsap.killTweensOf(this.elements.eventLabel);
    window.gsap.fromTo(this.elements.eventLabel, { opacity: 0, y: 8, scale: 0.96 }, {
      opacity: 1,
      y: 0,
      scale: 1,
      duration: 0.16,
      ease: "power2.out",
      onComplete: () => {
        window.gsap.to(this.elements.eventLabel, { opacity: 0, y: -10, duration: 0.42, delay: 0.56, ease: "power2.in" });
      },
    });
  }

  showStageSplash(label) {
    if (!label) return;
    this.showEvent(label.replace(/\s*\n\s*/g, " / "));
  }

  setZoneVeil(active, immediate = false) {
    if (!this.elements.zoneVeil) return;
    if (!window.gsap || immediate) {
      this.elements.zoneVeil.style.opacity = active ? "1" : "0";
      return;
    }
    window.gsap.killTweensOf(this.elements.zoneVeil);
    window.gsap.to(this.elements.zoneVeil, {
      opacity: active ? 1 : 0,
      duration: active ? 0.24 : 0.52,
      ease: active ? "power2.out" : "power2.in",
    });
  }

  applyModeSelection() {
    document.querySelectorAll(".mode-card").forEach((button) => {
      button.classList.toggle("is-selected", button.dataset.mode === this.modeKey);
    });
  }

  escape(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }
}

const app = new LumenShiftApp();
const debugHandleAllowed = new URLSearchParams(window.location.search).has("debug")
  || window.location.hostname === "127.0.0.1"
  || window.location.hostname === "localhost";
if (debugHandleAllowed) {
  window.__lumenApp = app;
}
app.init().catch((err) => {
  console.error(err);
  const label = document.getElementById("event-label");
  if (label) {
    label.textContent = "Renderer failed";
    label.style.opacity = "1";
  }
});
