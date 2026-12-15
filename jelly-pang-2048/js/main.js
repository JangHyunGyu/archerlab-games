(() => { var __oc0, __oc1, __oc2, __oc3, __oc4, __oc5;
  const GAME_ID = "jelly-pang-2048";
  const RANK_API_BASE = "https://game-api.yama5993.workers.dev";
  const RANK_LIMIT = 20;
  const SIZE = 4;
  const STAGE = 900;
  const IS_TOUCH_DEVICE = (((__oc2 = (__oc1 = (__oc0 = window.matchMedia) === null || __oc0 === void 0 ? void 0 : __oc0.call(window, "(pointer: coarse)")) === null || __oc1 === void 0 ? void 0 : __oc1.matches) !== null && __oc2 !== void 0 ? __oc2 : false));
  const PREFERS_REDUCED_MOTION = (((__oc5 = (__oc4 = (__oc3 = window.matchMedia) === null || __oc3 === void 0 ? void 0 : __oc3.call(window, "(prefers-reduced-motion: reduce)")) === null || __oc4 === void 0 ? void 0 : __oc4.matches) !== null && __oc5 !== void 0 ? __oc5 : false));
  const RENDER_RESOLUTION = Math.min(window.devicePixelRatio || 1, IS_TOUCH_DEVICE ? 1.2 : 1.5);
  const MAX_FX_CHILDREN = IS_TOUCH_DEVICE ? 72 : 120;
  const MAX_ACTIVE_MERGE_PARTICLES = IS_TOUCH_DEVICE ? 60 : 104;
  // STYLE_FORMULA_V1: Glossy high-end mobile puzzle illustration with candy-like 3D gel rendering, luminous soft gradients and crisp specular highlights. Rounded blobby silhouettes with clean edges and no hard outlines. Board in cool aqua and navy shadows, jellies in saturated pink, orange, cyan and violet, impact effects in white-gold with rainbow accents. Bright playful arcade mood with radiant bloom. High contrast between effects, tiles and board, clean readable silhouettes, consistent flat frontal perspective across all assets.
  const MERGE_FX_BUDGET = {
    particlesPerMove: PREFERS_REDUCED_MOTION ? 0 : IS_TOUCH_DEVICE ? 30 : 52,
    minParticlesPerMerge: IS_TOUCH_DEVICE ? 3 : 6,
    maxParticlesPerMerge: IS_TOUCH_DEVICE ? 9 : 14,
    maxIntensity: IS_TOUCH_DEVICE ? 1.42 : 1.75,
  };
  const MOVE_TIMING = {
    slide: PREFERS_REDUCED_MOTION ? 0.15 : 0.16,
    mergeBlend: PREFERS_REDUCED_MOTION ? 0.11 : 0.18,
  };
  const SESSION_REQUEST_TIMEOUT_MS = 3000;
  const RANK_REQUEST_TIMEOUT_MS = 10000;
  const MOVE_UPLOAD_TIMEOUT_MS = 10000;
  const MOVE_UPLOAD_BATCH_SIZE = 50;
  const SUPPORTS_WEBP = (() => {
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 1;
      canvas.height = 1;
      return canvas.toDataURL("image/webp").startsWith("data:image/webp");
    } catch (_err) {
      return false;
    }
  })();
  const imageAsset = (path) => (
    SUPPORTS_WEBP && /\.png$/i.test(path)
      ? path.replace(/\.png$/i, ".webp")
      : path
  );
  const retryAssetUrl = (path) => `${path}${path.includes("?") ? "&" : "?"}retry=${Date.now()}`;
  const BOARD = {
    x: 78,
    y: 78,
    size: 744,
    gap: 18,
  };
  BOARD.cell = (BOARD.size - BOARD.gap * (SIZE - 1)) / SIZE;

  const TARGET_RANK = 10; // 2 -> rank 0, 2048 -> rank 10
  const JELLY_ASSETS = Array.from(
    { length: 12 },
    (_, rank) => `assets/images/jellies/jelly-${String(rank).padStart(2, "0")}.png`
  );
  const EFFECT_ASSETS = {
    mergePop: "assets/images/effects/merge-pop.png",
    sparkleStar: "assets/images/effects/sparkle-star.png",
    jellyDrop: "assets/images/effects/jelly-drop.png",
    crownBurst: "assets/images/effects/crown-burst.png",
  };
  const SOUND_ASSET_VERSION = "20261127-trim-v1";
  function soundUrl(src) {
    if (!src || src.indexOf(SOUND_ASSET_VERSION) !== -1) return src;
    return `${src}${src.indexOf("?") === -1 ? "?" : "&"}v=${SOUND_ASSET_VERSION}`;
  }

  const SOUND_ASSETS = {
    slide: "assets/sounds/jelly-slide.mp3",
    merge: "assets/sounds/jelly-merge.mp3",
    mergeCombo: "assets/sounds/jelly-merge-combo.mp3",
    bump: "assets/sounds/jelly-bump.mp3",
    win: "assets/sounds/jelly-win.mp3",
    gameover: "assets/sounds/jelly-gameover.mp3",
    start: "assets/sounds/jelly-start.mp3",
    rankOpen: "assets/sounds/jelly-rank-open.mp3",
    rankSubmit: "assets/sounds/jelly-rank-submit.mp3",
  };
  const SOUND_VOLUME = {
    slide: 0.44,
    merge: 0.72,
    mergeCombo: 0.78,
    bump: 0.48,
    win: 0.62,
    gameover: 0.58,
    start: 0.48,
    rankOpen: 0.46,
    rankSubmit: 0.5,
  };
  const STORAGE = {
    best: "jelly-pang-2048-best",
    guide: "jelly-pang-2048-guide-seen",
    nick: "jelly-pang-2048-nick",
    sound: "jelly-pang-2048-sound-enabled",
  };

  function readStorage(key, fallback = null) {
    try {
      const value = localStorage.getItem(key);
      return value === null ? fallback : value;
    } catch (_err) {
      return fallback;
    }
  }

  function writeStorage(key, value) {
    try { localStorage.setItem(key, String(value)); } catch (_err) {}
  }

  const RANK_COLORS = [
    0xf76f9d, 0xff9c38, 0xffdf46, 0x83d928,
    0x4fd8ba, 0x42c5f5, 0x8e65f3, 0xf03f9b,
    0xf04437, 0xffb627, 0xffd43b, 0xd97cff,
  ];

  function hexColor(value) {
    return `#${Number(value || 0).toString(16).padStart(6, "0")}`;
  }

  function createFallbackJellyTexture(rank) {
    const canvas = document.createElement("canvas");
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext("2d");
    const color = hexColor(RANK_COLORS[rank % RANK_COLORS.length]);
    const nextColor = hexColor(RANK_COLORS[(rank + 2) % RANK_COLORS.length]);

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const gradient = ctx.createRadialGradient(92, 70, 18, 128, 132, 118);
    gradient.addColorStop(0, "#ffffff");
    gradient.addColorStop(0.22, color);
    gradient.addColorStop(1, nextColor);
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.ellipse(128, 136, 92, 82, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.beginPath();
    ctx.ellipse(96, 92, 30, 18, -0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.82)";
    ctx.beginPath();
    ctx.arc(98, 122, 9, 0, Math.PI * 2);
    ctx.arc(158, 122, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(40,30,50,0.75)";
    ctx.beginPath();
    ctx.arc(98, 124, 4, 0, Math.PI * 2);
    ctx.arc(158, 124, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(40,30,50,0.45)";
    ctx.lineWidth = 6;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(128, 142, 22, 0.15, Math.PI - 0.15);
    ctx.stroke();

    return PIXI.Texture.from(canvas);
  }
  const HAPTIC_PATTERNS = {
    bump: 24,
    merge: [12, 28, 22],
    mergeCombo: [14, 24, 24, 28, 34],
    win: [28, 42, 54, 42, 82],
    gameover: [52, 46, 30],
  };

  const dirs = {
    left: { dr: 0, dc: -1 },
    right: { dr: 0, dc: 1 },
    up: { dr: -1, dc: 0 },
    down: { dr: 1, dc: 0 },
  };

  const $ = (id) => document.getElementById(id);
  const t = (key, vars) => (window.JellyI18n ? window.JellyI18n.t(key, vars) : key);
  const refs = {
    shell: document.querySelector(".game-shell"),
    titleScreen: $("title-screen"),
    gameSurface: [
      document.querySelector(".topbar"),
      document.querySelector(".score-row"),
      document.querySelector(".play-area"),
      document.querySelector(".control-dock"),
    ].filter(Boolean),
    serverLoader: $("server-loader"),
    playGame: $("play-game"),
    newGame: $("new-game"),
    titleActions: document.querySelector(".title-actions"),
    homeGame: $("home-game"),
    soundToggle: $("sound-toggle"),
    mount: $("pixi-stage"),
    frame: $("stage-frame"),
    score: $("score"),
    best: $("best-score"),
    rankOpen: $("rank-open-title"),
    guide: $("quick-guide"),
    modal: $("message-modal"),
    messageActions: document.querySelector(".message-actions"),
    messageEyebrow: $("message-eyebrow"),
    messageTitle: $("message-title"),
    messageCopy: $("message-copy"),
    keepPlaying: $("keep-playing"),
    tryAgain: $("try-again"),
    backToTitle: $("back-to-title"),
    rankModal: $("rank-modal"),
    rankClose: $("rank-close"),
    rankContent: $("rank-content"),
    rankSubmitPanel: $("rank-submit-panel"),
    modalScore: $("modal-score"),
    nicknameInput: $("nickname-input"),
    submitRank: $("submit-rank"),
    skipRank: $("skip-rank"),
    submitStatus: $("submit-status"),
    gameStatus: $("game-status"),
  };

  let app;
  let appCanvas;
  let boardLayer;
  let fxBackLayer;
  let tileLayer;
  let fxLayer;
  let textures = [];
  let effectTextures = {};
  let grid = emptyGrid();
  let visuals = new Map();
  let nextTileId = 1;
  let score = 0;
  const storedBestScore = Number(readStorage(STORAGE.best, "0"));
  let bestScore = Number.isFinite(storedBestScore) && storedBestScore >= 0 ? storedBestScore : 0;
  let soundEnabled = readStorage(STORAGE.sound, "1") !== "0";
  let locked = false;
  let moveTimeline = null;
  let moveToken = 0;
  let won = false;
  let keepPlaying = false;
  let loadErrorActive = false;
  let scoreTween = null;
  let activePointerId = null;
  let pointerStart = null;
  let audioCtx = null;
  let soundPools = {};
  let soundCursor = {};
  const soundBuffers = new Map();
  const soundBufferLoading = new Map();
  let ranking = null;
  let rankSubmitInFlight = false;
  let startInFlight = false;
  let hasActiveGame = false;
  let serverTripCount = 0;
  let serverLoaderShownAt = 0;
  let serverLoaderHideTimer = null;

  async function init() {
    if (!window.PIXI || !window.gsap) {
      showLoadError();
      return;
    }

    if (PIXI.settings) {
      PIXI.settings.RESOLUTION = RENDER_RESOLUTION;
      PIXI.settings.SCALE_MODE = PIXI.SCALE_MODES.LINEAR;
    }

    app = new PIXI.Application();
    await app.init({
      width: STAGE,
      height: STAGE,
      antialias: true,
      autoDensity: true,
      backgroundAlpha: 0,
      resolution: RENDER_RESOLUTION,
    });
    appCanvas = app.canvas || app.view;
    refs.mount.appendChild(appCanvas);
    appCanvas.style.width = "100%";
    appCanvas.style.height = "100%";
    appCanvas.tabIndex = 0;
    appCanvas.setAttribute("aria-label", t("board.aria"));
    appCanvas.setAttribute("aria-describedby", "game-instructions");
    appCanvas.setAttribute("aria-keyshortcuts", "ArrowUp ArrowDown ArrowLeft ArrowRight W A S D");
    if (refs.rankModal && refs.rankModal.parentElement !== document.body) {
      document.body.appendChild(refs.rankModal);
    }

    boardLayer = new PIXI.Container();
    fxBackLayer = new PIXI.Container();
    tileLayer = new PIXI.Container();
    fxLayer = new PIXI.Container();
    app.stage.addChild(boardLayer, fxBackLayer, tileLayer, fxLayer);

    ranking = new RankingClient();
    drawBoard();
    prepareSounds();
    syncSoundToggle();
    const endInitialLoad = beginServerTrip();
    try {
      await loadTextures();
    } finally {
      endInitialLoad();
    }
    bindInput();
    if (refs.best) refs.best.textContent = formatScore(bestScore);
    showTitle();
  }

  function showLoadError() { var __oc6, __oc7;
    loadErrorActive = true;
    serverTripCount = 0;
    (((__oc6 = refs.shell) === null || __oc6 === void 0 ? void 0 : __oc6.classList.remove("is-server-loading")));
    (((__oc7 = refs.serverLoader) === null || __oc7 === void 0 ? void 0 : __oc7.classList.add("hidden")));
    refs.titleScreen.classList.add("hidden");
    setGameSurfaceActive(true);
    refs.modal.classList.remove("hidden");
    refs.modal.setAttribute("aria-hidden", "false");
    refs.messageEyebrow.textContent = t("error.eyebrow");
    refs.messageTitle.textContent = t("error.title");
    refs.messageCopy.textContent = t("error.copy");
    refs.rankSubmitPanel.classList.add("hidden");
    showDefaultModalActions(false);
    refs.tryAgain.textContent = t("error.title");
    refs.tryAgain.onclick = () => location.reload();
  }

  function showTitle() {
    abandonPendingMove();
    locked = true;
    hideModal();
    hideRanks();
    syncTitleActions();
    refs.titleScreen.classList.remove("hidden");
    setGameSurfaceActive(false);
    refs.titleScreen.scrollTop = 0;
    window.setTimeout(() => {
      refs.playGame.focus({ preventScroll: true });
      refs.titleScreen.scrollTop = 0;
    }, 0);
  }

  function setGameSurfaceActive(active) {
    refs.gameSurface.forEach((surface) => {
      surface.inert = !active;
      if (active) surface.removeAttribute("aria-hidden");
      else surface.setAttribute("aria-hidden", "true");
    });
  }

  function syncTitleActions() {
    const canResume = hasActiveGame && canMove();
    refs.playGame.textContent = canResume ? t("title.continue") : t("title.play");
    refs.newGame.hidden = !canResume;
    refs.titleActions.classList.toggle("has-resume", canResume);
  }

  function focusGameBoard() {
    window.setTimeout(() => { return (
(appCanvas === null || appCanvas === void 0 ? void 0 : appCanvas.focus({ preventScroll: true }))
); }, 0);
  }

  function resumeGame() {
    if (!hasActiveGame || !canMove()) {
      startGame();
      return;
    }
    resumeAudio();
    playSound("start");
    refs.titleScreen.classList.add("hidden");
    setGameSurfaceActive(true);
    locked = false;
    announceGameState(t("announce.resume"));
    focusGameBoard();
  }

  function startGame() {
    if (startInFlight) return;
    startInFlight = true;
    hasActiveGame = false;
    resumeAudio();
    playSound("start");
    refs.titleScreen.classList.add("hidden");
    setGameSurfaceActive(true);
    newGame().finally(() => {
      startInFlight = false;
    });
  }

  function beginServerTrip() { var __oc8, __oc9, __oc10;
    serverTripCount += 1;
    if (serverTripCount === 1) {
      serverLoaderShownAt = Date.now();
      if (serverLoaderHideTimer) {
        window.clearTimeout(serverLoaderHideTimer);
        serverLoaderHideTimer = null;
      }
      (((__oc8 = refs.shell) === null || __oc8 === void 0 ? void 0 : __oc8.classList.add("is-server-loading")));
      (((__oc9 = refs.serverLoader) === null || __oc9 === void 0 ? void 0 : __oc9.classList.remove("hidden")));
      (((__oc10 = refs.serverLoader) === null || __oc10 === void 0 ? void 0 : __oc10.setAttribute("aria-hidden", "false")));
    }

    let ended = false;
    return () => {
      if (ended) return;
      ended = true;
      serverTripCount = Math.max(0, serverTripCount - 1);
      if (serverTripCount > 0) return;

      const elapsed = Date.now() - serverLoaderShownAt;
      const delay = Math.max(0, 420 - elapsed);
      serverLoaderHideTimer = window.setTimeout(() => { var __oc11, __oc12, __oc13;
        if (serverTripCount > 0) return;
        (((__oc11 = refs.serverLoader) === null || __oc11 === void 0 ? void 0 : __oc11.classList.add("hidden")));
        (((__oc12 = refs.serverLoader) === null || __oc12 === void 0 ? void 0 : __oc12.setAttribute("aria-hidden", "true")));
        (((__oc13 = refs.shell) === null || __oc13 === void 0 ? void 0 : __oc13.classList.remove("is-server-loading")));
        serverLoaderHideTimer = null;
      }, delay);
    };
  }

  async function withServerTrip(task) {
    const endServerTrip = beginServerTrip();
    try {
      return await task();
    } finally {
      endServerTrip();
    }
  }

  async function fetchWithTimeout(url, options = {}, timeoutMs = RANK_REQUEST_TIMEOUT_MS) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, { ...options, signal: controller.signal });
    } finally {
      window.clearTimeout(timer);
    }
  }

  function withTimeout(promise, timeoutMs, message) {
    let timer = null;
    const timeout = new Promise((_, reject) => {
      timer = window.setTimeout(() => reject(new Error(message)), timeoutMs);
    });
    return Promise.race([promise, timeout]).finally(() => {
      if (timer) window.clearTimeout(timer);
    });
  }

  async function loadTextures() {
    const effectEntries = Object.entries(EFFECT_ASSETS);
    const loadTexture = async (url, fallbackFactory = null) => {
      const preferred = imageAsset(url);
      try {
        return await PIXI.Assets.load(preferred);
      } catch (error) {
        try {
          if (preferred !== url) {
            try {
              return await PIXI.Assets.load(url);
            } catch (_err) {
              return await PIXI.Assets.load(retryAssetUrl(url));
            }
          }
          return await PIXI.Assets.load(retryAssetUrl(url));
        } catch (fallbackError) {
          if (fallbackFactory) return fallbackFactory(fallbackError);
          console.warn("[jelly-pang] texture load failed:", url, fallbackError);
          return null;
        }
      }
    };
    const [jellyTextures, loadedEffects] = await Promise.all([
      Promise.all(JELLY_ASSETS.map((url, rank) => loadTexture(url, () => createFallbackJellyTexture(rank)))),
      Promise.all(effectEntries.map(async ([key, url]) => [key, await loadTexture(url)])),
    ]);
    textures = jellyTextures;
    effectTextures = Object.fromEntries(loadedEffects);
  }

  function bindInput() {
    window.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        if (!refs.rankModal.classList.contains("hidden")) {
          event.preventDefault();
          hideRanks();
          return;
        }
      }
      const map = {
        ArrowLeft: "left",
        ArrowRight: "right",
        ArrowUp: "up",
        ArrowDown: "down",
        a: "left",
        d: "right",
        w: "up",
        s: "down",
      };
      const targetEl = event.target || document.activeElement;
      if (targetEl && (targetEl.tagName === "INPUT" || targetEl.tagName === "TEXTAREA" || targetEl.tagName === "SELECT" || targetEl.isContentEditable)) {
        return;
      }
      const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      const dir = map[key];
      if (!dir) return;
      event.preventDefault();
      move(dir);
    }, { passive: false });

    appCanvas.addEventListener("pointerdown", (event) => {
      if (event.pointerType === "mouse" && event.button !== 0) return;
      resumeAudio();
      activePointerId = event.pointerId;
      pointerStart = { x: event.clientX, y: event.clientY };
      try { appCanvas.setPointerCapture(event.pointerId); } catch (_err) {}
    }, { passive: true });

    appCanvas.addEventListener("pointerup", (event) => {
      if (!pointerStart) return;
      if (activePointerId !== null && event.pointerId !== activePointerId) return;
      const dx = event.clientX - pointerStart.x;
      const dy = event.clientY - pointerStart.y;
      pointerStart = null;
      activePointerId = null;
      try { appCanvas.releasePointerCapture(event.pointerId); } catch (_err) {}
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 28) return;
      move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"));
    }, { passive: true });

    appCanvas.addEventListener("pointercancel", (event) => {
      if (activePointerId !== null && event.pointerId !== activePointerId) return;
      pointerStart = null;
      activePointerId = null;
    });

    appCanvas.addEventListener("contextmenu", (event) => event.preventDefault());

    document.querySelectorAll("[data-dir]").forEach((button) => {
      let skipNextClick = false;
      button.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        skipNextClick = true;
        move(button.dataset.dir);
        window.setTimeout(() => {
          skipNextClick = false;
        }, 900);
      });
      button.addEventListener("click", (event) => {
        if (skipNextClick) {
          skipNextClick = false;
          event.preventDefault();
          return;
        }
        move(button.dataset.dir);
      });
    });

    refs.playGame.addEventListener("click", () => {
      if (hasActiveGame) resumeGame();
      else startGame();
    });
    refs.newGame.addEventListener("click", () => {
      if (!window.confirm(t("confirm.newGame"))) return;
      startGame();
    });
    refs.homeGame.addEventListener("click", () => showTitle());
    refs.soundToggle.addEventListener("click", () => toggleSound());
    refs.rankOpen.addEventListener("click", () => openRanks());
    refs.rankClose.addEventListener("click", () => hideRanks());
    refs.tryAgain.addEventListener("click", () => { if (!loadErrorActive) startGame(); });
    refs.backToTitle.addEventListener("click", () => showTitle());
    refs.keepPlaying.addEventListener("click", () => {
      keepPlaying = true;
      hideModal();
    });
    refs.submitRank.addEventListener("click", () => submitRank());
    refs.skipRank.addEventListener("click", () => {
      if (rankSubmitInFlight) return;
      completeRankSubmit(t("rank.skipped"), "");
    });

    window.addEventListener("blur", () => {
      pointerStart = null;
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        pointerStart = null;
        Object.values(soundPools).flat().forEach((audio) => {
          try { audio.pause(); } catch (_err) {}
        });
        if (audioCtx && audioCtx.state === "running" && typeof audioCtx.suspend === "function") {
          audioCtx.suspend().catch(() => {});
        }
      } else if (soundEnabled && audioCtx && audioCtx.state === "suspended" && typeof audioCtx.resume === "function") {
        audioCtx.resume().catch(() => {});
      }
    });
    window.addEventListener("pagehide", () => {
      Object.values(soundPools).flat().forEach((audio) => {
        try { audio.pause(); } catch (_err) {}
      });
      if (audioCtx && audioCtx.state === "running" && typeof audioCtx.suspend === "function") {
        audioCtx.suspend().catch(() => {});
      }
    });
  }

  function abandonPendingMove() {
    moveToken += 1;
    const timeline = moveTimeline;
    moveTimeline = null;
    if (!timeline) return;
    timeline.eventCallback("onComplete", null);
    timeline.kill();
  }

  async function newGame() {
    abandonPendingMove();
    locked = true;
    won = false;
    keepPlaying = false;
    score = 0;
    grid = emptyGrid();
    nextTileId = 1;
    visuals.forEach((visual) => destroyPixiObject(visual.container));
    visuals.clear();
    destroyLayerChildren(tileLayer);
    destroyLayerChildren(fxBackLayer);
    destroyLayerChildren(fxLayer);
    gsap.killTweensOf(app.stage.position);
    app.stage.position.set(0, 0);
    hideModal();
    hideRanks();
    resetRankSubmit();
    updateScore(0, true);

    const firstRun = readStorage(STORAGE.guide) !== "1";
    const session = await ranking.startSession();
    if (Array.isArray(((session === null || session === void 0 ? void 0 : session.tiles))) && session.tiles.length > 0) {
      session.tiles.forEach((tile) => {
        if (Number.isInteger(((tile === null || tile === void 0 ? void 0 : tile.row))) && Number.isInteger(((tile === null || tile === void 0 ? void 0 : tile.col))) && Number.isInteger(((tile === null || tile === void 0 ? void 0 : tile.rank)))) {
          placeTile(makeTile(tile.rank, tile.row, tile.col), true);
        }
      });
      if (firstRun) showGuide();
      else hideGuide();
    } else if (firstRun) {
      placeTile(makeTile(0, 2, 1), true);
      placeTile(makeTile(0, 2, 2), true);
      showGuide();
    } else {
      spawnRandomTile(true);
      spawnRandomTile(true);
      hideGuide();
    }
    hasActiveGame = true;
    locked = false;
    announceGameState(t("announce.newGame"));
    focusGameBoard();
  }

  function emptyGrid() {
    return Array.from({ length: SIZE }, () => Array.from({ length: SIZE }, () => null));
  }

  function makeTile(rank, row, col) {
    return { id: nextTileId++, rank, row, col };
  }

  function placeTile(tile, animate = false) {
    grid[tile.row][tile.col] = tile;
    createTileVisual(tile, animate);
    return tile;
  }

  function spawnRandomTile(animate = true) {
    const cells = emptyCells();
    if (!cells.length) return null;
    const spot = cells[Math.floor(Math.random() * cells.length)];
    const rank = Math.random() < 0.9 ? 0 : 1;
    return placeTile(makeTile(rank, spot.row, spot.col), animate);
  }

  function spawnNextTile(animate = true) {
    const spawned = ranking.nextSpawn(emptyCells());
    if (spawned && Number.isInteger(spawned.row) && Number.isInteger(spawned.col) && Number.isInteger(spawned.rank)) {
      return placeTile(makeTile(spawned.rank, spawned.row, spawned.col), animate);
    }
    return spawnRandomTile(animate);
  }

  function emptyCells() {
    const cells = [];
    for (let row = 0; row < SIZE; row++) {
      for (let col = 0; col < SIZE; col++) {
        if (!grid[row][col]) cells.push({ row, col });
      }
    }
    return cells;
  }

  function killPixiTweens(target) {
    if (!target || !window.gsap) return;
    gsap.killTweensOf(target);
    ["position", "scale", "skew", "pivot"].forEach((prop) => {
      if (target[prop]) gsap.killTweensOf(target[prop]);
    });
    if (Array.isArray(target.children)) {
      target.children.forEach((child) => killPixiTweens(child));
    }
  }

  function destroyPixiObject(target) {
    if (!target || target.destroyed) return;
    const beforeDestroy = target.__beforeDestroy;
    target.__beforeDestroy = null;
    if (typeof beforeDestroy === "function") beforeDestroy();
    killPixiTweens(target);
    target.destroy({ children: true });
  }

  function destroyLayerChildren(layer) {
    if (!layer) return;
    layer.removeChildren().forEach((child) => destroyPixiObject(child));
  }

  function addFxChild(child, behindTiles = false) {
    child.__fxCreatedAt = performance.now();
    (behindTiles ? fxBackLayer : fxLayer).addChild(child);
    trimFxLayers();
    return child;
  }

  function trimFxLayers() {
    if (!fxLayer || !fxBackLayer) return;
    const total = fxLayer.children.length + fxBackLayer.children.length;
    if (total <= MAX_FX_CHILDREN) return;
    const overflow = total - MAX_FX_CHILDREN;
    for (let i = 0; i < overflow; i++) {
      const front = fxLayer.children[0];
      const back = fxBackLayer.children[0];
      const oldest = !front
        ? back
        : !back
          ? front
          : front.__fxCreatedAt <= back.__fxCreatedAt ? front : back;
      destroyPixiObject(oldest);
    }
  }

  function createFxSprite(type, x, y, {
    scale = 1,
    alpha = 1,
    rotation = 0,
    behindTiles = false,
  } = {}) {
    const texture = effectTextures[type];
    if (!texture) return null;
    const sprite = new PIXI.Sprite(texture);
    sprite.anchor.set(0.5);
    sprite.x = x;
    sprite.y = y;
    sprite.alpha = alpha;
    sprite.rotation = rotation;
    sprite.scale.set(scale);
    addFxChild(sprite, behindTiles);
    return sprite;
  }

  function drawJellyBridgeShape(graphics, halfDistance, endRadius, neckRadius, color, alpha) {
    graphics.beginFill(color, alpha);
    if (halfDistance < endRadius * 0.55) {
      graphics.drawEllipse(0, 0, endRadius, neckRadius);
    } else {
      graphics.moveTo(-halfDistance, -endRadius);
      graphics.bezierCurveTo(-halfDistance * 0.58, -endRadius, -halfDistance * 0.4, -neckRadius, 0, -neckRadius);
      graphics.bezierCurveTo(halfDistance * 0.4, -neckRadius, halfDistance * 0.58, -endRadius, halfDistance, -endRadius);
      graphics.lineTo(halfDistance, endRadius);
      graphics.bezierCurveTo(halfDistance * 0.58, endRadius, halfDistance * 0.4, neckRadius, 0, neckRadius);
      graphics.bezierCurveTo(-halfDistance * 0.4, neckRadius, -halfDistance * 0.58, endRadius, -halfDistance, endRadius);
      graphics.closePath();
    }
    graphics.endFill();
  }

  function createJellyBridge(sourceVisuals, nextVisual, horizontal) {
    if (PREFERS_REDUCED_MOTION || sourceVisuals.length !== 2 || !nextVisual || !((app === null || app === void 0 ? void 0 : app.ticker))) return null;

    const bridge = new PIXI.Container();
    const body = new PIXI.Graphics();
    const colorCore = new PIXI.Graphics();
    const highlight = new PIXI.Graphics();
    bridge.addChild(body, colorCore, highlight);
    bridge.alpha = 0;
    bridge.visible = false;
    bridge.blendMode = "normal";
    bridge.__jellyBridge = true;
    addFxChild(bridge, true);

    const sourceColor = RANK_COLORS[sourceVisuals[0].tile.rank % RANK_COLORS.length];
    const nextColor = RANK_COLORS[nextVisual.tile.rank % RANK_COLORS.length];
    const maxDistance = BOARD.cell * 1.65;
    const fullDistance = BOARD.cell * 0.18;
    let lastAngle = horizontal ? 0 : Math.PI * 0.5;
    let stopped = false;

    const stopTicker = () => { var __oc14;
      if (stopped) return;
      stopped = true;
      (((__oc14 = app === null || app === void 0 ? void 0 : app.ticker) === null || __oc14 === void 0 ? void 0 : __oc14.remove(update)));
    };

    const destroy = () => {
      stopTicker();
      if (!bridge.destroyed) {
        bridge.__beforeDestroy = null;
        destroyPixiObject(bridge);
      }
    };

    function update() {
      const [first, second] = sourceVisuals;
      if (
        bridge.destroyed
        || first.container.destroyed
        || second.container.destroyed
        || nextVisual.container.destroyed
      ) {
        destroy();
        return;
      }

      const dx = second.container.x - first.container.x;
      const dy = second.container.y - first.container.y;
      const distance = Math.hypot(dx, dy);
      if (distance > 1) lastAngle = Math.atan2(dy, dx);

      const proximity = Math.max(0, Math.min(1, (maxDistance - distance) / (maxDistance - fullDistance)));
      if (proximity <= 0) {
        bridge.visible = false;
        return;
      }

      const sourceAlpha = (first.container.alpha + second.container.alpha) * 0.5;
      const nextAlpha = nextVisual.container.alpha;
      const halfDistance = Math.max(BOARD.cell * 0.025, distance * 0.5);
      const endRadius = BOARD.cell * (0.17 + proximity * 0.1);
      const neckRadius = BOARD.cell * (0.028 + Math.pow(proximity, 0.72) * 0.16);

      bridge.visible = true;
      bridge.x = (first.container.x + second.container.x) * 0.5;
      bridge.y = (first.container.y + second.container.y) * 0.5 + BOARD.cell * 0.055;
      bridge.rotation = lastAngle;
      bridge.alpha = proximity * Math.min(1, 0.18 + sourceAlpha * 0.72 + nextAlpha * 0.28);

      body.clear();
      drawJellyBridgeShape(body, halfDistance, endRadius, neckRadius, sourceColor, 0.76);

      colorCore.clear();
      drawJellyBridgeShape(
        colorCore,
        Math.max(BOARD.cell * 0.02, halfDistance * 0.93),
        endRadius * 0.74,
        neckRadius * 0.68,
        nextColor,
        0.16 + nextAlpha * 0.68
      );

      highlight.clear();
      const highlightHalf = Math.max(endRadius * 0.28, halfDistance * 0.66);
      highlight.moveTo(-highlightHalf, -neckRadius * 0.42);
      highlight.bezierCurveTo(
        -highlightHalf * 0.45,
        -endRadius * 0.58,
        highlightHalf * 0.45,
        -endRadius * 0.46,
        highlightHalf,
        -neckRadius * 0.34
      );
      highlight.stroke({ width: Math.max(2, BOARD.cell * 0.018), color: 0xffffff, alpha: 0.42 + proximity * 0.2 });
    }

    bridge.__beforeDestroy = stopTicker;
    app.ticker.add(update);
    update();
    return { bridge, destroy };
  }

  function drawMergeHeart(graphics, size, color, alpha = 1) {
    graphics.beginFill(color, alpha);
    graphics.moveTo(0, size * 0.52);
    graphics.bezierCurveTo(-size * 0.14, size * 0.35, -size * 0.52, size * 0.12, -size * 0.52, -size * 0.18);
    graphics.bezierCurveTo(-size * 0.52, -size * 0.5, -size * 0.14, -size * 0.62, 0, -size * 0.31);
    graphics.bezierCurveTo(size * 0.14, -size * 0.62, size * 0.52, -size * 0.5, size * 0.52, -size * 0.18);
    graphics.bezierCurveTo(size * 0.52, size * 0.12, size * 0.14, size * 0.35, 0, size * 0.52);
    graphics.closePath();
    graphics.endFill();
  }

  function createJellyContactMoment(x, y, color, horizontal) {
    if (PREFERS_REDUCED_MOTION) return;

    const effect = new PIXI.Container();
    effect.x = x;
    effect.y = y + BOARD.cell * 0.055;
    effect.alpha = 0;
    effect.scale.set(0.34);
    effect.__jellyContact = true;

    const glow = new PIXI.Graphics();
    glow.beginFill(color, 0.18);
    glow.drawCircle(0, 0, BOARD.cell * 0.36);
    glow.endFill();
    glow.beginFill(0xfff1a8, 0.42);
    glow.drawCircle(0, 0, BOARD.cell * 0.21);
    glow.endFill();
    glow.beginFill(0xffffff, 0.92);
    glow.drawCircle(0, 0, BOARD.cell * 0.1);
    glow.endFill();
    glow.blendMode = "add";

    const heart = new PIXI.Graphics();
    drawMergeHeart(heart, BOARD.cell * 0.2, 0xffffff, 0.96);
    heart.rotation = horizontal ? -0.03 : 0.03;
    heart.scale.set(0.54);

    const heartCore = new PIXI.Graphics();
    drawMergeHeart(heartCore, BOARD.cell * 0.13, 0xfff0a6, 0.88);
    heartCore.y = BOARD.cell * 0.005;
    heartCore.scale.set(0.48);

    effect.addChild(glow, heart, heartCore);

    const dropletCount = IS_TOUCH_DEVICE ? 3 : 5;
    for (let index = 0; index < dropletCount; index++) {
      const droplet = new PIXI.Graphics();
      const size = BOARD.cell * (0.026 + (index % 2) * 0.012);
      droplet.beginFill(index % 2 === 0 ? color : 0xfff1a8, 0.9);
      droplet.drawEllipse(0, 0, size * 0.68, size);
      droplet.endFill();
      droplet.beginFill(0xffffff, 0.66);
      droplet.drawCircle(-size * 0.16, -size * 0.25, size * 0.14);
      droplet.endFill();
      droplet.alpha = 0;
      droplet.scale.set(0.3);
      effect.addChild(droplet);

      const side = index % 2 === 0 ? -1 : 1;
      const spread = (index - (dropletCount - 1) * 0.5) * 0.15;
      const angle = horizontal
        ? (side < 0 ? -Math.PI * 0.5 : Math.PI * 0.5) + spread
        : (side < 0 ? Math.PI : 0) + spread;
      const travel = BOARD.cell * (0.35 + (index % 3) * 0.1);
      gsap.to(droplet, { alpha: 0.92, duration: 0.07, delay: 0.035 + index * 0.012, ease: "sine.out" });
      gsap.to(droplet.scale, { x: 1, y: 1.24, duration: 0.14, delay: 0.035 + index * 0.012, ease: "back.out(2)" });
      gsap.to(droplet, {
        x: Math.cos(angle) * travel,
        y: Math.sin(angle) * travel,
        alpha: 0,
        rotation: angle + Math.PI * 0.5,
        duration: 0.32,
        delay: 0.055 + index * 0.01,
        ease: "power2.out",
      });
    }

    addFxChild(effect);
    gsap.to(effect, { alpha: 1, duration: 0.065, ease: "power3.out" });
    gsap.to(effect.scale, { x: 1, y: 1, duration: 0.18, ease: "back.out(2.6)" });
    gsap.to(heart.scale, { x: 1.08, y: 1.08, duration: 0.15, ease: "back.out(3)" });
    gsap.to(heartCore.scale, { x: 1, y: 1, duration: 0.17, delay: 0.02, ease: "back.out(2.4)" });
    gsap.to(effect, {
      alpha: 0,
      duration: 0.22,
      delay: 0.15,
      ease: "sine.in",
      onComplete: () => destroyPixiObject(effect),
    });
  }

  function move(dir) {
    if (!refs.titleScreen.classList.contains("hidden")) return;
    if (serverTripCount > 0) return;
    resumeAudio();
    if (locked || !refs.modal.classList.contains("hidden") || !refs.rankModal.classList.contains("hidden")) return;

    const result = buildMove(dir);
    if (!result.changed) {
      shakeBoard(0.34);
      playSound("bump");
      playHaptic("bump");
      announceGameState(t("announce.blocked"));
      return;
    }

    hideGuide(true);
    locked = true;
    ranking.recordMove(dir);
    applyMoveState(result);
    animateMove(result);
  }

  function buildMove(dir) {
    const lines = getLines(dir);
    const newGrid = emptyGrid();
    const moves = [];
    const merges = [];
    let scoreGain = 0;
    let changed = false;

    lines.forEach((line) => {
      const tiles = line.map(({ row, col }) => grid[row][col]).filter(Boolean);
      let targetIndex = 0;

      for (let index = 0; index < tiles.length; index++) {
        const tile = tiles[index];
        const next = tiles[index + 1];
        const target = line[targetIndex];

        if (next && next.rank === tile.rank) {
          const merged = makeTile(tile.rank + 1, target.row, target.col);
          newGrid[target.row][target.col] = merged;
          merges.push({ tile: merged, from: [tile.id, next.id], value: tileValue(merged.rank) });
          scoreGain += tileValue(merged.rank);
          moves.push({ id: tile.id, from: { row: tile.row, col: tile.col }, to: target, remove: true });
          moves.push({ id: next.id, from: { row: next.row, col: next.col }, to: target, remove: true });
          changed = true;
          index++;
          targetIndex++;
        } else {
          newGrid[target.row][target.col] = tile;
          moves.push({ id: tile.id, from: { row: tile.row, col: tile.col }, to: target, remove: false });
          if (tile.row !== target.row || tile.col !== target.col) changed = true;
          targetIndex++;
        }
      }
    });

    return { changed, grid: newGrid, moves, merges, scoreGain };
  }

  function getLines(dir) {
    const lines = [];
    if (dir === "left" || dir === "right") {
      for (let row = 0; row < SIZE; row++) {
        const line = [];
        for (let i = 0; i < SIZE; i++) {
          const col = dir === "left" ? i : SIZE - 1 - i;
          line.push({ row, col });
        }
        lines.push(line);
      }
    } else {
      for (let col = 0; col < SIZE; col++) {
        const line = [];
        for (let i = 0; i < SIZE; i++) {
          const row = dir === "up" ? i : SIZE - 1 - i;
          line.push({ row, col });
        }
        lines.push(line);
      }
    }
    return lines;
  }

  function applyMoveState(result) {
    grid = result.grid;
    result.moves.forEach((moveItem) => { var __oc15;
      if (moveItem.remove) return;
      const tile = (((__oc15 = visuals.get(moveItem.id)) === null || __oc15 === void 0 ? void 0 : __oc15.tile));
      if (!tile) return;
      tile.row = moveItem.to.row;
      tile.col = moveItem.to.col;
    });
  }

  function animateMove(result) {
    const moveById = new Map(result.moves.map((moveItem) => [moveItem.id, moveItem]));
    const mergeAxisById = new Map();
    const mergeContactById = new Map();
    const preparedMerges = new Map();

    result.merges.forEach((merge) => {
      const sourceMoves = merge.from.map((id) => moveById.get(id)).filter(Boolean);
      const horizontal = sourceMoves.some((moveItem) => moveItem.from.col !== moveItem.to.col);
      merge.from.forEach((id) => mergeAxisById.set(id, horizontal));
      const contactPoint = cellCenter(merge.tile.row, merge.tile.col);
      const contactOffset = PREFERS_REDUCED_MOTION ? 0 : BOARD.cell * 0.34;
      const orderedSources = [...sourceMoves].sort((first, second) => (
        horizontal
          ? first.from.col - second.from.col
          : first.from.row - second.from.row
      ));
      orderedSources.forEach((moveItem, index) => {
        const side = index === 0 ? -1 : 1;
        mergeContactById.set(moveItem.id, {
          x: contactPoint.x + (horizontal ? side * contactOffset : 0),
          y: contactPoint.y + (horizontal ? 0 : side * contactOffset),
        });
      });

      const visual = createTileVisual(merge.tile, false, true);
      if (!visual) return;
      visual.mergeMorphPrepared = true;
      visual.container.alpha = 0;
      visual.container.rotation = horizontal ? -0.04 : 0.04;
      visual.container.scale.set(horizontal ? 0.16 : 0.88, horizontal ? 0.88 : 0.16);
      visual.sprite.alpha = 0.18;
      visual.badge.alpha = 0;
      visual.shine.alpha = 0;
      visual.aura.alpha = 0.7;
      const sourceVisuals = merge.from.map((id) => visuals.get(id)).filter(Boolean);
      visual.mergeBridge = createJellyBridge(sourceVisuals, visual, horizontal);
      preparedMerges.set(merge.tile.id, { visual, horizontal, contactPoint });
    });

    const slideDuration = MOVE_TIMING.slide;
    const blendDuration = MOVE_TIMING.mergeBlend;
    const mergeStart = slideDuration + (PREFERS_REDUCED_MOTION ? 0 : 0.025);
    const formationStart = mergeStart + (PREFERS_REDUCED_MOTION ? 0 : blendDuration * 0.08);
    const token = ++moveToken;
    const highestMergeRank = result.merges.reduce((max, merge) => Math.max(max, merge.tile.rank), 0);
    if (result.merges.length === 0) {
      playSound("slide");
    }
    if (moveTimeline) {
      moveTimeline.eventCallback("onComplete", null);
      moveTimeline.kill();
    }
    const tl = gsap.timeline({
      defaults: { duration: slideDuration, ease: "power3.out" },
      onComplete: () => {
        finishMove(result, token);
      },
    });
    moveTimeline = tl;
    if (result.merges.length > 0) {
      const mergeType = result.merges.length > 1 ? "mergeCombo" : "merge";
      const mergeRate = Math.min(1.45, Math.pow(2, Math.min(Math.max(0, highestMergeRank - 1), 10) * 0.5 / 12));
      tl.call(() => {
        if (token !== moveToken) return;
        playSound(mergeType, { playbackRate: mergeRate });
        playHaptic(mergeType);
      }, null, Math.max(0, slideDuration - 0.01));
    }

    result.moves.forEach((moveItem) => { var __oc16;
      const visual = visuals.get(moveItem.id);
      if (!visual) return;
      gsap.killTweensOf(visual.container);
      gsap.killTweensOf(visual.container.scale);
      visual.container.alpha = 1;
      visual.container.rotation = 0;
      visual.container.scale.set(1);
      const pos = cellCenter(moveItem.to.row, moveItem.to.col);
      const contactPos = mergeContactById.get(moveItem.id) || pos;
      tl.to(visual.container, { x: contactPos.x, y: contactPos.y, duration: slideDuration }, 0);
      if (moveItem.remove) {
        const horizontal = (((__oc16 = mergeAxisById.get(moveItem.id)) !== null && __oc16 !== void 0 ? __oc16 : true));
        if (PREFERS_REDUCED_MOTION) {
          tl.to(visual.container, { alpha: 0.18, duration: blendDuration, ease: "sine.inOut" }, mergeStart);
          tl.to(visual.container.scale, { x: 0.88, y: 0.88, duration: blendDuration, ease: "sine.inOut" }, mergeStart);
        } else {
          tl.to(visual.container.scale, {
            x: horizontal ? 0.86 : 1.08,
            y: horizontal ? 1.08 : 0.86,
            duration: 0.085,
            ease: "sine.out",
          }, Math.max(0.06, slideDuration - 0.08));
          tl.to(visual.container.scale, {
            x: horizontal ? 0.7 : 1.14,
            y: horizontal ? 1.14 : 0.7,
            duration: 0.085,
            ease: "sine.inOut",
          }, mergeStart);
          tl.to(visual.container, {
            x: pos.x,
            y: pos.y,
            duration: blendDuration * 0.72,
            ease: "power2.in",
          }, mergeStart);
          tl.to(visual.container.scale, {
            x: horizontal ? 0.08 : 0.72,
            y: horizontal ? 0.72 : 0.08,
            duration: blendDuration * 0.7,
            ease: "power2.in",
          }, mergeStart + blendDuration * 0.24);
          tl.to(visual.container, {
            alpha: 0,
            rotation: horizontal ? 0.045 : -0.045,
            duration: blendDuration * 0.76,
            ease: "sine.in",
          }, mergeStart + blendDuration * 0.2);
          if (visual.badge) {
            tl.to(visual.badge, { alpha: 0, duration: 0.085, ease: "sine.in" }, mergeStart);
          }
        }
      }
    });

    preparedMerges.forEach(({ visual, horizontal, contactPoint }) => {
      const formedX = PREFERS_REDUCED_MOTION ? 0.94 : horizontal ? 0.62 : 1.1;
      const formedY = PREFERS_REDUCED_MOTION ? 0.94 : horizontal ? 1.1 : 0.62;
      if (!PREFERS_REDUCED_MOTION) {
        tl.call(
          () => createJellyContactMoment(contactPoint.x, contactPoint.y, RANK_COLORS[visual.tile.rank % RANK_COLORS.length], horizontal),
          null,
          Math.max(0, slideDuration - 0.01)
        );
      }
      tl.to(visual.container, {
        alpha: PREFERS_REDUCED_MOTION ? 1 : 0.94,
        rotation: 0,
        duration: blendDuration,
        ease: "sine.inOut",
      }, formationStart);
      tl.to(visual.container.scale, {
        x: formedX,
        y: formedY,
        duration: blendDuration,
        ease: PREFERS_REDUCED_MOTION ? "sine.inOut" : "back.out(1.35)",
      }, formationStart);
      tl.to(visual.sprite, { alpha: 1, duration: blendDuration * 0.82, ease: "sine.inOut" }, formationStart);
      tl.to(visual.shine, { alpha: 0.45, duration: blendDuration * 0.6, ease: "sine.out" }, formationStart + blendDuration * 0.32);
      tl.to(visual.badge, { alpha: 1, duration: blendDuration * 0.48, ease: "sine.out" }, formationStart + blendDuration * 0.52);
      tl.to(visual.aura, { alpha: 0.22, duration: blendDuration, ease: "sine.out" }, formationStart);
    });
  }

  function finishMove(result, token) {
    if (token !== moveToken) return;
    moveTimeline = null;
    const mergeCount = result.merges.length;
    const orderedMerges = [...result.merges].sort((a, b) => a.tile.rank - b.tile.rank);
    const highestRank = orderedMerges.reduce((max, merge) => Math.max(max, merge.tile.rank), 0);
    const impactPositions = [];

    orderedMerges.forEach((merge, mergeIndex) => { var __oc17;
      const preparedVisual = visuals.get(merge.tile.id);
      (((__oc17 = preparedVisual === null || preparedVisual === void 0 ? void 0 : preparedVisual.mergeBridge) === null || __oc17 === void 0 ? void 0 : __oc17.destroy()));
      if (preparedVisual) preparedVisual.mergeBridge = null;

      merge.from.forEach((id) => {
        const visual = visuals.get(id);
        if (!visual) return;
        destroyPixiObject(visual.container);
        visuals.delete(id);
      });

      const continuedFromMorph = Boolean(((preparedVisual === null || preparedVisual === void 0 ? void 0 : preparedVisual.mergeMorphPrepared)));
      if (!preparedVisual) createTileVisual(merge.tile, false, true);
      const pos = cellCenter(merge.tile.row, merge.tile.col);
      const delay = Math.min(0.09, mergeIndex * 0.03);
      const isHeroMerge = mergeIndex === orderedMerges.length - 1;
      impactPositions.push(pos);
      createMergeWow(pos.x, pos.y, merge.tile.rank, merge.tile.id, {
        delay,
        mergeCount,
        isHeroMerge,
        continuedFromMorph,
      });
      floatText(
        `+${formatScore(merge.value)}`,
        pos.x,
        pos.y - BOARD.cell * 0.68,
        RANK_COLORS[merge.tile.rank % RANK_COLORS.length],
        delay + 0.1
      );
    });

    if (mergeCount > 0) {
      const sceneIntensity = getMergeIntensity(highestRank, mergeCount);
      pulseStageFrame(sceneIntensity);
      kickMergeScene(sceneIntensity, mergeCount);
      createSceneFlash(sceneIntensity, mergeCount);
      if (mergeCount > 1) createComboCallout(impactPositions, mergeCount, highestRank);
    }

    if (result.scoreGain > 0) {
      updateScore(score + result.scoreGain);
    }

    spawnNextTile(true);

    const crowned = !won && !keepPlaying && hasRank(TARGET_RANK);
    const stuck = !canMove();
    if (crowned) {
      won = true;
      locked = false;
      announceGameState(t("announce.crown"));
      // A crown that fills the last cell has no Keep Playing move. The score form
      // has to open here, or later swipes only bump and the run never submits.
      showModal(
        t("modal.crownEyebrow"),
        t("modal.winTitle"),
        stuck ? t("modal.overCopy") : t("modal.crownCopy"),
        !stuck,
        stuck
      );
      celebrate();
      playSound("win");
      playHaptic("win");
      if (stuck) hasActiveGame = false;
      return;
    }

    if (stuck) {
      locked = false;
      hasActiveGame = false;
      announceGameState(t("announce.gameOver"));
      showModal(t("modal.overEyebrow"), t("modal.overTitle"), t("modal.overCopy"), false, true);
      shakeBoard(0.6);
      playSound("gameover");
      playHaptic("gameover");
      return;
    }

    locked = false;
    announceGameState(result.scoreGain > 0 ? t("announce.score", { score: formatScore(result.scoreGain) }) : t("announce.moved"));
  }

  function announceGameState(message = "") {
    let maxValue = 0;
    const rows = grid.map((row) => row.map((tile) => {
      if (!tile) return t("board.empty");
      const value = tileValue(tile.rank);
      maxValue = Math.max(maxValue, value);
      return String(value);
    }).join(", "));
    const emptyCount = emptyCells().length;
    const summary = t("board.summary", {
      score: formatScore(score),
      best: formatScore(maxValue),
      empty: emptyCount,
    });
    if (refs.gameStatus) refs.gameStatus.textContent = `${message} ${summary}`.trim();
    if (appCanvas) {
      appCanvas.setAttribute("aria-label", t("board.live", {
        rows: rows.join(" / "),
        summary,
      }));
    }
  }

  function canMove() { var __oc18;
    if (emptyCells().length) return true;
    for (let row = 0; row < SIZE; row++) {
      for (let col = 0; col < SIZE; col++) {
        const tile = grid[row][col];
        if (!tile) continue;
        for (const { dr, dc } of Object.values(dirs)) {
          const nr = row + dr;
          const nc = col + dc;
          if (nr < 0 || nr >= SIZE || nc < 0 || nc >= SIZE) continue;
          if ((((__oc18 = grid[nr][nc]) === null || __oc18 === void 0 ? void 0 : __oc18.rank)) === tile.rank) return true;
        }
      }
    }
    return false;
  }

  function hasRank(rank) {
    return grid.some((row) => row.some((tile) => tile && tile.rank >= rank));
  }

  function updateScore(nextScore, instant = false) {
    const previous = score;
    score = nextScore;
    if (score > bestScore) {
      bestScore = score;
      writeStorage(STORAGE.best, bestScore);
      if (refs.best) {
        refs.best.textContent = formatScore(bestScore);
        gsap.fromTo(refs.best, { scale: 1.18 }, { scale: 1, duration: 0.58, ease: "elastic.out(1, 0.34)" });
      }
      if (score > 0) celebrate(16);
    }

    if (scoreTween) {
      scoreTween.kill();
      scoreTween = null;
    }
    if (instant) {
      refs.score.textContent = formatScore(score);
      return;
    }

    const tween = { value: previous };
    scoreTween = gsap.to(tween, {
      value: score,
      duration: 0.36,
      ease: "power2.out",
      onUpdate: () => {
        refs.score.textContent = formatScore(Math.round(tween.value));
      },
      onComplete: () => {
        scoreTween = null;
        refs.score.textContent = formatScore(score);
      },
    });
    gsap.fromTo(refs.score, { scale: 1.15 }, { scale: 1, duration: 0.45, ease: "elastic.out(1, 0.45)" });
  }

  function createTileVisual(tile, animate = false, merged = false) {
    const pos = cellCenter(tile.row, tile.col);
    const container = new PIXI.Container();
    container.x = pos.x;
    container.y = pos.y;
    container.sortableChildren = true;

    const aura = new PIXI.Graphics();
    aura.beginFill(RANK_COLORS[tile.rank % RANK_COLORS.length], 0.16);
    aura.drawRoundedRect(-BOARD.cell * 0.46, -BOARD.cell * 0.44, BOARD.cell * 0.92, BOARD.cell * 0.88, 32);
    aura.endFill();
    aura.alpha = 0;

    const sprite = new PIXI.Sprite(textures[Math.min(tile.rank, textures.length - 1)]);
    sprite.anchor.set(0.5);
    const fit = Math.min((BOARD.cell * 0.98) / sprite.texture.width, (BOARD.cell * 0.98) / sprite.texture.height);
    sprite.scale.set(fit);
    sprite.y = BOARD.cell * 0.06;

    const shine = new PIXI.Graphics();
    shine.beginFill(0xffffff, 0.3);
    shine.drawEllipse(-BOARD.cell * 0.22, -BOARD.cell * 0.27, BOARD.cell * 0.16, BOARD.cell * 0.06);
    shine.endFill();
    shine.rotation = -0.38;
    shine.alpha = 0.45;

    const badge = createValueBadge(tile.rank);

    container.addChild(aura, sprite, shine, badge);
    tileLayer.addChild(container);
    const visual = {
      tile,
      container,
      sprite,
      shine,
      badge,
      aura,
      mergeMorphPrepared: false,
      mergeBridge: null,
    };
    visuals.set(tile.id, visual);

    if (animate) {
      container.alpha = 0;
      const start = merged ? { x: 0.42, y: 1.34 } : { x: 0.35, y: 0.35 };
      container.scale.set(start.x, start.y);
      gsap.to(container, { alpha: 1, duration: 0.08, ease: "sine.out" });
      gsap.to(container.scale, {
        x: 1,
        y: 1,
        duration: merged ? 0.72 : 0.48,
        ease: merged ? "elastic.out(1, 0.38)" : "back.out(2.4)",
      });
      gsap.fromTo(aura, { alpha: merged ? 0.9 : 0.45 }, { alpha: 0, duration: 0.56, ease: "sine.out" });
    }
    return visual;
  }

  function createValueBadge(rank) {
    const value = String(tileValue(rank));
    const fontSize = value.length >= 4 ? 17 : value.length === 3 ? 19 : 22;
    const text = new PIXI.Text(value, {
      fontFamily: "Pretendard, Arial, sans-serif",
      fontSize,
      fontWeight: "950",
      fill: 0x1d2c3f,
      stroke: 0xffffff,
      strokeThickness: 3,
      align: "center",
    });
    text.anchor.set(0.5);
    text.y = -1;

    const width = Math.max(36, text.width + 15);
    const height = 28;
    const badge = new PIXI.Container();
    badge.x = -BOARD.cell * 0.34;
    badge.y = -BOARD.cell * 0.36;

    const shadow = new PIXI.Graphics();
    shadow.beginFill(0x1d2c3f, 0.12);
    shadow.drawRoundedRect(-width / 2 + 1.5, -height / 2 + 2.5, width, height, 12);
    shadow.endFill();

    const bg = new PIXI.Graphics();
    bg.beginFill(0xffffff, 0.92);
    bg.lineStyle(2, RANK_COLORS[rank % RANK_COLORS.length], 0.68);
    bg.drawRoundedRect(-width / 2, -height / 2, width, height, 12);
    bg.endFill();

    badge.addChild(shadow, bg, text);
    return badge;
  }

  function drawBoard() {
    boardLayer.cacheAsBitmap = false;
    boardLayer.removeChildren();

    const shadow = new PIXI.Graphics();
    shadow.beginFill(0x1f2b45, 0.12);
    shadow.drawRoundedRect(BOARD.x + 14, BOARD.y + 18, BOARD.size, BOARD.size, 44);
    shadow.endFill();

    const panel = new PIXI.Graphics();
    panel.roundRect(BOARD.x, BOARD.y, BOARD.size, BOARD.size, 44);
    panel.fill({ color: 0x77b8a9, alpha: 0.38 });
    panel.stroke({ width: 3, color: 0xf5fff8, alpha: 0.7 });

    const glass = new PIXI.Graphics();
    glass.beginFill(0xf9fff5, 0.15);
    glass.drawRoundedRect(BOARD.x + 14, BOARD.y + 12, BOARD.size - 28, BOARD.size * 0.5, 34);
    glass.endFill();

    boardLayer.addChild(shadow, panel, glass);

    for (let row = 0; row < SIZE; row++) {
      for (let col = 0; col < SIZE; col++) {
        const pos = cellTopLeft(row, col);
        const cell = new PIXI.Graphics();
        cell.roundRect(pos.x, pos.y, BOARD.cell, BOARD.cell, 28);
        cell.fill({ color: 0xf5fff8, alpha: 0.60 });
        cell.roundRect(pos.x + 1, pos.y + 1, BOARD.cell - 2, BOARD.cell - 2, 27);
        cell.stroke({ width: 2, color: 0xffffff, alpha: 0.55 });
        boardLayer.addChild(cell);

        const inner = new PIXI.Graphics();
        inner.beginFill(0x468c7a, 0.065);
        inner.drawRoundedRect(pos.x + 11, pos.y + 12, BOARD.cell - 22, BOARD.cell - 24, 22);
        inner.endFill();
        boardLayer.addChild(inner);
      }
    }
    boardLayer.cacheAsBitmap = true;
  }

  function cellTopLeft(row, col) {
    return {
      x: BOARD.x + col * (BOARD.cell + BOARD.gap),
      y: BOARD.y + row * (BOARD.cell + BOARD.gap),
    };
  }

  function cellCenter(row, col) {
    const topLeft = cellTopLeft(row, col);
    return {
      x: topLeft.x + BOARD.cell / 2,
      y: topLeft.y + BOARD.cell / 2,
    };
  }

  function tileValue(rank) {
    return 2 ** (rank + 1);
  }

  function formatScore(value) {
    return new Intl.NumberFormat("en-US").format(value);
  }

  function showGuide() {
    refs.guide.classList.add("is-visible");
  }

  function hideGuide(commit = false) {
    refs.guide.classList.remove("is-visible");
    if (commit) writeStorage(STORAGE.guide, "1");
  }

  function showModal(eyebrow, title, copy, canKeepPlaying, canSubmitRank = false) {
    refs.messageEyebrow.textContent = eyebrow;
    refs.messageTitle.textContent = title;
    refs.messageCopy.textContent = copy;
    if (canSubmitRank && score > 0) {
      resetRankSubmit();
      refs.modalScore.textContent = formatScore(score);
      refs.rankSubmitPanel.classList.remove("hidden");
      hideModalActions();
    } else {
      refs.rankSubmitPanel.classList.add("hidden");
      showDefaultModalActions(canKeepPlaying);
    }
    refs.modal.classList.remove("hidden");
    refs.modal.setAttribute("aria-hidden", "false");
    const card = refs.modal.querySelector(".message-card");
    gsap.fromTo(card, { scale: 0.78, y: 26, opacity: 0 }, { scale: 1, y: 0, opacity: 1, duration: 0.54, ease: "elastic.out(1, 0.42)" });
    window.setTimeout(() => { var __oc19, __oc20;
      const prefersTextFocus = (((__oc20 = (__oc19 = window.matchMedia) === null || __oc19 === void 0 ? void 0 : __oc19.call(window, "(pointer: fine)")) === null || __oc20 === void 0 ? void 0 : __oc20.matches)) === true;
      const target = canSubmitRank && score > 0
        ? prefersTextFocus ? refs.nicknameInput : refs.skipRank
        : canKeepPlaying ? refs.keepPlaying : refs.tryAgain;
      ((target === null || target === void 0 ? void 0 : target.focus({ preventScroll: true })));
    }, 80);
  }

  function hideModal() {
    refs.modal.classList.add("hidden");
    refs.modal.setAttribute("aria-hidden", "true");
    resetModalActions();
  }

  function hideModalActions() {
    refs.messageActions.style.display = "none";
    refs.keepPlaying.style.display = "none";
    refs.tryAgain.style.display = "none";
    refs.backToTitle.hidden = true;
  }

  function showDefaultModalActions(canKeepPlaying) {
    refs.messageActions.style.display = "";
    refs.keepPlaying.style.display = canKeepPlaying ? "" : "none";
    refs.tryAgain.style.display = "";
    refs.backToTitle.hidden = true;
    refs.messageActions.classList.toggle("is-single", !canKeepPlaying);
  }

  function showPostRankAction() {
    refs.messageActions.style.display = "";
    refs.keepPlaying.style.display = "none";
    refs.tryAgain.style.display = "none";
    refs.backToTitle.hidden = false;
    refs.messageActions.classList.add("is-single");
  }

  function resetModalActions() {
    refs.messageActions.style.display = "";
    refs.keepPlaying.style.display = "";
    refs.tryAgain.style.display = "";
    refs.backToTitle.hidden = true;
    refs.messageActions.classList.remove("is-single");
  }

  async function openRanks() {
    resumeAudio();
    playSound("rankOpen");
    refs.rankContent.innerHTML = `<div class="rank-loading">${t("rank.loading")}</div>`;
    refs.rankModal.classList.remove("hidden");
    refs.rankModal.setAttribute("aria-hidden", "false");
    refs.rankClose.focus({ preventScroll: true });
    try {
      const rows = await ranking.fetchTopRanks();
      renderRanks(rows);
    } catch (_err) {
      refs.rankContent.innerHTML = `<div class="rank-error">${t("rank.error")}</div>`;
    }
  }

  function hideRanks() {
    const wasOpen = !refs.rankModal.classList.contains("hidden");
    refs.rankModal.classList.add("hidden");
    refs.rankModal.setAttribute("aria-hidden", "true");
    if (!wasOpen) return;
    const target = refs.titleScreen.classList.contains("hidden") ? refs.homeGame : refs.rankOpen;
    ((target === null || target === void 0 ? void 0 : target.focus({ preventScroll: true })));
  }

  async function submitRank() {
    if (rankSubmitInFlight || score <= 0) return;
    if ((ranking.unsupported || ranking.syncFailed) && ranking.moveSeq <= 0 && !ranking.sessionId) {
      setSubmitStatus(t("rank.failed"), "fail");
      return;
    }
    const name = refs.nicknameInput.value.trim().slice(0, 20);
    if (!name) {
      setSubmitStatus(t("rank.needName"), "fail");
      refs.nicknameInput.focus();
      return;
    }

    rankSubmitInFlight = true;
    setRankSubmitDisabled(true);
    saveNickname(name);
    setSubmitStatus(t("rank.verifying"), "");

    const extra = {
      max_tile: getMaxTileValue(),
      target_reached: hasRank(TARGET_RANK),
    };

    try {
      const result = await withServerTrip(() => ranking.submit(name, score, extra));
      playSound("rankSubmit");
      completeRankSubmit(((result === null || result === void 0 ? void 0 : result.pending)) ? t("rank.pending") : t("rank.submitted", { rank: ((result === null || result === void 0 ? void 0 : result.rank)) ? ` (#${result.rank})` : "" }), "ok");
    } catch (err) {
      const message = ((err === null || err === void 0 ? void 0 : err.message)) === "rank score verification mismatch"
        ? t("rank.mismatch")
        : t("rank.failed");
      setSubmitStatus(message, "fail");
      setRankSubmitDisabled(false);
    } finally {
      rankSubmitInFlight = false;
    }
  }

  function resetRankSubmit() {
    rankSubmitInFlight = false;
    refs.rankSubmitPanel.classList.add("hidden");
    refs.rankSubmitPanel.classList.remove("is-complete");
    refs.modalScore.textContent = formatScore(score);
    refs.nicknameInput.disabled = false;
    refs.submitRank.disabled = false;
    refs.skipRank.disabled = false;
    refs.nicknameInput.value = loadNickname();
    setSubmitStatus("", "");
  }

  function completeRankSubmit(message, type) {
    rankSubmitInFlight = false;
    refs.rankSubmitPanel.classList.add("is-complete");
    refs.nicknameInput.disabled = true;
    refs.submitRank.disabled = true;
    refs.skipRank.disabled = true;
    setSubmitStatus(message, type);
    showPostRankAction();
  }

  function setRankSubmitDisabled(disabled) {
    refs.nicknameInput.disabled = disabled;
    refs.submitRank.disabled = disabled;
    refs.skipRank.disabled = disabled;
  }

  function setSubmitStatus(text, type) {
    refs.submitStatus.textContent = text;
    refs.submitStatus.className = `submit-status${type ? ` ${type}` : ""}`;
  }

  function renderRanks(rows) {
    refs.rankContent.replaceChildren();
    if (!rows || rows.length === 0) {
      refs.rankContent.innerHTML = `<div class="rank-empty">${t("rank.empty")}</div>`;
      return;
    }

    const myName = loadNickname();
    rows.slice(0, RANK_LIMIT).forEach((row, index) => {
      refs.rankContent.appendChild(createRankRow(row, index, myName));
    });
  }

  function createRankRow(row, index, myName) {
    const rank = Number(row.rank || index + 1);
    const item = document.createElement("div");
    item.className = "rank-row";
    if (rank === 1) item.classList.add("top1");
    else if (rank === 2) item.classList.add("top2");
    else if (rank === 3) item.classList.add("top3");
    if (myName && String(row.player_name || "").trim() === myName) item.classList.add("me");

    const pos = document.createElement("div");
    pos.className = "rank-pos";
    pos.textContent = `#${rank}`;

    const name = document.createElement("div");
    name.className = "rank-name";
    name.textContent = row.player_name || t("rank.player");

    const points = document.createElement("div");
    points.className = "rank-score";
    points.textContent = formatScore(Number(row.score || 0));

    item.append(pos, name, points);
    return item;
  }

  function getMaxTileValue() {
    let maxRank = 0;
    grid.forEach((row) => row.forEach((tile) => {
      if (tile) maxRank = Math.max(maxRank, tile.rank);
    }));
    return tileValue(maxRank);
  }

  function loadNickname() {
    try { return localStorage.getItem(STORAGE.nick) || ""; } catch (_err) { return ""; }
  }

  function saveNickname(name) {
    try { localStorage.setItem(STORAGE.nick, name); } catch (_err) {}
  }

  function shakeBoard(duration = 0.42) {
    gsap.killTweensOf(boardLayer);
    gsap.fromTo(boardLayer, { x: -8 }, { x: 0, duration, ease: "elastic.out(1.4, 0.28)" });
    gsap.fromTo(refs.frame, { x: -4 }, { x: 0, duration, ease: "elastic.out(1.2, 0.2)" });
  }

  function pulseButton(button) {
    gsap.fromTo(button, { scale: 0.96 }, { scale: 1, duration: 0.34, ease: "elastic.out(1, 0.35)" });
  }

  function getMergeIntensity(rank, mergeCount) {
    const intensity = 1
      + Math.min(rank, TARGET_RANK) * 0.035
      + Math.min(Math.max(0, mergeCount - 1), 3) * 0.16;
    return Math.min(MERGE_FX_BUDGET.maxIntensity, intensity);
  }

  function createMergeWow(x, y, rank, tileId, {
    delay = 0,
    mergeCount = 1,
    isHeroMerge = true,
    continuedFromMorph = false,
  } = {}) {
    const color = RANK_COLORS[rank % RANK_COLORS.length];
    const nextColor = RANK_COLORS[(rank + 2) % RANK_COLORS.length];
    const intensity = getMergeIntensity(rank, mergeCount);
    const visual = visuals.get(tileId);

    pulseMergeTile(visual, delay, intensity, continuedFromMorph);
    createShockwaves(x, y, color, nextColor, intensity, delay);
    if (PREFERS_REDUCED_MOTION) return;

    createImpactFlash(x, y, color, nextColor, intensity, delay);
    createSpeedLines(x, y, color, nextColor, intensity, delay);
    createMergeParticles(x, y, color, nextColor, intensity, mergeCount, isHeroMerge, delay);
    createSpriteMergeFx(x, y, rank, intensity, delay, isHeroMerge);
    if (isHeroMerge && mergeCount === 1) createImpactWord(x, y, color, delay);
  }

  function createImpactFlash(x, y, color, nextColor, intensity, delay) {
    const flash = new PIXI.Graphics();
    flash.beginFill(nextColor, 0.2);
    flash.drawCircle(0, 0, BOARD.cell * 0.58);
    flash.endFill();
    flash.beginFill(color, 0.42);
    flash.drawCircle(0, 0, BOARD.cell * 0.36);
    flash.endFill();
    flash.beginFill(0xffffff, 0.98);
    flash.drawCircle(0, 0, BOARD.cell * 0.15);
    flash.endFill();
    flash.x = x;
    flash.y = y;
    flash.alpha = 0;
    flash.scale.set(0.08);
    flash.blendMode = "add";
    addFxChild(flash);

    gsap.to(flash, { alpha: 1, duration: 0.075, delay, ease: "power4.out" });
    gsap.to(flash.scale, {
      x: intensity,
      y: intensity,
      duration: 0.24,
      delay,
      ease: "power4.out",
    });
    gsap.to(flash, {
      alpha: 0,
      duration: 0.34,
      delay: delay + 0.12,
      ease: "power2.in",
      onComplete: () => destroyPixiObject(flash),
    });
  }

  function createSpeedLines(x, y, color, nextColor, intensity, delay) {
    const rays = new PIXI.Graphics();
    const rayCount = IS_TOUCH_DEVICE ? 14 : 20;
    for (let i = 0; i < rayCount; i++) {
      const angle = (Math.PI * 2 * i) / rayCount + (Math.random() - 0.5) * 0.12;
      const inner = BOARD.cell * (0.24 + Math.random() * 0.08);
      const outer = BOARD.cell * (0.72 + Math.random() * 0.34);
      const rayColor = i % 4 === 0 ? 0xffffff : i % 2 === 0 ? nextColor : color;
      rays.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner);
      rays.lineTo(Math.cos(angle) * outer, Math.sin(angle) * outer);
      rays.stroke({ width: i % 4 === 0 ? 9 : 5, color: rayColor, alpha: i % 4 === 0 ? 1 : 0.82 });
    }
    rays.x = x;
    rays.y = y;
    rays.alpha = 0;
    rays.rotation = (Math.random() - 0.5) * 0.12;
    rays.scale.set(0.42);
    rays.blendMode = "add";
    addFxChild(rays);

    gsap.to(rays, { alpha: 1, duration: 0.075, delay: delay + 0.025, ease: "sine.out" });
    gsap.to(rays.scale, {
      x: intensity,
      y: intensity,
      duration: 0.46,
      delay: delay + 0.02,
      ease: "power3.out",
    });
    gsap.to(rays, {
      alpha: 0,
      rotation: rays.rotation + 0.08,
      duration: 0.42,
      delay: delay + 0.2,
      ease: "sine.in",
      onComplete: () => destroyPixiObject(rays),
    });
  }

  function createMergeParticles(x, y, color, nextColor, intensity, mergeCount, isHeroMerge, delay) {
    const sharedBudget = Math.floor(MERGE_FX_BUDGET.particlesPerMove / Math.max(1, mergeCount));
    const particleCount = Math.max(
      MERGE_FX_BUDGET.minParticlesPerMerge,
      Math.min(MERGE_FX_BUDGET.maxParticlesPerMerge, sharedBudget + (isHeroMerge ? 2 : 0))
    );
    if (particleCount <= 0) return;

    reserveMergeParticleCapacity(particleCount);
    const burst = new PIXI.Container();
    burst.__mergeParticleCount = particleCount;
    burst.x = x;
    burst.y = y;
    addFxChild(burst);
    const colors = [color, nextColor, 0xfff1a8, 0xffffff];
    let maxLifetime = 0;

    for (let i = 0; i < particleCount; i++) {
      const particle = new PIXI.Graphics();
      const particleColor = colors[i % colors.length];
      const size = BOARD.cell * (0.05 + Math.random() * 0.04);
      const shape = i % 3;

      particle.beginFill(particleColor, 0.98);
      if (shape === 0) {
        particle.drawEllipse(0, 0, size * 0.42, size * 0.72);
      } else if (shape === 1) {
        particle.drawCircle(0, 0, size * 0.55);
      } else {
        particle.moveTo(0, -size * 0.8);
        particle.lineTo(size * 0.48, 0);
        particle.lineTo(0, size * 0.8);
        particle.lineTo(-size * 0.48, 0);
        particle.lineTo(0, -size * 0.8);
      }
      particle.endFill();
      if (shape !== 2) {
        particle.beginFill(0xffffff, 0.7);
        particle.drawCircle(-size * 0.16, -size * 0.24, size * 0.13);
        particle.endFill();
      } else {
        particle.blendMode = "add";
      }

      const angle = (Math.PI * 2 * i) / particleCount + (Math.random() - 0.5) * 0.28;
      const travel = BOARD.cell * (0.68 + Math.random() * 0.5) * intensity;
      const duration = 0.56 + Math.random() * 0.28;
      const particleDelay = delay + 0.045 + Math.random() * 0.055;
      const endX = Math.cos(angle) * travel;
      const endY = Math.sin(angle) * travel + BOARD.cell * (0.08 + Math.random() * 0.18);

      particle.alpha = 0.98;
      particle.rotation = angle + Math.PI * 0.5;
      particle.scale.set(0.18);
      burst.addChild(particle);
      gsap.to(particle, {
        x: endX,
        y: endY,
        alpha: 0,
        rotation: particle.rotation + (Math.random() - 0.5) * 3.2,
        duration,
        delay: particleDelay,
        ease: "power2.out",
      });
      gsap.to(particle.scale, {
        x: 1,
        y: shape === 0 ? 1.28 : 1,
        duration: 0.18,
        delay: particleDelay,
        ease: "back.out(2.4)",
      });
      gsap.to(particle.scale, {
        x: 0.12,
        y: 0.12,
        duration: Math.max(0.24, duration - 0.22),
        delay: particleDelay + 0.22,
        ease: "sine.in",
      });
      maxLifetime = Math.max(maxLifetime, particleDelay + duration);
    }

    gsap.to(burst, {
      alpha: 0.999,
      duration: Math.max(0.1, maxLifetime - delay),
      delay,
      onComplete: () => destroyPixiObject(burst),
    });
  }

  function reserveMergeParticleCapacity(incomingCount) {
    const activeBursts = fxLayer.children.filter((child) => child.__mergeParticleCount > 0);
    let activeCount = activeBursts.reduce((total, child) => total + child.__mergeParticleCount, 0);
    while (activeBursts.length && activeCount + incomingCount > MAX_ACTIVE_MERGE_PARTICLES) {
      const oldest = activeBursts.shift();
      activeCount -= oldest.__mergeParticleCount;
      destroyPixiObject(oldest);
    }
  }

  function createSpriteMergeFx(x, y, rank, intensity, delay, isHeroMerge) {
    const base = BOARD.cell / 512;
    const pop = createFxSprite("mergePop", x, y, {
      scale: base * (isHeroMerge ? 0.46 : 0.34),
      alpha: 0,
      rotation: (Math.random() - 0.5) * 0.18,
      behindTiles: !isHeroMerge,
    });
    if (pop) {
      const targetScale = isHeroMerge
        ? base * (1.62 + intensity * 0.28)
        : base * (1.05 + intensity * 0.2);
      gsap.to(pop, {
        alpha: isHeroMerge ? 0.96 : 0.8,
        duration: 0.085,
        delay: delay + 0.025,
        ease: "sine.out",
      });
      gsap.to(pop.scale, {
        x: targetScale,
        y: targetScale,
        duration: isHeroMerge ? 0.48 : 0.38,
        delay: delay + 0.025,
        ease: "back.out(1.7)",
      });
      gsap.to(pop, {
        alpha: 0,
        rotation: pop.rotation + 0.2,
        duration: isHeroMerge ? 0.46 : 0.34,
        delay: delay + (isHeroMerge ? 0.24 : 0.18),
        ease: "sine.in",
        onComplete: () => destroyPixiObject(pop),
      });
    }

    if (isHeroMerge) {
      const star = createFxSprite("sparkleStar", x, y, {
        scale: base * 0.25,
        alpha: 0,
        rotation: Math.random() * Math.PI,
      });
      if (star) {
        gsap.to(star, { alpha: 1, duration: 0.1, delay: delay + 0.13, ease: "sine.out" });
        gsap.to(star.scale, {
          x: base * (1.12 + intensity * 0.22),
          y: base * (1.12 + intensity * 0.22),
          duration: 0.42,
          delay: delay + 0.13,
          ease: "back.out(2.2)",
        });
        gsap.to(star, {
          alpha: 0,
          rotation: star.rotation + 0.85,
          duration: 0.48,
          delay: delay + 0.4,
          ease: "sine.in",
          onComplete: () => destroyPixiObject(star),
        });
      }

      const drop = createFxSprite("jellyDrop", x + BOARD.cell * 0.06, y + BOARD.cell * 0.08, {
        scale: base * 0.28,
        alpha: 0,
        rotation: (Math.random() - 0.5) * 0.55,
      });
      if (drop) {
        gsap.to(drop, { alpha: 0.86, duration: 0.1, delay: delay + 0.1, ease: "sine.out" });
        gsap.to(drop.scale, {
          x: base * (1.08 + intensity * 0.18),
          y: base * (1.08 + intensity * 0.18),
          duration: 0.5,
          delay: delay + 0.1,
          ease: "back.out(1.7)",
        });
        gsap.to(drop, {
          x: drop.x + BOARD.cell * 0.16,
          y: drop.y + BOARD.cell * 0.2,
          alpha: 0,
          duration: 0.52,
          delay: delay + 0.3,
          ease: "sine.in",
          onComplete: () => destroyPixiObject(drop),
        });
      }
    }

    if (rank >= TARGET_RANK) {
      const crown = createFxSprite("crownBurst", x, y, {
        scale: base * 0.52,
        alpha: 0,
        rotation: 0,
      });
      if (crown) {
        gsap.to(crown, { alpha: 0.95, duration: 0.08, delay: delay + 0.06, ease: "sine.out" });
        gsap.to(crown.scale, {
          x: base * 1.16,
          y: base * 1.16,
          duration: 0.58,
          delay: delay + 0.06,
          ease: "power3.out",
        });
        gsap.to(crown, {
          alpha: 0,
          duration: 0.72,
          delay: delay + 0.2,
          ease: "sine.in",
          onComplete: () => destroyPixiObject(crown),
        });
      }
    }
  }

  function pulseMergeTile(visual, delay, intensity, continuedFromMorph = false) {
    if (!visual) return;
    visual.mergeMorphPrepared = false;
    if (PREFERS_REDUCED_MOTION) {
      if (!continuedFromMorph) visual.container.alpha = 0.8;
      visual.container.rotation = 0;
      if (!continuedFromMorph) visual.container.scale.set(0.94);
      gsap.to(visual.container, { alpha: 1, duration: 0.16, delay, ease: "sine.out" });
      gsap.to(visual.container.scale, { x: 1, y: 1, duration: 0.2, delay, ease: "sine.out" });
      gsap.fromTo(visual.aura, { alpha: 0.48 }, {
        alpha: 0,
        duration: 0.3,
        delay,
        ease: "sine.out",
      });
      return;
    }
    const squash = Math.min(1.64, 1.48 + (intensity - 1) * 0.22);
    const overshoot = Math.min(1.32, 1.24 + (intensity - 1) * 0.1);
    if (!continuedFromMorph) {
      visual.container.alpha = 0;
      visual.container.rotation = -0.055;
      visual.container.scale.set(0.34, squash);
    }

    gsap.to(visual.container, { alpha: 1, rotation: 0, duration: 0.1, delay, ease: "power4.out" });
    gsap.timeline({ delay })
      .to(visual.container.scale, { x: overshoot, y: 0.76, duration: 0.13, ease: "power4.out" })
      .to(visual.container.scale, { x: 0.9, y: 1.16, duration: 0.14, ease: "sine.inOut" })
      .to(visual.container.scale, { x: 1, y: 1, duration: 0.26, ease: "elastic.out(1.25, 0.38)" });
    gsap.fromTo(visual.sprite, { alpha: 0.74 }, {
      alpha: 1,
      duration: 0.16,
      delay,
      ease: "sine.out",
    });
    gsap.fromTo(visual.aura, { alpha: 0.98 }, {
      alpha: 0,
      duration: 0.52,
      delay,
      ease: "power2.out",
    });
    if (visual.shine) {
      gsap.fromTo(visual.shine, { alpha: 1 }, {
        alpha: 0.45,
        duration: 0.4,
        delay: delay + 0.05,
        ease: "sine.out",
      });
    }
  }

  function createImpactWord(x, y, accent, delay) {
    const startY = Math.max(BOARD.y + BOARD.cell * 0.16, y - BOARD.cell * 0.36);
    createOutlinedMergeCallout("PANG!", x, startY, accent, {
      fontSize: IS_TOUCH_DEVICE ? 50 : 60,
      delay: delay + 0.25,
      holdDuration: 0.37,
      fadeDuration: 0.42,
      travel: BOARD.cell * 0.18,
    });
  }

  function createOutlinedMergeCallout(text, x, y, accent, {
    fontSize,
    delay,
    holdDuration,
    fadeDuration,
    travel,
  }) {
    const callout = new PIXI.Container();
    const label = new PIXI.Text(text, {
      fontFamily: "Pretendard, Arial, sans-serif",
      fontSize,
      fontWeight: "950",
      fill: 0xffffff,
      stroke: 0x5b1749,
      strokeThickness: Math.max(7, Math.round(fontSize * 0.135)),
      align: "center",
    });
    label.anchor.set(0.5);
    const accentLine = new PIXI.Graphics();
    accentLine.moveTo(-label.width * 0.38, fontSize * 0.6);
    accentLine.lineTo(label.width * 0.38, fontSize * 0.6);
    accentLine.stroke({ width: 7, color: accent, alpha: 0.92 });
    callout.addChild(accentLine, label);
    const halfWidth = label.width * 0.56;
    callout.x = Math.max(BOARD.x + halfWidth, Math.min(BOARD.x + BOARD.size - halfWidth, x));
    callout.y = y;
    callout.alpha = 0;
    callout.rotation = -0.07;
    callout.scale.set(0.32);
    addFxChild(callout);

    if (PREFERS_REDUCED_MOTION) {
      callout.rotation = 0;
      callout.scale.set(1);
      gsap.to(callout, { alpha: 0.96, duration: 0.1, delay, ease: "sine.out" });
      gsap.to(callout, {
        alpha: 0,
        duration: 0.22,
        delay: delay + holdDuration,
        ease: "sine.in",
        onComplete: () => destroyPixiObject(callout),
      });
      return;
    }

    gsap.to(callout, { alpha: 0.96, rotation: 0.03, duration: 0.12, delay, ease: "power3.out" });
    gsap.timeline({ delay })
      .to(callout.scale, { x: 1.06, y: 1.06, duration: 0.18, ease: "back.out(2.8)" })
      .to(callout.scale, { x: 0.98, y: 0.98, duration: 0.16, ease: "sine.inOut" });
    gsap.to(callout, {
      y: y - travel,
      alpha: 0,
      duration: fadeDuration,
      delay: delay + holdDuration,
      ease: "power2.in",
      onComplete: () => destroyPixiObject(callout),
    });
  }

  function pulseStageFrame(intensity) {
    if (IS_TOUCH_DEVICE || PREFERS_REDUCED_MOTION) return;
    gsap.killTweensOf(refs.frame);
    gsap.fromTo(
      refs.frame,
      { filter: "brightness(1.36) saturate(1.42)", scale: 1.028, rotation: -0.28 },
      {
        filter: "brightness(1) saturate(1)",
        scale: 1,
        rotation: 0,
        duration: 0.5 * intensity,
        ease: "elastic.out(1.1, 0.42)",
      }
    );
  }

  function kickMergeScene(intensity, mergeCount) {
    if (PREFERS_REDUCED_MOTION || !((app === null || app === void 0 ? void 0 : app.stage))) return;
    const strength = Math.min(IS_TOUCH_DEVICE ? 9 : 15, 4 + intensity * 5 + (mergeCount - 1) * 1.1);
    const angle = Math.random() * Math.PI * 2;
    gsap.killTweensOf(app.stage.position);
    gsap.fromTo(app.stage.position, {
      x: Math.cos(angle) * strength,
      y: Math.sin(angle) * strength,
    }, {
      x: 0,
      y: 0,
      duration: 0.46,
      ease: "elastic.out(1.55, 0.26)",
    });
  }

  function createSceneFlash(intensity, mergeCount) {
    if (PREFERS_REDUCED_MOTION) return;
    const flash = new PIXI.Graphics();
    flash.beginFill(0xffffff, 1);
    flash.drawRoundedRect(
      BOARD.x - BOARD.gap,
      BOARD.y - BOARD.gap,
      BOARD.size + BOARD.gap * 2,
      BOARD.size + BOARD.gap * 2,
      48
    );
    flash.endFill();
    flash.alpha = 0;
    flash.blendMode = "add";
    addFxChild(flash);
    const peakAlpha = Math.min(IS_TOUCH_DEVICE ? 0.19 : 0.27, 0.12 + intensity * 0.065 + mergeCount * 0.016);
    gsap.to(flash, { alpha: peakAlpha, duration: 0.07, ease: "power4.out" });
    gsap.to(flash, {
      alpha: 0,
      duration: 0.26,
      delay: 0.08,
      ease: "power2.in",
      onComplete: () => destroyPixiObject(flash),
    });
  }

  function createShockwaves(x, y, color, nextColor, intensity, delay) {
    const rings = [
      { color, delay: 0, width: 16, scale: 1.62 },
      { color: nextColor, delay: 0.07, width: 10, scale: 2.22 },
      { color: 0xffffff, delay: 0.13, width: 6, scale: 2.78 },
    ];
    const ringCount = PREFERS_REDUCED_MOTION ? 1 : IS_TOUCH_DEVICE ? 2 : rings.length;
    rings.slice(0, ringCount).forEach((ring) => {
      const wave = new PIXI.Graphics();
      wave.circle(0, 0, BOARD.cell * 0.3);
      wave.stroke({ width: ring.width, color: ring.color, alpha: 0.94 });
      wave.x = x;
      wave.y = y;
      wave.alpha = 0;
      wave.scale.set(0.45);
      wave.blendMode = "add";
      addFxChild(wave, true);
      if (PREFERS_REDUCED_MOTION) {
        wave.scale.set(0.9);
        gsap.to(wave, { alpha: 0.48, duration: 0.1, delay, ease: "sine.out" });
        gsap.to(wave, {
          alpha: 0,
          duration: 0.22,
          delay: delay + 0.2,
          ease: "sine.in",
          onComplete: () => destroyPixiObject(wave),
        });
        return;
      }
      gsap.to(wave, { alpha: 1, duration: 0.1, delay: delay + ring.delay, ease: "sine.out" });
      gsap.to(wave.scale, {
        x: ring.scale * intensity,
        y: ring.scale * intensity,
        duration: 0.78,
        delay: delay + ring.delay,
        ease: "power3.out",
      });
      gsap.to(wave, {
        alpha: 0,
        duration: 0.58,
        delay: delay + ring.delay + 0.22,
        ease: "sine.in",
        onComplete: () => destroyPixiObject(wave),
      });
    });
  }

  function createComboCallout(positions, mergeCount, highestRank) {
    if (!positions.length) return;
    const center = positions.reduce((acc, pos) => ({ x: acc.x + pos.x, y: acc.y + pos.y }), { x: 0, y: 0 });
    center.x /= positions.length;
    center.y /= positions.length;
    const labelText = mergeCount >= 4
      ? `x${mergeCount} JELLY JACKPOT!`
      : mergeCount === 3
        ? "x3 TRIPLE POP!"
        : "x2 DOUBLE POP!";
    const accent = RANK_COLORS[highestRank % RANK_COLORS.length];
    const startY = Math.max(BOARD.y + BOARD.cell * 0.16, center.y - BOARD.cell * 0.54);
    createOutlinedMergeCallout(labelText, center.x, startY, accent, {
      fontSize: mergeCount >= 4 ? 38 : 44,
      delay: 0.3,
      holdDuration: 0.48,
      fadeDuration: 0.5,
      travel: BOARD.cell * 0.24,
    });
  }

  function floatText(text, x, y, accent = 0xffffff, delay = 0) {
    const label = new PIXI.Text(text, {
      fontFamily: "Pretendard, Arial, sans-serif",
      fontSize: 40,
      fontWeight: "950",
      fill: accent,
      stroke: 0x1d2c3f,
      strokeThickness: 6,
      align: "center",
    });
    label.anchor.set(0.5);
    label.x = x;
    label.y = y;
    label.alpha = 0;
    label.scale.set(0.58);
    addFxChild(label);
    if (PREFERS_REDUCED_MOTION) {
      label.scale.set(1);
      gsap.to(label, { alpha: 1, duration: 0.1, delay, ease: "sine.out" });
      gsap.to(label, {
        alpha: 0,
        duration: 0.22,
        delay: delay + 0.48,
        ease: "sine.in",
        onComplete: () => destroyPixiObject(label),
      });
      return;
    }
    gsap.to(label, { alpha: 1, duration: 0.06, delay, ease: "sine.out" });
    gsap.to(label.scale, { x: 1.12, y: 1.12, duration: 0.18, delay, ease: "back.out(2.8)" });
    gsap.to(label, {
      y: y - 58,
      alpha: 0,
      duration: 0.72,
      delay: delay + 0.16,
      ease: "power2.out",
      onComplete: () => destroyPixiObject(label),
    });
  }

  function celebrate(count = 34) {
    const width = STAGE;
    const total = Math.max(8, Math.round(count * (IS_TOUCH_DEVICE ? 0.55 : 0.78)));
    for (let i = 0; i < total; i++) {
      const dot = new PIXI.Graphics();
      const color = RANK_COLORS[Math.floor(Math.random() * RANK_COLORS.length)];
      dot.beginFill(color, 0.98);
      dot.drawRoundedRect(-6, -6, 12, 12, 3);
      dot.endFill();
      dot.x = Math.random() * width;
      dot.y = -20 - Math.random() * 80;
      dot.rotation = Math.random() * Math.PI;
      addFxChild(dot);
      gsap.to(dot, {
        y: STAGE + 40,
        x: dot.x + (Math.random() - 0.5) * 140,
        rotation: dot.rotation + Math.PI * (1 + Math.random() * 2),
        duration: 1.5 + Math.random() * 1.2,
        ease: "power1.in",
        onComplete: () => destroyPixiObject(dot),
      });
    }
  }

  function prepareSounds() {
    if (!window.Audio) return;
    soundPools = {};
    soundCursor = {};
    Object.entries(SOUND_ASSETS).forEach(([type, src]) => {
      const poolSize = type === "slide" || type === "merge" || type === "bump" ? 4 : 2;
      const versioned = soundUrl(src);
      soundPools[type] = Array.from({ length: poolSize }, () => { var __oc21;
        const audio = new Audio(versioned);
        audio.preload = "none";
        audio.volume = (((__oc21 = SOUND_VOLUME[type]) !== null && __oc21 !== void 0 ? __oc21 : 0.55));
        audio.muted = !soundEnabled;
        return audio;
      });
      soundCursor[type] = 0;
    });
  }

  function preloadSoundBuffers() {
    if (!audioCtx || typeof fetch !== "function" || typeof audioCtx.decodeAudioData !== "function") return;
    Object.entries(SOUND_ASSETS).forEach(([type, src]) => {
      if (soundBuffers.has(type) || soundBufferLoading.has(type)) return;
      const ctx = audioCtx;
      const pending = fetch(soundUrl(src))
        .then((res) => (res.ok ? res.arrayBuffer() : Promise.reject(new Error("sound fetch failed"))))
        .then((data) => ctx.decodeAudioData(data))
        .then((buf) => {
          soundBuffers.set(type, buf);
          return buf;
        })
        .catch(() => null)
        .finally(() => {
          if (soundBufferLoading.get(type) === pending) soundBufferLoading.delete(type);
        });
      soundBufferLoading.set(type, pending);
    });
  }

  function resumeAudio() {
    if (!soundEnabled) return;
    try {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return;
      if (!audioCtx) audioCtx = new AudioCtor();
      if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
      preloadSoundBuffers();
    } catch (_err) {
      audioCtx = null;
    }
  }

  function canUseHaptics() { var __oc22, __oc23;
    const nav = window.navigator;
    if (!nav || typeof nav.vibrate !== "function") return false;
    if (nav.maxTouchPoints > 0) return true;
    return (((__oc23 = (__oc22 = window.matchMedia) === null || __oc22 === void 0 ? void 0 : __oc22.call(window, "(hover: none) and (pointer: coarse)")) === null || __oc23 === void 0 ? void 0 : __oc23.matches)) === true;
  }

  function playHaptic(type) {
    if (!canUseHaptics()) return;
    const pattern = HAPTIC_PATTERNS[type];
    if (!pattern) return;
    try {
      window.navigator.vibrate(pattern);
    } catch (_err) {}
  }

  function playBufferSound(type, options = {}) { var __ocBufVol;
    if (!audioCtx || audioCtx.state !== "running") return false;
    const buffer = soundBuffers.get(type);
    if (!buffer) return false;
    try {
      const source = audioCtx.createBufferSource();
      const gain = audioCtx.createGain();
      source.buffer = buffer;
      if (options && Number.isFinite(options.playbackRate) && options.playbackRate > 0) {
        source.playbackRate.value = options.playbackRate;
      }
      gain.gain.value = (((__ocBufVol = SOUND_VOLUME[type]) !== null && __ocBufVol !== void 0 ? __ocBufVol : 0.55));
      source.connect(gain);
      gain.connect(audioCtx.destination);
      source.onended = () => {
        try { source.disconnect(); } catch (_e) {}
        try { gain.disconnect(); } catch (_e) {}
      };
      source.start(0);
      return true;
    } catch (_err) {
      return false;
    }
  }

  function playSound(type, options = {}) {
    if (!soundEnabled) return;
    resumeAudio();
    if (playBufferSound(type, options)) return;
    if (playMp3Sound(type, options)) return;
    playSynthSound(type, options);
  }

  function syncSoundToggle() {
    if (!refs.soundToggle) return;
    refs.soundToggle.setAttribute("aria-pressed", soundEnabled ? "true" : "false");
    const soundLabel = soundEnabled ? t("sound.off") : t("sound.on");
    refs.soundToggle.setAttribute("aria-label", soundLabel);
    refs.soundToggle.title = soundLabel;
  }

  function toggleSound() {
    soundEnabled = !soundEnabled;
    writeStorage(STORAGE.sound, soundEnabled ? "1" : "0");
    Object.values(soundPools).flat().forEach((audio) => {
      audio.muted = !soundEnabled;
      if (!soundEnabled) {
        try { audio.pause(); } catch (_err) {}
      }
    });
    syncSoundToggle();
    if (soundEnabled) {
      resumeAudio();
      playSound("start");
    } else if (audioCtx && audioCtx.state === "running" && typeof audioCtx.suspend === "function") {
      audioCtx.suspend().catch(() => {});
    }
  }

  function playMp3Sound(type, options = {}) {
    const pool = soundPools[type] || soundPools.merge;
    if (!pool || pool.length === 0) return false;
    const cursor = soundCursor[type] || 0;
    const audio = pool[cursor % pool.length];
    soundCursor[type] = cursor + 1;

    try {
      audio.pause();
      audio.currentTime = 0;
      audio.playbackRate = (options && Number.isFinite(options.playbackRate) && options.playbackRate > 0) ? options.playbackRate : 1;
      const playing = audio.play();
      if (playing && typeof playing.catch === "function") {
        playing.catch(() => playSynthSound(type, options));
      }
      return true;
    } catch (_err) {
      return false;
    }
  }

  function playSynthSound(type, options = {}) {
    if (!audioCtx) return;
    const now = audioCtx.currentTime;
    const rate = (options && Number.isFinite(options.playbackRate) && options.playbackRate > 0) ? options.playbackRate : 1;

    const playTone = (freq, start, duration, volume, wave = "sine") => {
      const scaledFreq = freq * rate;
      const gain = audioCtx.createGain();
      gain.connect(audioCtx.destination);
      gain.gain.setValueAtTime(0.0001, now + start);
      gain.gain.exponentialRampToValueAtTime(Math.max(0.0001, volume), now + start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + start + duration);
      const osc = audioCtx.createOscillator();
      osc.type = wave;
      osc.frequency.setValueAtTime(scaledFreq, now + start);
      osc.frequency.exponentialRampToValueAtTime(scaledFreq * 0.72, now + start + duration);
      osc.connect(gain);
      osc.start(now + start);
      osc.stop(now + start + duration);
    };

    if (type === "merge" || type === "mergeCombo") {
      playTone(420, 0, 0.13, 0.06, "triangle");
      playTone(720, 0.06, 0.16, 0.045, "sine");
      if (type === "mergeCombo") playTone(920, 0.12, 0.18, 0.038, "sine");
    } else if (type === "win" || type === "rankSubmit") {
      [523, 659, 784, 1046].forEach((freq, index) => playTone(freq, index * 0.07, 0.22, 0.05, "sine"));
    } else if (type === "gameover") {
      playTone(180, 0, 0.28, 0.055, "triangle");
    } else if (type === "bump") {
      playTone(130, 0, 0.08, 0.035, "sine");
    } else if (type === "start" || type === "rankOpen") {
      playTone(520, 0, 0.08, 0.035, "triangle");
      playTone(780, 0.05, 0.11, 0.03, "sine");
    } else {
      playTone(300, 0, 0.07, 0.025, "triangle");
    }
  }

  class RankingClient {
    constructor() {
      this.sessionId = null;
      this.sessionPromise = null;
      this.moveSeq = 0;
      this.verifiedScore = 0;
      this.sessionData = null;
      this.rngState = null;
      this.pendingEvents = [];
      this.unsupported = false;
      this.syncFailed = false;
    }

    startSession() {
      const token = this.rankRunToken = {};
      this.flushPromise = null;
      this.sessionId = null;
      this.moveSeq = 0;
      this.verifiedScore = 0;
      this.sessionData = null;
      this.rngState = null;
      this.pendingEvents = [];
      this.unsupported = false;
      this.syncFailed = false;
      this.sessionPromise = withServerTrip(() => fetchWithTimeout(`${RANK_API_BASE}/score-sessions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({ game_id: GAME_ID }),
      }, SESSION_REQUEST_TIMEOUT_MS)).then(async (res) => {
        if (token !== this.rankRunToken) return null;
        if (!res.ok) {
          if (res.status === 400 || res.status === 404) this.unsupported = true;
          throw new Error(`rank session ${res.status}`);
        }
        const data = await res.json();
        if (token !== this.rankRunToken) return null;
        this.sessionId = data.session_id || null;
        this.moveSeq = Number(data.move_seq || 0);
        this.verifiedScore = Number(data.score || 0);
        this.rngState = this.normalizeUint32(data.rng_state);
        this.sessionData = data;
        return data;
      }).catch((error) => { var __oc24, __oc25;
        if (token !== this.rankRunToken) return null;
        (((__oc25 = (__oc24 = window.ArcherLabClientErrorReporter) === null || __oc24 === void 0 ? void 0 : __oc24.reportCodeException) === null || __oc25 === void 0 ? void 0 : __oc25.call(__oc24, error, { phase: 'rank-session' }, 'ranking_client_exception')));
        if (!this.unsupported) this.syncFailed = true;
        return null;
      });
      return this.sessionPromise;
    }

    async ensureSession() {
      if (this.unsupported || this.syncFailed) return null;
      if (this.sessionId) return this.sessionId;
      if (!this.sessionPromise) this.startSession();
      const data = await this.sessionPromise;
      return ((data === null || data === void 0 ? void 0 : data.session_id)) || null;
    }

    normalizeUint32(value) {
      const parsed = Number(value);
      if (!Number.isFinite(parsed)) return 0;
      return parsed >>> 0;
    }

    nextRandom() {
      const nextState = (this.normalizeUint32(this.rngState) + 0x6D2B79F5) >>> 0;
      let t = nextState;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      this.rngState = nextState;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }

    nextSpawn(cells) {
      if (this.unsupported || this.syncFailed || this.rngState === null || !Array.isArray(cells) || cells.length === 0) return null;
      const spot = cells[Math.floor(this.nextRandom() * cells.length)] || cells[cells.length - 1];
      const rank = this.nextRandom() < 0.9 ? 0 : 1;
      return { row: spot.row, col: spot.col, rank };
    }

    recordMove(dir) { var __oc26;
      if (this.unsupported || this.syncFailed) return null;

      const nextSeq = this.moveSeq + 1;
      this.moveSeq = nextSeq;
      const event = { type: "move", dir, move_seq: nextSeq };
      (((__oc26 = window.ArcherRanking) === null || __oc26 === void 0 ? void 0 : __oc26.track(GAME_ID, event, this.sessionId)));
      this.pendingEvents.push(event);
      return event;
    }

    async flushMoves() {
      if (this.flushPromise) return this.flushPromise;
      const token = this.rankRunToken;
      this.flushPromise = this._flushMoves(token).finally(() => {
        if (token === this.rankRunToken) this.flushPromise = null;
      });
      return this.flushPromise;
    }

    async _flushMoves(token) {
      if (this.unsupported || this.syncFailed) return false;
      const sessionId = await this.ensureSession();
      if (token !== this.rankRunToken) return false;
      if (!sessionId) return false;

      while (this.pendingEvents.length > 0) {
        const events = this.pendingEvents.slice(0, MOVE_UPLOAD_BATCH_SIZE);
        const res = await fetchWithTimeout(`${RANK_API_BASE}/score-events`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "Accept": "application/json" },
          body: JSON.stringify({
            game_id: GAME_ID,
            session_id: sessionId,
            events,
          }),
        }, MOVE_UPLOAD_TIMEOUT_MS);
        if (token !== this.rankRunToken) return false;
        if (!res.ok) {
          if (res.status === 400 || res.status === 404 || res.status === 409) this.unsupported = true;
          throw new Error(`rank move upload ${res.status}`);
        }
        const data = await res.json();
        if (token !== this.rankRunToken) return false;
        const verifiedScore = Number(data.score);
        if (Number.isFinite(verifiedScore)) this.verifiedScore = verifiedScore;
        this.moveSeq = Math.max(this.moveSeq, Number(data.move_seq || events[events.length - 1].move_seq));
        this.pendingEvents.splice(0, events.length);
      }

      return !this.unsupported && !this.syncFailed;
    }

    async submit(playerName, finalScore, extraData = {}) {
      if (window.ArcherRanking) {
        this.pendingEvents.forEach(event => window.ArcherRanking.track(GAME_ID, event, this.sessionId));
        return window.ArcherRanking.submit({ game_id: GAME_ID, player_name: playerName,
          score: Math.floor(finalScore), session_id: this.sessionId, extra_data: extraData });
      }
      await withTimeout(this.ensureSession(), SESSION_REQUEST_TIMEOUT_MS, "rank session timeout");
      await this.flushMoves();
      const canVerify = this.sessionId && !this.unsupported && !this.syncFailed && this.pendingEvents.length === 0;
      if (!canVerify) throw new Error("rank verification unavailable");
      const submittedScore = Math.max(0, Math.floor(finalScore || 0));
      if (submittedScore !== this.verifiedScore) throw new Error("rank score verification mismatch");
      const body = {
        game_id: GAME_ID,
        player_name: playerName,
        score: submittedScore,
        session_id: this.sessionId,
        extra_data: {
          ...extraData,
          session_id: this.sessionId,
          verification_mode: "session",
        },
      };

      const res = await fetchWithTimeout(`${RANK_API_BASE}/rankings`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify(body),
      }, RANK_REQUEST_TIMEOUT_MS);
      if (!res.ok) throw new Error(`rank submit ${res.status}`);
      const result = await res.json();
      return result;
    }

    async fetchTopRanks(limit = RANK_LIMIT) {
      const res = await withServerTrip(() => fetchWithTimeout(`${RANK_API_BASE}/rankings?game_id=${encodeURIComponent(GAME_ID)}&limit=${limit}`, {
        headers: { "Accept": "application/json" },
      }, RANK_REQUEST_TIMEOUT_MS));
      if (!res.ok) throw new Error(`rank fetch ${res.status}`);
      const data = await res.json();
      return Array.isArray(data.rankings) ? data.rankings : [];
    }
  }

  function refreshLocalizedUi() { var __oc27, __oc28, __oc29;
    syncTitleActions();
    syncSoundToggle();
    const loading = (((__oc27 = refs.rankContent) === null || __oc27 === void 0 ? void 0 : __oc27.querySelector(".rank-loading")));
    if (loading) loading.textContent = t("rank.loading");
    const error = (((__oc28 = refs.rankContent) === null || __oc28 === void 0 ? void 0 : __oc28.querySelector(".rank-error")));
    if (error) error.textContent = t("rank.error");
    const empty = (((__oc29 = refs.rankContent) === null || __oc29 === void 0 ? void 0 : __oc29.querySelector(".rank-empty")));
    if (empty) empty.textContent = t("rank.empty");
  }

  document.querySelectorAll("[data-lang-choice]").forEach((button) => {
    button.addEventListener("click", () => {
      const next = button.getAttribute("data-lang-choice");
      if (!next || !window.JellyI18n) return;
      window.JellyI18n.setLang(next);
      window.JellyI18n.apply();
      refreshLocalizedUi();
    });
  });

  init().catch((error) => {
    console.error("[jelly-pang] initialization failed", error);
    showLoadError();
  });
})();
