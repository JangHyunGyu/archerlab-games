(async function () {
  "use strict";

  if (document.readyState === "loading") {
    await new Promise(resolve => document.addEventListener("DOMContentLoaded", resolve, { once: true }));
  }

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

  const ASSETS = {
    menu: "assets/ui/menu-bg-v2.png",
    cinematicBoard: "assets/ui/game-board-cinematic.png",
    asphaltTile: "assets/ui/asphalt-tile.png",
  };

  const VEHICLE_ASSETS = [
    "assets/vehicles/red.png",
    "assets/vehicles/blue.png",
    "assets/vehicles/yellow.png",
    "assets/vehicles/white.png",
    "assets/vehicles/green-truck.png",
    "assets/vehicles/purple-bus.png",
    "assets/vehicles/orange.png",
    "assets/vehicles/black.png",
  ];

  const STORAGE = {
    bestLevel: "archerlab-parking-best-level",
    bestMoves: "archerlab-parking-best-moves",
  };

  const RANK_API_BASE = "https://game-api.yama5993.workers.dev";
  const GAME_ID = "parking_escape";
  const RANK_LIMIT = 20;
  const RANK_FETCH_LIMIT = 100;
  const RANK_RULESET = "strict_par_2026_07";
  const NICK_KEY = "archerlab-parking-nick";
  const LEVEL_TIME_LIMIT = 30;
  const puzzleCatalog = window.ParkingPuzzleCatalog;
  if (!puzzleCatalog) throw new Error("Parking puzzle catalog is unavailable");
  const MAX_LEVEL = puzzleCatalog.MAX_LEVEL;

  const CAR_PALETTE = [
    { body: 0xff334a, dark: 0x8c1422, light: 0xffd5d9, glass: 0x10243d, glow: 0xff5064 },
    { body: 0x2f8cff, dark: 0x0e3f8e, light: 0xcde8ff, glass: 0x071b33, glow: 0x4fb4ff },
    { body: 0xffc533, dark: 0x9b6a08, light: 0xfff1b8, glass: 0x211507, glow: 0xffd45a },
    { body: 0xf2f5fa, dark: 0x8c98a6, light: 0xffffff, glass: 0x182234, glow: 0xddeaff },
    { body: 0x43d36f, dark: 0x166b32, light: 0xd8ffe2, glass: 0x071c10, glow: 0x55ee8b },
    { body: 0xa66bff, dark: 0x4d2494, light: 0xf0e4ff, glass: 0x160b2c, glow: 0xba86ff },
    { body: 0xff8a2a, dark: 0x91400e, light: 0xffdfbd, glass: 0x201005, glow: 0xffa24a },
    { body: 0x101827, dark: 0x05080f, light: 0xb6c7e3, glass: 0x02050a, glow: 0x5f8dff },
  ];

  const $ = id => document.getElementById(id);
  const dom = {
    container: $("game-container"),
    menu: $("menu"),
    hud: $("hud"),
    loading: $("loading-screen"),
    modal: $("complete-modal"),
    toast: $("toast"),
    level: $("level-label"),
    time: $("time-label"),
    timeStat: $("time-stat"),
    moves: $("moves-label"),
    par: $("par-label"),
    clearMoves: $("clear-moves"),
    clearMovesLabel: $("clear-moves-label"),
    nextLevel: $("next-level-label"),
    nextLevelCaption: $("next-level-caption"),
    loadingLevel: $("loading-level-label"),
    clearLevel: $("clear-level"),
    clearLevelCaption: $("clear-level-caption"),
    clearTitle: $("clear-title"),
    play: $("play-btn"),
    playLabel: $("play-label"),
    continue: $("continue-btn"),
    continueLabel: $("continue-label"),
    rank: $("rank-btn"),
    next: $("next-btn"),
    home: $("home-btn"),
    rankModal: $("rank-modal"),
    rankContent: $("rank-content"),
    rankChallenge: $("rank-challenge-btn"),
    rankClose: $("rank-close-btn"),
    rankSubmitRow: $("rank-submit-row"),
    nickname: $("nickname-input"),
    submitRank: $("submit-rank-btn"),
    skipRank: $("skip-rank-btn"),
    submitStatus: $("submit-status"),
    submitProgress: $("rank-submit-progress"),
    soundToggle: $("sound-toggle-btn"),
    archerlab: document.querySelector(".archerlab-link"),
  };

  function t(key, vars) {
    const i18n = window.ParkingI18n;
    return i18n ? i18n.t(key, vars) : key;
  }

  function uiLang() {
    return window.ParkingI18n ? window.ParkingI18n.getLang() : "ko";
  }

  function setMenuViewportLocked(locked) {
    document.documentElement.classList.toggle("menu-open", locked);
    document.body.classList.toggle("menu-open", locked);
    if (locked) requestAnimationFrame(() => window.scrollTo(0, 0));
  }

  const app = new PIXI.Application();
  await app.init({
    width: window.innerWidth,
    height: window.innerHeight,
    backgroundAlpha: 0,
    antialias: true,
    resolution: Math.min(window.devicePixelRatio || 1, 2),
    autoDensity: true,
    powerPreference: "high-performance",
  });
  dom.container.appendChild(app.canvas);
  app.canvas.addEventListener("contextmenu", event => event.preventDefault());
  app.stage.eventMode = "static";

  let textures = {};
  let textureLoadPromise = null;
  const texturePaths = [ASSETS.menu, ASSETS.board, ASSETS.cinematicBoard, ASSETS.asphaltTile, ...VEHICLE_ASSETS];
  const textureAssets = (preferWebP) => texturePaths.map((path) => ({
    alias: path,
    src: preferWebP ? imageAsset(path) : path
  }));
  async function loadGameTextures() {
    try {
      textures = await PIXI.Assets.load(textureAssets(true));
    } catch (error) {
      if (SUPPORTS_WEBP) {
        try {
          textures = await PIXI.Assets.load(textureAssets(false));
        } catch (fallbackError) {
          console.warn("[Parking] asset load failed; using vector fallback.", fallbackError);
        }
      } else {
        console.warn("[Parking] asset load failed; using vector fallback.", error);
      }
    }
    return textures;
  }

  function ensureGameTextures() {
    if (!textureLoadPromise) textureLoadPromise = loadGameTextures();
    return textureLoadPromise;
  }

  function prefersReducedMotion() {
    return Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  function motionEnabled() {
    return Boolean(window.gsap && !prefersReducedMotion());
  }

  function animatePanelIn(modal) {
    if (!motionEnabled() || !modal) return;
    const gsap = window.gsap;
    const panel = modal.querySelector(".modal-panel");
    const targets = [modal, panel].filter(Boolean);
    gsap.killTweensOf(targets);
    gsap.set(modal, { clearProps: "opacity,visibility" });
    gsap.fromTo(modal, { autoAlpha: 0 }, {
      autoAlpha: 1,
      duration: 0.18,
      ease: "power2.out",
      clearProps: "opacity,visibility",
    });
    if (panel) {
      gsap.fromTo(panel, {
        autoAlpha: 0,
        y: 28,
        scale: 0.94,
        filter: "brightness(1.22)",
      }, {
        autoAlpha: 1,
        y: 0,
        scale: 1,
        filter: "brightness(1)",
        duration: 0.36,
        ease: "back.out(1.35)",
        clearProps: "opacity,visibility,transform,filter",
      });
    }
  }

  function animatePanelOut(modal, onComplete) {
    if (!motionEnabled() || !modal) {
      ((onComplete === null || onComplete === void 0 ? void 0 : onComplete()));
      return;
    }
    const gsap = window.gsap;
    const panel = modal.querySelector(".modal-panel");
    const targets = [modal, panel].filter(Boolean);
    gsap.killTweensOf(targets);
    if (panel) {
      gsap.to(panel, {
        autoAlpha: 0,
        y: 12,
        scale: 0.97,
        duration: 0.14,
        ease: "power2.in",
      });
    }
    gsap.to(modal, {
      autoAlpha: 0,
      duration: 0.16,
      ease: "power2.in",
      onComplete: () => {
        ((onComplete === null || onComplete === void 0 ? void 0 : onComplete()));
        gsap.set(targets, { clearProps: "opacity,visibility,transform" });
      },
    });
  }

  function animateMenuIn() {
    if (!motionEnabled() || !dom.menu) return;
    const gsap = window.gsap;
    const content = dom.menu.querySelector(".menu-content");
    const laneLines = dom.menu.querySelectorAll(".menu-lane span");
    const controls = dom.menu.querySelector(".menu-control-bar");
    if (content) {
      gsap.fromTo(content, {
        autoAlpha: 0,
        y: 22,
        scale: 0.985,
      }, {
        autoAlpha: 1,
        y: 0,
        scale: 1,
        duration: 0.46,
        ease: "power3.out",
        clearProps: "opacity,visibility,transform",
      });
    }
    if (laneLines.length) {
      gsap.fromTo(laneLines, { scaleX: 0, transformOrigin: "50% 50%" }, {
        scaleX: 1,
        duration: 0.34,
        ease: "power3.out",
        stagger: 0.07,
        clearProps: "transform,transformOrigin",
      });
    }
    if (controls) {
      gsap.fromTo(controls.children, { autoAlpha: 0, y: 10 }, {
        autoAlpha: 1,
        y: 0,
        duration: 0.24,
        ease: "power3.out",
        stagger: 0.045,
        clearProps: "opacity,visibility,transform",
      });
    }
  }

  function animateHudIn() {
    if (!motionEnabled() || !dom.hud) return;
    window.gsap.fromTo(dom.hud, {
      autoAlpha: 0,
      xPercent: -50,
      y: -16,
      scale: 0.98,
    }, {
      autoAlpha: 1,
      xPercent: -50,
      y: 0,
      scale: 1,
      duration: 0.34,
      ease: "power3.out",
      clearProps: "opacity,visibility,transform",
    });
  }

  function animateLoadingIn() {
    if (!motionEnabled() || !dom.loading) return;
    const panel = dom.loading.querySelector(".loading-panel");
    window.gsap.fromTo(panel || dom.loading, {
      autoAlpha: 0,
      y: 20,
      scale: 0.94,
    }, {
      autoAlpha: 1,
      y: 0,
      scale: 1,
      duration: 0.3,
      ease: "back.out(1.4)",
      clearProps: "opacity,visibility,transform",
    });
  }

  function animateRankRows() {
    if (!motionEnabled() || !dom.rankContent) return;
    const rows = dom.rankContent.querySelectorAll(".rank-row");
    if (!rows.length) return;
    window.gsap.fromTo(rows, {
      autoAlpha: 0,
      x: -12,
      scale: 0.985,
    }, {
      autoAlpha: 1,
      x: 0,
      scale: 1,
      duration: 0.25,
      ease: "power3.out",
      stagger: 0.035,
      clearProps: "opacity,visibility,transform",
    });
  }

  function countText(el, value, render = v => String(v), duration = 0.52) { var __oc0;
    if (!el) return;
    const target = Number(value) || 0;
    if (!motionEnabled()) {
      el.textContent = render(target);
      return;
    }
    const state = { value: 0 };
    (((__oc0 = el._countTween) === null || __oc0 === void 0 ? void 0 : __oc0.kill()));
    el._countTween = window.gsap.to(state, {
      value: target,
      duration,
      ease: "power3.out",
      onUpdate: () => {
        el.textContent = render(Math.round(state.value));
      },
      onComplete: () => {
        el.textContent = render(target);
        el._countTween = null;
      },
    });
  }

  class ParkingGame {
    constructor() {
      this.level = 1;
      this.bestLevel = clamp(readInt(STORAGE.bestLevel, 1), 1, MAX_LEVEL);
      this.bestMoves = readInt(STORAGE.bestMoves, 0);
      this.moves = 0;
      this.timeLeft = LEVEL_TIME_LIMIT;
      this.gridW = 6;
      this.gridH = 6;
      this.exitRow = 3;
      this.exitSide = "left";
      this.cell = 68;
      this.boardX = 0;
      this.boardY = 0;
      this.boardW = 0;
      this.boardH = 0;
      this.vehicles = [];
      this.vehicleMap = new Map();
      this.tweens = [];
      this.gsapTweens = new Set();
      this.mode = "menu";
      this.animating = false;
      this.drag = null;
      this.levelSeed = 0;
      this.initialVehicleCount = 0;
      this.lastClear = null;
      this.runMoves = 0;
      this.runRecord = null;
      this.nextLevelTarget = this.level + 1;
      this.startToken = 0;
      this.resizeQueued = false;
      this.orientationTimer = null;
      this.rankSessionId = null;
      this.rankSessionPromise = null;
      this.rankSyncFailed = false;
      this.rankClearSyncPromises = [];
      this.rankReturnTimer = null;
      this.rankEligible = false;
      this.nextReturnsToMenu = false;
      this.pausedForVisibility = false;
      this.lastTimeAlertSecond = null;
      this.dialogReturnFocus = null;
      this.rankView = "";
      this.rankRows = null;
      this.rankStatusKey = "";
      this.rankButtonKey = "";
      this.sound = new (window.ParkingSoundManager || class {
        ensure() {}
        isEnabled() { return true; }
        play() {}
        toggle() { return true; }
        suspend() {}
        resume() {}
      })();

      this.stage = new PIXI.Container();
      app.stage.addChild(this.stage);

      this.backdrop = new PIXI.Container();
      this.stage.addChild(this.backdrop);

      this.boardLayer = new PIXI.Container();
      this.stage.addChild(this.boardLayer);

      this.surfaceLayer = new PIXI.Container();
      this.boardLayer.addChild(this.surfaceLayer);

      this.gridLayer = new PIXI.Container();
      this.boardLayer.addChild(this.gridLayer);

      this.vehicleLayer = new PIXI.Container();
      this.vehicleLayer.sortableChildren = true;
      this.boardLayer.addChild(this.vehicleLayer);

      this.fxLayer = new PIXI.Container();
      this.boardLayer.addChild(this.fxLayer);

      this.overlayFxLayer = new PIXI.Container();
      this.stage.addChild(this.overlayFxLayer);

      this.fxParticles = [];
      this.overlayParticles = [];
      this.shakePower = 0;
      this.fxClock = 0;
      this.exitBeaconGfx = null;
      this.dragGuideGfx = null;
      this.lowTimeOverlayGfx = null;
      this.timeoutFlashAlpha = 0;
      this.lastTrailAt = 0;
      this.exitingVehicle = null;
      this.boardX = 0;
      this.boardY = 0;

      this.createBackdrop();
      this.bindUI();
      this.updateSoundButton();
      this.updateMenu();
      setMenuViewportLocked(true);
      this.resize();

      app.ticker.add(ticker => this.update(ticker.deltaMS));
      window.addEventListener("resize", () => this.queueResize(), { passive: true });
      window.addEventListener("orientationchange", () => {
        clearTimeout(this.orientationTimer);
        this.orientationTimer = setTimeout(() => this.queueResize(), 250);
      }, { passive: true });
      window.addEventListener("blur", () => this.cancelDrag(), { passive: true });
      document.addEventListener("visibilitychange", () => this.handleVisibilityChange());
      window.addEventListener("pagehide", () => {
        if (this.sound && typeof this.sound.suspend === "function") this.sound.suspend();
      });
      document.addEventListener("pointerdown", () => this.ensureAudio(), { once: true, passive: true });
      window.addEventListener("parking-escape:langchange", () => this.refreshLocalized());
      document.addEventListener("keydown", event => this.handleDialogKeydown(event));
    }

    resetRankSessionState() {
      this.rankRunToken = {};
      this.rankSessionId = null;
      this.rankSessionPromise = null;
      this.rankSyncFailed = false;
      this.rankClearSyncPromises = [];
    }

    async createRankSession() {
      const token = this.rankRunToken;
      const response = await fetch(`${RANK_API_BASE}/score-sessions`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({ game_id: GAME_ID }),
      });
      if (!response.ok) throw new Error(`rank session ${response.status}`);
      const data = await response.json();
      if (token !== this.rankRunToken) return null;
      if (!data || !data.session_id) throw new Error("invalid rank session response");
      this.rankSessionId = data.session_id;
      return this.rankSessionId;
    }

    startRankSession() {
      this.resetRankSessionState();
      const token = this.rankRunToken;
      this.rankSessionPromise = this.createRankSession().catch(error => { var __oc1, __oc2;
        if (token !== this.rankRunToken) return null;
        this.rankSyncFailed = true;
        (((__oc2 = (__oc1 = window.ArcherLabClientErrorReporter) === null || __oc1 === void 0 ? void 0 : __oc1.reportCodeException) === null || __oc2 === void 0 ? void 0 : __oc2.call(__oc1, error, { phase: 'rank-session' }, 'ranking_client_exception')));
        console.warn("[Parking] rank session failed:", error.message);
        return null;
      });
    }

    ensureRankSession() {
      if (this.rankSessionId) return Promise.resolve(this.rankSessionId);
      if (!this.rankSessionPromise) {
        const token = this.rankRunToken;
        this.rankSessionPromise = this.createRankSession().catch(error => {
          if (token !== this.rankRunToken) return null;
          this.rankSyncFailed = true;
          throw error;
        });
      }
      return this.rankSessionPromise;
    }

    async recordRankClear(clearData) { var __oc3, __oc4, __oc5;
      if (!clearData) return false;
      const token = this.rankRunToken;
      const event = { type: "level_clear", moves: clearData.moves, level_moves: clearData.levelMoves,
        vehicles: clearData.vehicles, seed: clearData.seed };
      (((__oc3 = window.ArcherRanking) === null || __oc3 === void 0 ? void 0 : __oc3.track(GAME_ID, event, this.rankSessionId)));
      try {
        const sessionId = await this.ensureRankSession();
        if (token !== this.rankRunToken) return false;
        if (!sessionId) return false;
        const response = await fetch(`${RANK_API_BASE}/score-events`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "Accept": "application/json" },
          body: JSON.stringify({
            game_id: GAME_ID,
            session_id: sessionId,
            event,
          }),
        });
        if (!response.ok) throw new Error(`rank event ${response.status}`);
        const data = await response.json().catch(() => null);
        if (!data || data.success !== true) throw new Error("invalid rank event response");
        return true;
      } catch (error) {
        if (token !== this.rankRunToken) return false;
        this.rankSyncFailed = true;
        (((__oc5 = (__oc4 = window.ArcherLabClientErrorReporter) === null || __oc4 === void 0 ? void 0 : __oc4.reportCodeException) === null || __oc5 === void 0 ? void 0 : __oc5.call(__oc4, error, { phase: 'rank-sync' }, 'ranking_client_exception')));
        console.warn("[Parking] rank sync failed:", error.message);
        return false;
      }
    }

    async ensureRankClearRecorded(clearData) {
      if (!clearData) return false;
      const sessionId = await this.ensureRankSession();
      if (!sessionId) return false;
      const results = await Promise.all(this.rankClearSyncPromises);
      return results.every(Boolean);
    }

    bindUI() {
      dom.play.addEventListener("click", () => {
        this.start(1, { ranked: true });
      });
      dom.continue.addEventListener("click", () => {
        this.start(this.bestLevel, { ranked: false });
      });
      dom.next.addEventListener("click", () => {
        if (this.nextReturnsToMenu) this.showMenu();
        else this.start(this.nextLevelTarget || this.level + 1);
      });
      dom.home.addEventListener("click", () => this.showMenu());
      dom.rank.addEventListener("click", () => this.openRankModal());
      dom.rankChallenge.addEventListener("click", () => this.startRankedChallenge());
      dom.rankClose.addEventListener("click", () => this.closeRankModal());
      dom.submitRank.addEventListener("click", () => this.handleSubmitRank());
      dom.skipRank.addEventListener("click", () => this.handleSkipRank());
      if (dom.soundToggle) dom.soundToggle.addEventListener("click", () => this.toggleSound());
      dom.nickname.addEventListener("keydown", event => {
        if (event.key === "Enter") this.handleSubmitRank();
      });
    }

    activateDialog(dialog) {
      if (!dialog) return;
      const active = document.activeElement;
      this.dialogReturnFocus = active instanceof HTMLElement ? active : null;
      for (const element of [dom.container, dom.menu, dom.hud, dom.soundToggle, dom.archerlab]) {
        if (element) element.inert = true;
      }
      document.body.classList.add("dialog-open");
      requestAnimationFrame(() => {
        if (!dialog.classList.contains("hidden")) dialog.focus({ preventScroll: true });
      });
    }

    deactivateDialog({ restoreFocus = true } = {}) {
      for (const element of [dom.container, dom.menu, dom.hud, dom.soundToggle, dom.archerlab]) {
        if (element) element.inert = false;
      }
      document.body.classList.remove("dialog-open");
      const returnFocus = this.dialogReturnFocus;
      this.dialogReturnFocus = null;
      if (restoreFocus && ((returnFocus === null || returnFocus === void 0 ? void 0 : returnFocus.isConnected)) && !returnFocus.closest(".hidden")) {
        requestAnimationFrame(() => returnFocus.focus({ preventScroll: true }));
      }
    }

    handleDialogKeydown(event) {
      const dialog = !dom.rankModal.classList.contains("hidden")
        ? dom.rankModal
        : !dom.modal.classList.contains("hidden") ? dom.modal : null;
      if (!dialog) return;
      if (event.key === "Escape" && dialog === dom.rankModal) {
        event.preventDefault();
        this.closeRankModal();
        return;
      }
      if (event.key !== "Tab") return;
      const focusable = Array.from(dialog.querySelectorAll(
        'button:not(:disabled), input:not(:disabled), [href], [tabindex]:not([tabindex="-1"])'
      )).filter(element => !element.closest(".hidden"));
      if (!focusable.length) {
        event.preventDefault();
        dialog.focus({ preventScroll: true });
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && (
        document.activeElement === first
        || document.activeElement === dialog
        || !dialog.contains(document.activeElement)
      )) {
        event.preventDefault();
        last.focus({ preventScroll: true });
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus({ preventScroll: true });
      }
    }

    closeRankModal() {
      if (dom.rankModal.classList.contains("hidden")) return;
      this.playTone("button");
      animatePanelOut(dom.rankModal, () => {
        dom.rankModal.classList.add("hidden");
        this.deactivateDialog();
      });
    }

    startRankedChallenge() {
      dom.rankModal.classList.add("hidden");
      this.deactivateDialog({ restoreFocus: false });
      this.start(1, { ranked: true });
    }

    handleVisibilityChange() {
      if (document.hidden) {
        if (this.sound && typeof this.sound.suspend === "function") this.sound.suspend();
        if (this.mode === "playing") {
          this.pausedForVisibility = true;
          this.mode = "background-paused";
          this.cancelDrag();
        }
        return;
      }
      if (this.sound && typeof this.sound.resume === "function") this.sound.resume();
      if (this.pausedForVisibility && this.mode === "background-paused") {
        this.pausedForVisibility = false;
        this.mode = "playing";
        this.lastTimeAlertSecond = null;
      } else {
        this.pausedForVisibility = false;
      }
    }

    createBackdrop() {
      this.bgSprite = null;
      this.bgWash = new PIXI.Graphics();
      this.backdrop.addChild(this.bgWash);
      this.bgSparks = [];
      for (let i = 0; i < 52; i++) {
        const spark = new PIXI.Graphics();
        spark.circle(0, 0, 1 + Math.random() * 1.8).fill({
          color: i % 6 === 0 ? 0xffc65a : 0x5fefff,
          alpha: 0.32 + Math.random() * 0.34,
        });
        spark.baseX = Math.random();
        spark.baseY = Math.random();
        spark.speed = 0.00008 + Math.random() * 0.00018;
        spark.phase = Math.random() * Math.PI * 2;
        this.backdrop.addChild(spark);
        this.bgSparks.push(spark);
      }
    }

    applyBackdropTexture() {
      if (this.bgSprite || !textures[ASSETS.menu]) return;
      this.bgSprite = new PIXI.Sprite(textures[ASSETS.menu]);
      this.bgSprite.alpha = 0.44;
      this.backdrop.addChildAt(this.bgSprite, 0);
    }

    async start(level, options = {}) {
      if (this.mode === "loading") return;
      clearTimeout(this.rankReturnTimer);
      this.rankReturnTimer = null;
      const token = ++this.startToken;
      const targetLevel = clamp(level | 0, 1, MAX_LEVEL);
      const continuesRun = this.mode === "complete" && targetLevel === this.nextLevelTarget && !!this.runRecord;
      const shouldPlayStartSound = !continuesRun;
      if (!continuesRun) {
        this.rankEligible = options.ranked === true && targetLevel === 1;
        if (this.rankEligible) this.startRankSession();
        else this.resetRankSessionState();
      }
      this.level = targetLevel;
      this.moves = 0;
      this.timeLeft = getLevelTimeLimit(targetLevel);
      this.lastTimeAlertSecond = null;
      this.lastClear = null;
      this.nextReturnsToMenu = false;
      this.pausedForVisibility = false;
      if (!continuesRun) {
        this.runMoves = 0;
        this.runRecord = null;
      }
      this.cancelDrag();
      this.cancelTweens({ clearFx: true });
      this.clearOverlayFx();
      this.deactivateDialog({ restoreFocus: false });
      this.mode = "loading";
      this.animating = false;
      setMenuViewportLocked(false);
      dom.menu.classList.add("hidden");
      dom.modal.classList.add("hidden");
      dom.rankModal.classList.add("hidden");
      dom.hud.classList.add("hidden");
      this.boardLayer.visible = false;
      this.showLoading(this.level);
      await nextFrame();
      await Promise.all([ensureGameTextures(), waitMs(120)]);
      if (token !== this.startToken) return;
      this.applyBackdropTexture();
      const ready = this.generateLevel(this.level, token);
      if (!ready || token !== this.startToken) return;
      this.hideLoading();
      this.mode = "playing";
      dom.hud.classList.remove("hidden");
      animateHudIn();
      this.boardLayer.visible = true;
      this.resize();
      this.updateHud();
      this.playTone(shouldPlayStartSound ? "start" : "button");
    }

    generateLevel(level, token) {
      if (token !== this.startToken) return false;
      const puzzle = puzzleCatalog.getLevel(level);
      this.levelSeed = level;
      this.gridW = puzzle.size;
      this.gridH = puzzle.size;
      this.exitRow = puzzle.exitRow;
      this.exitSide = puzzle.exitSide;
      this.levelMetrics = puzzle.metrics || null;
      this.vehicles = puzzle.vehicles.map((vehicle, index) => ({
        ...cloneVehicle(vehicle),
        id: vehicle.id || `v${index}`,
        container: null,
      }));
      this.vehicleMap = new Map(this.vehicles.map(vehicle => [vehicle.id, vehicle]));
      this.initialVehicleCount = this.vehicles.length;
      return true;
    }

    showMenu({ playSound = true } = {}) {
      clearTimeout(this.rankReturnTimer);
      this.rankReturnTimer = null;
      this.startToken += 1;
      this.mode = "menu";
      this.rankEligible = false;
      this.nextReturnsToMenu = false;
      this.pausedForVisibility = false;
      this.resetRankSessionState();
      this.animating = false;
      this.cancelDrag();
      this.cancelTweens({ clearFx: true });
      this.clearOverlayFx();
      this.deactivateDialog({ restoreFocus: false });
      this.boardLayer.visible = false;
      setMenuViewportLocked(true);
      dom.hud.classList.add("hidden");
      dom.modal.classList.add("hidden");
      dom.rankModal.classList.add("hidden");
      dom.loading.classList.add("hidden");
      dom.menu.classList.remove("hidden");
      animateMenuIn();
      this.updateMenu();
      if (playSound) this.playTone("button");
      this.resize();
    }

    updateMenu() {
      this.bestLevel = clamp(Math.max(this.bestLevel, readInt(STORAGE.bestLevel, 1)), 1, MAX_LEVEL);
      this.bestMoves = readInt(STORAGE.bestMoves, 0);
      dom.continue.classList.toggle("hidden", this.bestLevel <= 1);
      dom.continueLabel.textContent = uiLang() === "en"
        ? t("menu.continueLevel", { level: this.bestLevel })
        : `Lv ${this.bestLevel} 계속하기`;
    }

    refreshLocalized() {
      this.updateMenu();
      this.updateSoundButton();
      if (this.mode === "complete" && this.lastClear) this.applyClearCopy(!!this.lastClear.allClear);
      else if (this.mode === "timeout" && this.lastClear) this.applyFailCopy();
      if (this.rankButtonKey) dom.submitRank.textContent = t(this.rankButtonKey);
      if (this.rankStatusKey) dom.submitStatus.textContent = t(this.rankStatusKey);
      else if (this.rankStatusKey === "") dom.submitStatus.textContent = "";
      if (this.rankView && !dom.rankModal.classList.contains("hidden")) this.renderRankView({ animate: false });
    }

    showLoading(level) {
      if (dom.loadingLevel) dom.loadingLevel.textContent = String(level);
      if (dom.loading) dom.loading.classList.remove("hidden");
      animateLoadingIn();
    }

    hideLoading() {
      if (dom.loading) dom.loading.classList.add("hidden");
    }

    queueResize() {
      if (this.resizeQueued) return;
      this.resizeQueued = true;
      requestAnimationFrame(() => {
        this.resizeQueued = false;
        this.cancelDrag();
        this.resize();
      });
    }

    resize() {
      const viewportW = window.innerWidth;
      const viewportH = window.innerHeight;
      const compact = viewportW < 620;
      const shortLandscape = viewportW > viewportH && viewportH <= 500;
      const topSafe = shortLandscape ? 62 : compact ? 96 : 118;
      const bottomSafe = shortLandscape ? 10 : compact ? 12 : 30;
      const side = compact ? 10 : shortLandscape ? 16 : 32;
      const frameCells = textures[ASSETS.cinematicBoard] ? 1.16 : 0.42;
      const maxBoardW = viewportW - side * 2;
      const maxBoardH = viewportH - topSafe - bottomSafe;
      const rawCell = Math.floor(Math.min(
        maxBoardW / (this.gridW + frameCells * 2),
        maxBoardH / (this.gridH + frameCells * 2)
      ));
      const maxCell = viewportW < 620 ? 66 : 86;
      this.cell = clamp(rawCell, 24, maxCell);
      const visualPad = Math.round(frameCells * this.cell);
      this.boardW = this.cell * this.gridW;
      this.boardH = this.cell * this.gridH;

      const contentW = viewportW;
      const contentH = viewportH;
      if (app.screen.width !== contentW || app.screen.height !== contentH) {
        app.renderer.resize(contentW, contentH);
        app.canvas.style.width = `${contentW}px`;
        app.canvas.style.height = `${contentH}px`;
      }
      dom.container.style.width = `${contentW}px`;
      dom.container.style.height = `${contentH}px`;
      document.documentElement.style.setProperty("--game-width", `${contentW}px`);
      document.documentElement.style.setProperty("--game-height", `${contentH}px`);

      const width = app.screen.width;
      const height = app.screen.height;
      app.stage.hitArea = new PIXI.Rectangle(0, 0, width, height);
      this.bgWash.clear();
      this.bgWash.rect(0, 0, width, height).fill({ color: 0x030712, alpha: 0.5 });
      this.bgWash.rect(0, 0, width, height).fill({ color: 0x07182b, alpha: 0.18 });
      if (this.bgSprite) coverSprite(this.bgSprite, width, height);
      for (const spark of this.bgSparks) {
        spark.x = spark.baseX * width;
        spark.y = spark.baseY * height;
      }

      this.boardX = Math.round((width - this.boardW) / 2);
      const usableHeight = height - topSafe - bottomSafe;
      const decoratedHeight = this.boardH + visualPad * 2;
      this.boardY = Math.round(topSafe + visualPad + Math.max(0, (usableHeight - decoratedHeight) / 2));
      this.boardLayer.position.set(this.boardX, this.boardY);

      if (this.vehicles.length > 0 && !this.animating && this.mode !== "menu") {
        this.cancelTweens({ clearFx: true });
        this.renderBoard();
      }
    }

    renderBoard() {
      for (const vehicle of this.vehicles) {
        vehicle.container = null;
        vehicle._selectRing = null;
      }
      this.fxParticles = [];
      this.exitingVehicle = null;
      clearLayer(this.surfaceLayer);
      clearLayer(this.gridLayer);
      clearLayer(this.vehicleLayer);
      clearLayer(this.fxLayer);
      this.exitBeaconGfx = null;
      this.dragGuideGfx = null;

      const hasCinematicBoard = !!textures[ASSETS.cinematicBoard];
      const pad = Math.round(this.cell * (hasCinematicBoard ? 1.16 : 0.34));

      const platformShadow = new PIXI.Graphics();
      platformShadow.roundRect(-pad * 0.66, -pad * 0.38, this.boardW + pad * 1.32, this.boardH + pad * 1.18, this.cell * 0.34)
        .fill({ color: 0x000000, alpha: hasCinematicBoard ? 0.46 : 0.24 });
      platformShadow.y = this.cell * 0.18;
      this.surfaceLayer.addChild(platformShadow);

      const boardTexture = textures[ASSETS.cinematicBoard];
      if (boardTexture) {
        const surface = new PIXI.Sprite(boardTexture);
        surface.x = -pad;
        surface.y = -pad;
        surface.width = this.boardW + pad * 2;
        surface.height = this.boardH + pad * 2;
        surface.alpha = hasCinematicBoard ? 0.9 : 0.92;
        this.surfaceLayer.addChild(surface);
      } else {
        const fallback = new PIXI.Graphics();
        fallback.roundRect(-pad, -pad, this.boardW + pad * 2, this.boardH + pad * 2, this.cell * 0.2)
          .fill({ color: 0x111a24, alpha: 0.96 });
        this.surfaceLayer.addChild(fallback);
      }

      this.drawTileSurface(hasCinematicBoard);
      this.drawBoardChrome(pad, hasCinematicBoard);
      for (const vehicle of this.vehicles) this.drawVehicle(vehicle);
    }

    drawTileSurface(hasCinematicBoard = false) {
      const base = new PIXI.Graphics();
      base.roundRect(-this.cell * 0.02, -this.cell * 0.02, this.boardW + this.cell * 0.04, this.boardH + this.cell * 0.04, this.cell * 0.08)
        .fill({ color: 0x071018, alpha: hasCinematicBoard ? 0.96 : 0.88 });
      this.surfaceLayer.addChild(base);

      const tileTexture = textures[ASSETS.asphaltTile];
      for (let y = 0; y < this.gridH; y++) {
        for (let x = 0; x < this.gridW; x++) {
          const tx = x * this.cell + this.cell * 0.055;
          const ty = y * this.cell + this.cell * 0.055;
          const size = this.cell * 0.89;
          if (tileTexture) {
            const tile = new PIXI.Sprite(tileTexture);
            tile.x = tx;
            tile.y = ty;
            tile.width = size;
            tile.height = size;
            tile.alpha = 0.94;
            tile.tint = ((x + y) % 3 === 0) ? 0xf6fbff : ((x * 7 + y * 11) % 4 === 0 ? 0xe9f2f7 : 0xffffff);
            this.surfaceLayer.addChild(tile);
          } else {
            const fallback = new PIXI.Graphics();
            fallback.roundRect(tx, ty, size, size, this.cell * 0.05)
              .fill({ color: 0x111a22, alpha: 0.96 });
            this.surfaceLayer.addChild(fallback);
          }
        }
      }
    }

    drawBoardChrome(pad, hasCinematicBoard = false) {
      const g = new PIXI.Graphics();
      const lineColor = 0xd9e7ed;
      const exitY = this.exitRow * this.cell;
      const exitGapY = exitY + this.cell * 0.08;
      const exitGapH = this.cell * 0.84;

      g.roundRect(-pad * 0.72, -pad * 0.46, this.boardW + pad * 1.44, this.boardH + pad * 1.1, this.cell * 0.22)
        .stroke({ width: Math.max(2, this.cell * 0.04), color: 0x79eaff, alpha: hasCinematicBoard ? 0.2 : 0.28 });
      g.roundRect(0, 0, this.boardW, this.boardH, this.cell * 0.08)
        .fill({ color: 0x07101b, alpha: hasCinematicBoard ? 0.08 : 0.2 })
        .stroke({ width: Math.max(2, this.cell * 0.035), color: 0xf3f8ff, alpha: hasCinematicBoard ? 0.18 : 0.3 });

      for (let x = 1; x < this.gridW; x++) {
        g.moveTo(x * this.cell, 0).lineTo(x * this.cell, this.boardH)
          .stroke({ width: Math.max(1, this.cell * 0.012), color: lineColor, alpha: hasCinematicBoard ? 0.08 : 0.14 });
      }
      for (let y = 1; y < this.gridH; y++) {
        g.moveTo(0, y * this.cell).lineTo(this.boardW, y * this.cell)
          .stroke({ width: Math.max(1, this.cell * 0.012), color: lineColor, alpha: hasCinematicBoard ? 0.08 : 0.14 });
      }

      for (let y = 0; y < this.gridH; y++) {
        for (let x = 0; x < this.gridW; x++) {
          g.roundRect(x * this.cell + this.cell * 0.1, y * this.cell + this.cell * 0.1, this.cell * 0.8, this.cell * 0.8, this.cell * 0.05)
            .stroke({ width: Math.max(1, this.cell * 0.012), color: 0xdfe8ef, alpha: hasCinematicBoard ? 0.2 : 0.1 });
        }
      }

      if (hasCinematicBoard) {
        g.roundRect(-this.cell * 1.02, exitY + this.cell * 0.1, this.cell * 0.94, this.cell * 0.8, this.cell * 0.16)
          .fill({ color: 0x110b04, alpha: 0.56 })
          .stroke({ width: Math.max(1, this.cell * 0.02), color: 0xffc34a, alpha: 0.34 });
        g.roundRect(-this.cell * 1.1, exitY + this.cell * 0.2, this.cell, this.cell * 0.6, this.cell * 0.18)
          .fill({ color: 0xffb931, alpha: 0.11 });
      }
      g.rect(-this.cell * 0.16, exitGapY, this.cell * 0.2, exitGapH)
        .fill({ color: 0x07101b, alpha: hasCinematicBoard ? 0.82 : 0.92 });
      g.roundRect(-this.cell * 0.86, exitY + this.cell * 0.1, this.cell * 0.72, this.cell * 0.8, this.cell * 0.12)
        .fill({ color: hasCinematicBoard ? 0x1d1405 : 0x0d2d35, alpha: hasCinematicBoard ? 0.24 : 0.78 })
        .stroke({ width: Math.max(2, this.cell * 0.03), color: hasCinematicBoard ? 0xffc34a : 0x68f5ff, alpha: hasCinematicBoard ? 0.48 : 0.76 });
      g.roundRect(-this.cell * 1.16, exitY + this.cell * 0.18, this.cell * 1.04, this.cell * 0.64, this.cell * 0.18)
        .fill({ color: 0xffb931, alpha: hasCinematicBoard ? 0.14 : 0.08 });
      for (let i = 0; i < 3; i++) {
        const cx = -this.cell * (0.52 + i * 0.22);
        g.moveTo(cx + this.cell * 0.08, exitY + this.cell * 0.3)
          .lineTo(cx - this.cell * 0.08, exitY + this.cell * 0.5)
          .lineTo(cx + this.cell * 0.08, exitY + this.cell * 0.7)
          .stroke({ width: Math.max(3, this.cell * 0.065), color: 0xffc34a, alpha: 0.94 - i * 0.12, cap: "round", join: "round" });
      }

      this.drawRimLights(g, pad);

      this.gridLayer.addChild(g);

      this.exitBeaconGfx = new PIXI.Graphics();
      this.gridLayer.addChild(this.exitBeaconGfx);

      this.dragGuideGfx = new PIXI.Graphics();
      this.gridLayer.addChild(this.dragGuideGfx);
      this.drawExitBeacon();
    }

    drawRimLights(g, pad) {
      const lightW = this.cell * 0.5;
      const lightH = Math.max(3, this.cell * 0.06);
      const amber = 0xffb63f;
      const cyan = 0x5eeeff;
      for (let i = 0; i < 4; i++) {
        const x = this.boardW * (0.16 + i * 0.23);
        g.roundRect(x, -pad * 0.76, lightW, lightH, lightH * 0.5).fill({ color: amber, alpha: 0.48 });
        g.roundRect(x, this.boardH + pad * 0.62, lightW, lightH, lightH * 0.5).fill({ color: amber, alpha: 0.38 });
      }
      g.roundRect(-pad * 0.86, -pad * 0.6, lightW, lightH, lightH * 0.5).fill({ color: cyan, alpha: 0.48 });
      g.roundRect(this.boardW + pad * 0.36, -pad * 0.6, lightW, lightH, lightH * 0.5).fill({ color: cyan, alpha: 0.42 });
      g.roundRect(-pad * 0.86, this.boardH + pad * 0.48, lightW, lightH, lightH * 0.5).fill({ color: cyan, alpha: 0.42 });
      g.roundRect(this.boardW + pad * 0.36, this.boardH + pad * 0.48, lightW, lightH, lightH * 0.5).fill({ color: cyan, alpha: 0.42 });
    }

    drawVehicle(vehicle) {
      const container = new PIXI.Container();
      container.eventMode = "static";
      container.cursor = "grab";
      container.vehicleId = vehicle.id;
      container.zIndex = vehicle.target ? 10 : 1;
      vehicle.container = container;
      container.position.set(vehicle.x * this.cell, vehicle.y * this.cell);
      const maxHitPad = Math.max(0, this.cell * 0.25);
      const hitPadX = vehicle.axis === "V" ? Math.min(maxHitPad, Math.max(0, (44 - this.cell) / 2)) : 0;
      const hitPadY = vehicle.axis === "H" ? Math.min(maxHitPad, Math.max(0, (44 - this.cell) / 2)) : 0;
      container.hitArea = new PIXI.Rectangle(
        -hitPadX,
        -hitPadY,
        vehicle.w * this.cell + hitPadX * 2,
        vehicle.h * this.cell + hitPadY * 2
      );

      drawCar(container, vehicle, this.cell);
      container.on("pointerdown", event => this.beginDrag(event, vehicle));
      container.on("pointercancel", event => this.cancelPointer(event));
      this.vehicleLayer.addChild(container);
    }

    beginDrag(event, vehicle) {
      if (this.mode !== "playing" || this.animating || this.drag) return;
      if (event.nativeEvent && event.nativeEvent.cancelable) event.nativeEvent.preventDefault();
      this.playTone("dragStart");
      const range = this.getMoveRange(vehicle);
      this.drag = {
        vehicle,
        pointerId: event.pointerId,
        startX: event.global.x,
        startY: event.global.y,
        originX: vehicle.x,
        originY: vehicle.y,
        lastSparkX: vehicle.container.x,
        lastSparkY: vehicle.container.y,
        range,
      };
      vehicle.container.cursor = "grabbing";
      vehicle.container.zIndex = 20;
      vehicle.container.alpha = 1;
      this.setVehicleSelectionHighlight(vehicle, true);
      this.drawDragLaneGuide(vehicle, range);
      app.stage.on("pointermove", this.boundMove || (this.boundMove = event => this.moveDrag(event)));
      app.stage.on("pointerup", this.boundEnd || (this.boundEnd = event => this.endDrag(event)));
      app.stage.on("pointerupoutside", this.boundEnd);
      app.stage.on("pointercancel", this.boundCancel || (this.boundCancel = event => this.cancelPointer(event)));
    }

    cancelPointer(event) {
      if (!this.drag || event.pointerId !== this.drag.pointerId) return;
      this.cancelDrag();
    }

    cancelDrag() {
      if (!this.drag) return;
      app.stage.off("pointermove", this.boundMove);
      app.stage.off("pointerup", this.boundEnd);
      app.stage.off("pointerupoutside", this.boundEnd);
      app.stage.off("pointercancel", this.boundCancel);
      const vehicle = this.drag.vehicle;
      this.clearDragLaneGuide();
      if (vehicle && vehicle.container && !vehicle.container.destroyed) {
        vehicle.container.position.set(vehicle.x * this.cell, vehicle.y * this.cell);
        vehicle.container.cursor = "grab";
        vehicle.container.alpha = 1;
        vehicle.container.zIndex = vehicle.target ? 10 : 1;
        this.setVehicleSelectionHighlight(vehicle, false);
      }
      this.drag = null;
    }

    cancelTweens({ clearFx = false } = {}) {
      this.tweens = [];
      for (const tween of this.gsapTweens) tween.kill();
      this.gsapTweens.clear();
      if (clearFx) {
        this.fxParticles = [];
        this.exitingVehicle = null;
        this.shakePower = 0;
        if (this.boardLayer) this.boardLayer.position.set(this.boardX || 0, this.boardY || 0);
        this.clearDragLaneGuide();
        if (this.fxLayer) clearLayer(this.fxLayer);
      }
    }

    clearOverlayFx() {
      this.overlayParticles = [];
      this.timeoutFlashAlpha = 0;
      this.lowTimeOverlayGfx = null;
      if (this.overlayFxLayer) clearLayer(this.overlayFxLayer);
    }

    trackGsapTween(tween) {
      if (!tween) return tween;
      this.gsapTweens.add(tween);
      return tween;
    }

    releaseGsapTween(tween) {
      this.gsapTweens.delete(tween);
    }

    moveDrag(event) {
      if (!this.drag || event.pointerId !== this.drag.pointerId) return;
      const { vehicle, originX, originY, startX, startY, range } = this.drag;
      const prevX = vehicle.container.x;
      const prevY = vehicle.container.y;
      if (vehicle.axis === "H") {
        vehicle.container.x = clamp(
          originX * this.cell + (event.global.x - startX),
          range.min * this.cell,
          range.max * this.cell
        );
      } else {
        vehicle.container.y = clamp(
          originY * this.cell + (event.global.y - startY),
          range.min * this.cell,
          range.max * this.cell
        );
      }
      const dx = vehicle.container.x - this.drag.lastSparkX;
      const dy = vehicle.container.y - this.drag.lastSparkY;
      const movedDist = Math.hypot(dx, dy);
      const now = performance.now();
      if (movedDist >= 6 && now - this.lastTrailAt >= 35 && !prefersReducedMotion()) {
        this.lastTrailAt = now;
        this.drag.lastSparkX = vehicle.container.x;
        this.drag.lastSparkY = vehicle.container.y;
        this.spawnDragTrail(vehicle, vehicle.container.x - prevX, vehicle.container.y - prevY);
      }
    }

    endDrag(event) {
      if (!this.drag || event.pointerId !== this.drag.pointerId) return;
      const { vehicle, originX, originY, range } = this.drag;
      app.stage.off("pointermove", this.boundMove);
      app.stage.off("pointerup", this.boundEnd);
      app.stage.off("pointerupoutside", this.boundEnd);
      app.stage.off("pointercancel", this.boundCancel);
      this.clearDragLaneGuide();

      let moved = false;
      let movedCells = 0;
      if (vehicle.axis === "H") {
        const nextX = clamp(Math.round(vehicle.container.x / this.cell), range.min, range.max);
        vehicle.x = nextX;
        vehicle.container.x = nextX * this.cell;
        moved = nextX !== originX;
        movedCells = Math.abs(nextX - originX);
      } else {
        const nextY = clamp(Math.round(vehicle.container.y / this.cell), range.min, range.max);
        vehicle.y = nextY;
        vehicle.container.y = nextY * this.cell;
        moved = nextY !== originY;
        movedCells = Math.abs(nextY - originY);
      }

      vehicle.container.cursor = "grab";
      vehicle.container.alpha = 1;
      vehicle.container.zIndex = vehicle.target ? 10 : 1;
      this.setVehicleSelectionHighlight(vehicle, false);
      this.drag = null;

      if (!moved) {
        if (range.max === range.min) this.blockPulse(vehicle);
        return;
      }

      this.moves += 1;
      this.updateHud();
      this.playTone(vehicle.target ? "targetMove" : "move", clamp(0.26 + movedCells * 0.18, 0.35, 0.95));
      this.spawnSnapEffect(vehicle, movedCells);

      if (vehicle.target && this.canTargetExit()) {
        this.exitTarget(vehicle);
      }
    }

    getMoveRange(vehicle) {
      const occupied = makeVehicleOccupancy(this.vehicles, vehicle.id);
      if (vehicle.axis === "H") {
        let min = vehicle.x;
        while (min > 0 && !occupied.has(key(min - 1, vehicle.y))) min -= 1;
        let max = vehicle.x;
        while (max + vehicle.w < this.gridW && !occupied.has(key(max + vehicle.w, vehicle.y))) max += 1;
        return { min, max };
      }

      let min = vehicle.y;
      while (min > 0 && !occupied.has(key(vehicle.x, min - 1))) min -= 1;
      let max = vehicle.y;
      while (max + vehicle.h < this.gridH && !occupied.has(key(vehicle.x, max + vehicle.h))) max += 1;
      return { min, max };
    }

    canTargetExit() {
      const target = this.vehicles.find(vehicle => vehicle.target);
      if (!target || target.axis !== "H") return false;
      if (target.x > 0) return false;
      const occupied = makeVehicleOccupancy(this.vehicles, target.id);
      for (let x = 0; x < target.x; x++) {
        if (occupied.has(key(x, target.y))) return false;
      }
      return true;
    }

    exitTarget(vehicle) {
      this.animating = true;
      vehicle.container.eventMode = "none";
      const startX = vehicle.container.x;
      const endX = -this.cell * 1.9;
      this.exitingVehicle = vehicle;
      this.spawnExitGlow(vehicle);
      this.shakeBoard(5);
      this.playTone("exit", 0.95);
      if (motionEnabled()) {
        const gsap = window.gsap;
        let timeline;
        timeline = gsap.timeline({
          onComplete: () => {
            this.releaseGsapTween(timeline);
            this.exitingVehicle = null;
            if (vehicle.container.parent) this.vehicleLayer.removeChild(vehicle.container);
            this.completeLevel();
          },
          onInterrupt: () => {
            this.exitingVehicle = null;
            this.releaseGsapTween(timeline);
          },
        });
        timeline.to(vehicle.container, {
          x: endX,
          duration: 0.68,
          ease: "power3.inOut",
        }, 0);
        timeline.to(vehicle.container, {
          alpha: 0,
          duration: 0.22,
          ease: "power2.in",
        }, 0.46);
        this.trackGsapTween(timeline);
        return;
      }
      this.tweens.push({
        duration: 680,
        elapsed: 0,
        update: t => {
          const eased = easeOutCubic(t);
          vehicle.container.x = startX + (endX - startX) * eased;
          vehicle.container.alpha = 1 - clamp((t - 0.68) / 0.32, 0, 1);
          return t >= 1;
        },
        done: () => {
          this.exitingVehicle = null;
          if (vehicle.container.parent) this.vehicleLayer.removeChild(vehicle.container);
          this.completeLevel();
        },
      });
    }

    spawnExitGlow(vehicle) {
      const y = (vehicle.y + 0.5) * this.cell;
      const g = new PIXI.Graphics();
      this.fxLayer.addChild(g);
      this.spawnRingEffect(0, y, 0xffd05a, this.cell * 1.5, 420);
      if (!prefersReducedMotion()) {
        for (let i = 0; i < 14; i++) {
          const ang = Math.PI + (Math.random() - 0.5) * 1.1;
          const spd = 2.4 + Math.random() * 4.2;
          this.addFxParticle({
            x: this.cell * 0.12,
            y: y + (Math.random() - 0.5) * this.cell * 0.5,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd * 0.6,
            size: 2.5 + Math.random() * 3.5,
            color: i % 2 === 0 ? 0xffd05a : 0xffffff,
            life: 280 + Math.random() * 200,
            alpha: 0.95,
          });
        }
      }
      const drawSweep = (t) => {
        g.clear();
        const alpha = 1 - t;
        const beamW = this.cell * (1.45 + t * 0.85);
        g.roundRect(-this.cell * 1.25 - t * this.cell * 0.3, y - this.cell * 0.46, beamW, this.cell * 0.92, this.cell * 0.18)
          .fill({ color: 0xffd05a, alpha: 0.24 * alpha });
        g.roundRect(-this.cell * 1.1, y - this.cell * 0.24, beamW * 0.85, this.cell * 0.48, this.cell * 0.12)
          .fill({ color: 0xfff3b8, alpha: 0.22 * alpha });
        g.moveTo(this.cell * 0.22, y).lineTo(-this.cell * 1.05, y)
          .stroke({ width: Math.max(4, this.cell * 0.09), color: 0xffd05a, alpha: 0.95 * alpha, cap: "round" });
      };
      if (motionEnabled()) {
        const state = { t: 0 };
        let tween;
        tween = window.gsap.to(state, {
          t: 1,
          duration: 0.7,
          ease: "none",
          onUpdate: () => drawSweep(state.t),
          onComplete: () => {
            this.releaseGsapTween(tween);
            if (g.parent) this.fxLayer.removeChild(g);
            if (!g.destroyed) g.destroy();
          },
          onInterrupt: () => {
            this.releaseGsapTween(tween);
            if (g.parent) this.fxLayer.removeChild(g);
            if (!g.destroyed) g.destroy();
          },
        });
        this.trackGsapTween(tween);
        return;
      }
      this.tweens.push({
        duration: 700,
        elapsed: 0,
        update: t => {
          drawSweep(t);
          return t >= 1;
        },
        done: () => {
          if (g.parent) this.fxLayer.removeChild(g);
          if (!g.destroyed) g.destroy();
        },
      });
    }

    blockPulse(vehicle) {
      this.playTone("blocked");
      this.showToast(t("toast.blocked"));
      this.spawnBlockImpact(vehicle);
      this.shakeBoard(3.5);
      const originalX = vehicle.x * this.cell;
      const originalY = vehicle.y * this.cell;
      vehicle.container.position.set(originalX, originalY);
      if (motionEnabled()) {
        const state = { t: 0 };
        let tween;
        tween = window.gsap.to(state, {
          t: 1,
          duration: 0.22,
          ease: "none",
          onUpdate: () => {
            const wobble = Math.sin(state.t * Math.PI * 5) * (1 - state.t) * this.cell * 0.05;
            if (vehicle.axis === "H") vehicle.container.x = originalX + wobble;
            else vehicle.container.y = originalY + wobble;
          },
          onComplete: () => {
            this.releaseGsapTween(tween);
            vehicle.container.position.set(originalX, originalY);
          },
          onInterrupt: () => this.releaseGsapTween(tween),
        });
        this.trackGsapTween(tween);
        return;
      }
      this.tweens.push({
        duration: 220,
        elapsed: 0,
        update: t => {
          const wobble = Math.sin(t * Math.PI * 5) * (1 - t) * this.cell * 0.05;
          if (vehicle.axis === "H") vehicle.container.x = originalX + wobble;
          else vehicle.container.y = originalY + wobble;
          return t >= 1;
        },
        done: () => vehicle.container.position.set(originalX, originalY),
      });
    }

    shakeBoard(amount) {
      if (prefersReducedMotion()) return;
      this.shakePower = Math.max(this.shakePower || 0, amount);
    }

    setVehicleSelectionHighlight(vehicle, active) {
      if (!vehicle || !vehicle.container || vehicle.container.destroyed) return;
      if (vehicle._selectRing && vehicle._selectRing.parent) {
        vehicle._selectRing.parent.removeChild(vehicle._selectRing);
        if (!vehicle._selectRing.destroyed) vehicle._selectRing.destroy();
        vehicle._selectRing = null;
      }
      if (!active) return;
      const w = vehicle.w * this.cell;
      const h = vehicle.h * this.cell;
      const inset = this.cell * 0.04;
      const color = vehicle.target ? 0xffd36b : 0x67e8f9;
      const ring = new PIXI.Graphics();
      ring.roundRect(inset, inset, w - inset * 2, h - inset * 2, this.cell * 0.18)
        .stroke({ width: Math.max(2.5, this.cell * 0.045), color, alpha: 0.9 })
        .fill({ color, alpha: 0.1 });
      vehicle.container.addChildAt(ring, 0);
      vehicle._selectRing = ring;
    }

    drawDragLaneGuide(vehicle, range) {
      if (!this.dragGuideGfx || this.dragGuideGfx.destroyed) return;
      const g = this.dragGuideGfx;
      g.clear();
      const pad = this.cell * 0.09;
      const color = vehicle.target ? 0xffc64a : 0x5fefff;
      if (vehicle.axis === "H") {
        const minPx = range.min * this.cell + pad;
        const maxPx = (range.max + vehicle.w) * this.cell - pad;
        const y = vehicle.y * this.cell + pad;
        const h = vehicle.h * this.cell - pad * 2;
        const w = Math.max(this.cell * 0.5, maxPx - minPx);
        g.roundRect(minPx, y, w, h, this.cell * 0.16)
          .fill({ color, alpha: range.max > range.min ? 0.12 : 0.08 })
          .stroke({ width: Math.max(1.5, this.cell * 0.028), color, alpha: range.max > range.min ? 0.55 : 0.4 });
        if (range.min < vehicle.x) {
          const cx = minPx + this.cell * 0.22;
          const cy = y + h * 0.5;
          g.moveTo(cx + 6, cy - 6).lineTo(cx, cy).lineTo(cx + 6, cy + 6)
            .stroke({ width: 2.2, color, alpha: 0.8, cap: "round", join: "round" });
        }
        if (range.max > vehicle.x) {
          const cx = minPx + w - this.cell * 0.22;
          const cy = y + h * 0.5;
          g.moveTo(cx - 6, cy - 6).lineTo(cx, cy).lineTo(cx - 6, cy + 6)
            .stroke({ width: 2.2, color, alpha: 0.8, cap: "round", join: "round" });
        }
      } else {
        const minPx = range.min * this.cell + pad;
        const maxPx = (range.max + vehicle.h) * this.cell - pad;
        const x = vehicle.x * this.cell + pad;
        const w = vehicle.w * this.cell - pad * 2;
        const h = Math.max(this.cell * 0.5, maxPx - minPx);
        g.roundRect(x, minPx, w, h, this.cell * 0.16)
          .fill({ color, alpha: range.max > range.min ? 0.12 : 0.08 })
          .stroke({ width: Math.max(1.5, this.cell * 0.028), color, alpha: range.max > range.min ? 0.55 : 0.4 });
        if (range.min < vehicle.y) {
          const cx = x + w * 0.5;
          const cy = minPx + this.cell * 0.22;
          g.moveTo(cx - 6, cy + 6).lineTo(cx, cy).lineTo(cx + 6, cy + 6)
            .stroke({ width: 2.2, color, alpha: 0.8, cap: "round", join: "round" });
        }
        if (range.max > vehicle.y) {
          const cx = x + w * 0.5;
          const cy = minPx + h - this.cell * 0.22;
          g.moveTo(cx - 6, cy - 6).lineTo(cx, cy).lineTo(cx + 6, cy - 6)
            .stroke({ width: 2.2, color, alpha: 0.8, cap: "round", join: "round" });
        }
      }
    }

    clearDragLaneGuide() {
      if (this.dragGuideGfx && !this.dragGuideGfx.destroyed) this.dragGuideGfx.clear();
    }

    drawExitBeacon() {
      if (!this.exitBeaconGfx || this.exitBeaconGfx.destroyed) return;
      const g = this.exitBeaconGfx;
      g.clear();
      if (this.mode !== "playing") return;
      const ready = this.canTargetExit();
      const pulse = 0.5 + 0.5 * Math.sin(this.fxClock * (ready ? 7.5 : 3.2));
      const exitY = this.exitRow * this.cell;
      const cy = exitY + this.cell * 0.5;
      g.roundRect(-this.cell * 0.94, exitY + this.cell * 0.12, this.cell * 0.82, this.cell * 0.76, this.cell * 0.14)
        .fill({ color: ready ? 0xffe066 : 0xffb931, alpha: (ready ? 0.2 : 0.07) + pulse * (ready ? 0.18 : 0.08) });
      const phase = (this.fxClock * (ready ? 2.6 : 1.35)) % 1;
      for (let i = 0; i < 3; i++) {
        const shift = ((i / 3) + phase) % 1;
        const cx = -this.cell * (0.28 + shift * 0.62);
        const alpha = Math.sin(shift * Math.PI) * (ready ? 0.95 : 0.55);
        g.moveTo(cx + this.cell * 0.08, cy - this.cell * 0.17)
          .lineTo(cx - this.cell * 0.07, cy)
          .lineTo(cx + this.cell * 0.08, cy + this.cell * 0.17)
          .stroke({ width: Math.max(2.5, this.cell * 0.055), color: ready ? 0xfff3b0 : 0xffc34a, alpha, cap: "round", join: "round" });
      }
    }

    addFxParticle(cfg) {
      if (prefersReducedMotion() || !this.fxLayer) return;
      if (this.fxParticles.length >= 120) {
        const old = this.fxParticles.shift();
        if (old && old.g) {
          if (old.g.parent) old.g.parent.removeChild(old.g);
          if (!old.g.destroyed) old.g.destroy();
        }
      }
      const g = new PIXI.Graphics();
      if (cfg.kind === "ring") {
        g.circle(0, 0, cfg.baseRadius || 10).stroke({ width: cfg.strokeWidth || 2.5, color: cfg.color, alpha: 1 });
      } else if (cfg.kind === "rect") {
        g.roundRect(-cfg.size * 0.7, -cfg.size * 0.4, cfg.size * 1.4, cfg.size * 0.8, 1.5).fill({ color: cfg.color, alpha: 1 });
      } else {
        g.circle(0, 0, cfg.size || 3).fill({ color: cfg.color, alpha: 1 });
      }
      g.x = cfg.x;
      g.y = cfg.y;
      g.alpha = cfg.alpha ?? 0.9;
      g.rotation = cfg.rot || 0;
      this.fxLayer.addChild(g);
      this.fxParticles.push({
        g,
        vx: cfg.vx || 0,
        vy: cfg.vy || 0,
        vr: cfg.vr || 0,
        drag: cfg.drag ?? 0.92,
        gravity: cfg.gravity || 0,
        life: cfg.life || 300,
        maxLife: cfg.life || 300,
        alpha: cfg.alpha ?? 0.9,
        kind: cfg.kind || "dot",
        grow: cfg.grow || 1.8,
      });
    }

    spawnRingEffect(x, y, color, targetRadius, life = 320) {
      if (prefersReducedMotion()) return;
      this.addFxParticle({
        kind: "ring",
        x,
        y,
        color,
        baseRadius: Math.max(6, targetRadius * 0.28),
        strokeWidth: Math.max(2, this.cell * 0.045),
        grow: 2.6,
        life,
        alpha: 0.85,
      });
    }

    spawnDragTrail(vehicle, dx, dy) {
      if (prefersReducedMotion()) return;
      const w = vehicle.w * this.cell;
      const h = vehicle.h * this.cell;
      const cx = vehicle.container.x + w * 0.5;
      const cy = vehicle.container.y + h * 0.5;
      const color = vehicle.target ? 0xffd166 : 0x79eaff;
      const dirX = Math.sign(dx);
      const dirY = Math.sign(dy);
      for (let i = 0; i < 2; i++) {
        const spread = (Math.random() - 0.5) * this.cell * 0.42;
        const px = vehicle.axis === "H"
          ? cx - dirX * (w * 0.42) + (Math.random() - 0.5) * 4
          : cx + spread;
        const py = vehicle.axis === "H"
          ? cy + spread
          : cy - dirY * (h * 0.42) + (Math.random() - 0.5) * 4;
        this.addFxParticle({
          x: px,
          y: py,
          vx: -dirX * (0.4 + Math.random() * 0.8) + (Math.random() - 0.5) * 0.5,
          vy: -dirY * (0.4 + Math.random() * 0.8) + (Math.random() - 0.5) * 0.5,
          size: 2 + Math.random() * 2,
          color: i === 0 ? color : 0xcbd5e1,
          life: 210 + Math.random() * 90,
          alpha: 0.58,
        });
      }
    }

    spawnSnapEffect(vehicle, movedCells) {
      if (prefersReducedMotion()) return;
      const cx = (vehicle.x + vehicle.w * 0.5) * this.cell;
      const cy = (vehicle.y + vehicle.h * 0.5) * this.cell;
      const palette = vehicle.target ? CAR_PALETTE[0] : CAR_PALETTE[vehicle.colorIndex % CAR_PALETTE.length];
      const accent = vehicle.target ? 0xffd36b : (palette ? palette.glow : 0x5fefff);
      this.spawnRingEffect(cx, cy, accent, Math.max(vehicle.w, vehicle.h) * this.cell * 0.52, 260);
      const count = Math.min(12, 5 + movedCells * 2);
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.35;
        const speed = 1.1 + Math.random() * 1.9;
        this.addFxParticle({
          x: cx + Math.cos(angle) * this.cell * 0.25,
          y: cy + Math.sin(angle) * this.cell * 0.25,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: 2 + Math.random() * 2,
          color: i % 3 === 0 ? 0xffffff : accent,
          life: 240 + Math.random() * 100,
          alpha: 0.82,
        });
      }
    }

    spawnBlockImpact(vehicle) {
      if (prefersReducedMotion()) return;
      const cx = (vehicle.x + vehicle.w * 0.5) * this.cell;
      const cy = (vehicle.y + vehicle.h * 0.5) * this.cell;
      this.spawnRingEffect(cx, cy, 0xff5a6e, this.cell * 0.72, 260);
      for (let i = 0; i < 10; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 1.6 + Math.random() * 2.6;
        this.addFxParticle({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          size: 2.2 + Math.random() * 2.2,
          color: i % 2 === 0 ? 0xff6b7a : 0xffd166,
          life: 220 + Math.random() * 120,
          alpha: 0.95,
        });
      }
    }

    spawnClearCelebration(isFinalLevel) {
      if (prefersReducedMotion() || !this.overlayFxLayer) return;
      const width = app.screen.width || window.innerWidth;
      const height = app.screen.height || window.innerHeight;
      const cx = width * 0.5;
      const cy = height * 0.44;
      const colors = [0xffd166, 0x5fefff, 0xff6b8b, 0x6ee7b7, 0xc4b5fd, 0xffffff];
      const count = isFinalLevel ? 72 : 46;
      for (let i = 0; i < count; i++) {
        if (this.overlayParticles.length >= 90) {
          const old = this.overlayParticles.shift();
          if (old && old.g) {
            if (old.g.parent) old.g.parent.removeChild(old.g);
            if (!old.g.destroyed) old.g.destroy();
          }
        }
        const angle = -Math.PI * 0.5 + (Math.random() - 0.5) * Math.PI * 1.4;
        const speed = 2.8 + Math.random() * 6.2;
        const color = colors[i % colors.length];
        const size = 4 + Math.random() * 4.5;
        const g = new PIXI.Graphics();
        if (i % 4 === 0) g.circle(0, 0, size * 0.55).fill({ color, alpha: 1 });
        else g.roundRect(-size * 0.65, -size * 0.35, size * 1.3, size * 0.7, 1.5).fill({ color, alpha: 1 });
        g.x = cx + (Math.random() - 0.5) * Math.min(width * 0.3, 180);
        g.y = cy + (Math.random() - 0.5) * 40;
        g.rotation = Math.random() * Math.PI * 2;
        this.overlayFxLayer.addChild(g);
        this.overlayParticles.push({
          g,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 1.5,
          vr: (Math.random() - 0.5) * 0.24,
          gravity: 0.14,
          drag: 0.985,
          life: 1100 + Math.random() * 600,
          maxLife: 1700,
        });
      }
    }

    updateFxParticles(dt) {
      const step = dt / 16.667;
      for (let i = this.fxParticles.length - 1; i >= 0; i--) {
        const p = this.fxParticles[i];
        p.life -= dt;
        if (p.life <= 0 || !p.g || p.g.destroyed) {
          if (p.g && p.g.parent) p.g.parent.removeChild(p.g);
          if (p.g && !p.g.destroyed) p.g.destroy();
          this.fxParticles.splice(i, 1);
          continue;
        }
        const progress = 1 - p.life / p.maxLife;
        if (p.kind === "ring") {
          p.g.scale.set(1 + progress * p.grow);
          p.g.alpha = (1 - progress) * p.alpha;
        } else {
          const damp = Math.pow(p.drag, step);
          p.vx *= damp;
          p.vy = (p.vy + p.gravity * step) * damp;
          p.g.x += p.vx * step;
          p.g.y += p.vy * step;
          p.g.rotation += p.vr * step;
          p.g.alpha = (1 - progress) * p.alpha;
          p.g.scale.set(1 - progress * 0.35);
        }
      }

      for (let i = this.overlayParticles.length - 1; i >= 0; i--) {
        const p = this.overlayParticles[i];
        p.life -= dt;
        if (p.life <= 0 || !p.g || p.g.destroyed) {
          if (p.g && p.g.parent) p.g.parent.removeChild(p.g);
          if (p.g && !p.g.destroyed) p.g.destroy();
          this.overlayParticles.splice(i, 1);
          continue;
        }
        const damp = Math.pow(p.drag, step);
        p.vx *= damp;
        p.vy = (p.vy + p.gravity * step) * damp;
        p.g.x += p.vx * step;
        p.g.y += p.vy * step;
        p.g.rotation += p.vr * step;
        p.g.alpha = Math.min(1, p.life / 400);
      }

      if (this.exitingVehicle && this.exitingVehicle.container && !this.exitingVehicle.container.destroyed && !prefersReducedMotion()) {
        const v = this.exitingVehicle;
        this.addFxParticle({
          x: v.container.x + v.w * this.cell * 0.85,
          y: v.container.y + v.h * this.cell * 0.5 + (Math.random() - 0.5) * this.cell * 0.34,
          vx: 1.8 + Math.random() * 2.4,
          vy: (Math.random() - 0.5) * 0.9,
          size: 2.5 + Math.random() * 3,
          color: Math.random() < 0.5 ? 0xffd05a : 0xff7b39,
          life: 200 + Math.random() * 120,
          alpha: 0.9,
        });
      }
    }

    updateLowTimeAndTimeoutOverlay(dt, width, height) {
      const showLowTime = this.mode === "playing" && this.timeLeft > 0 && this.timeLeft <= 5 && !prefersReducedMotion();
      if (this.timeoutFlashAlpha > 0) {
        this.timeoutFlashAlpha = Math.max(0, this.timeoutFlashAlpha - dt * 0.0022);
      }
      if (!showLowTime && this.timeoutFlashAlpha <= 0) {
        if (this.lowTimeOverlayGfx && !this.lowTimeOverlayGfx.destroyed) {
          this.lowTimeOverlayGfx.visible = false;
        }
        return;
      }
      if (!this.lowTimeOverlayGfx || this.lowTimeOverlayGfx.destroyed) {
        this.lowTimeOverlayGfx = new PIXI.Graphics();
        this.overlayFxLayer.addChildAt(this.lowTimeOverlayGfx, 0);
      }
      const g = this.lowTimeOverlayGfx;
      g.visible = true;
      g.clear();
      if (showLowTime) {
        const urgency = clamp((5 - this.timeLeft) / 5, 0, 1);
        const pulse = 0.5 + 0.5 * Math.sin(this.fxClock * (7 + urgency * 7));
        const borderAlpha = 0.14 + pulse * (0.14 + urgency * 0.18);
        const thick = Math.max(6, Math.min(width, height) * 0.02);
        g.rect(0, 0, width, height).stroke({ width: thick * 2, color: 0xff3b5c, alpha: borderAlpha });
      }
      if (this.timeoutFlashAlpha > 0) {
        g.rect(0, 0, width, height).fill({ color: 0xff2b4a, alpha: this.timeoutFlashAlpha * 0.36 });
      }
    }

    update(deltaMS) {
      const dt = clamp(Number.isFinite(deltaMS) ? deltaMS : 0, 0, 100);
      this.fxClock += dt * 0.001;
      const width = app.screen.width;
      const height = app.screen.height;
      for (const spark of this.bgSparks) {
        spark.phase += dt * spark.speed;
        spark.x = spark.baseX * width + Math.sin(spark.phase) * 10;
        spark.y = spark.baseY * height + Math.cos(spark.phase * 0.8) * 7;
      }

      if (this.mode === "playing") {
        this.drawExitBeacon();
      } else if (this.exitBeaconGfx && !this.exitBeaconGfx.destroyed) {
        this.exitBeaconGfx.clear();
      }
      this.updateFxParticles(dt);
      this.updateLowTimeAndTimeoutOverlay(dt, width, height);

      if (this.shakePower > 0.2 && this.boardLayer) {
        const sx = (Math.random() - 0.5) * this.shakePower * 2;
        const sy = (Math.random() - 0.5) * this.shakePower * 2;
        this.boardLayer.position.set(this.boardX + sx, this.boardY + sy);
        this.shakePower *= Math.pow(0.84, dt / 16.667);
      } else if (this.boardLayer && (this.shakePower > 0)) {
        this.shakePower = 0;
        this.boardLayer.position.set(this.boardX, this.boardY);
      }

      for (let i = this.tweens.length - 1; i >= 0; i--) {
        const tween = this.tweens[i];
        tween.elapsed += dt;
        const t = clamp(tween.elapsed / tween.duration, 0, 1);
        if (tween.update(t)) {
          if (tween.done) tween.done();
          this.tweens.splice(i, 1);
        }
      }

      if (this.mode === "playing" && !this.animating) {
        const prevSec = Math.ceil(Math.max(0, this.timeLeft));
        const prevLow = prevSec <= 5;
        this.timeLeft = Math.max(0, this.timeLeft - dt / 1000);
        const curSec = Math.ceil(Math.max(0, this.timeLeft));
        const curLow = curSec <= 5;
        if (curSec !== prevSec || curLow !== prevLow) {
          this.updateHud();
        }
        this.maybePlayTimeAlert();
        if (this.timeLeft <= 0) {
          this.failLevel();
        }
      }
    }

    completeLevel() {
      this.playTone("win");
      this.animating = false;
      const isFinalLevel = this.level >= MAX_LEVEL;
      this.spawnClearCelebration(isFinalLevel);
      this.nextLevelTarget = isFinalLevel ? 1 : this.level + 1;
      const clearedLevel = calculateClearedLevel(this.level);
      this.runMoves += this.moves;
      this.runRecord = {
        level: this.level,
        rankLevel: isFinalLevel ? MAX_LEVEL + 1 : clearedLevel,
        displayLevel: clearedLevel,
        allClear: isFinalLevel,
        moves: this.runMoves,
        levelMoves: this.moves,
        vehicles: this.initialVehicleCount,
        seed: this.levelSeed,
      };
      this.lastClear = this.runRecord;
      if (this.rankEligible) this.rankClearSyncPromises.push(this.recordRankClear(this.runRecord));
      this.bestLevel = Math.max(this.bestLevel, Math.min(MAX_LEVEL, this.level + 1));
      writeStorage(STORAGE.bestLevel, String(this.bestLevel));
      if (this.bestMoves === 0 || this.moves < this.bestMoves) {
        this.bestMoves = this.moves;
        writeStorage(STORAGE.bestMoves, String(this.bestMoves));
      }
      dom.nickname.value = readStorage(NICK_KEY) || "";
      this.rankStatusKey = "";
      dom.submitStatus.textContent = "";
      this.setRankSubmitLoading(false);
      dom.clearMoves.textContent = String(this.moves);
      if (isFinalLevel) {
        dom.nextLevel.textContent = String(this.runMoves);
        dom.clearLevel.textContent = `${MAX_LEVEL} / ${MAX_LEVEL}`;
        dom.rankSubmitRow.classList.toggle("hidden", !this.rankEligible);
        if (dom.next.parentElement) dom.next.parentElement.classList.toggle("hidden", this.rankEligible);
        if (!this.rankEligible) this.nextReturnsToMenu = true;
      } else {
        dom.nextLevel.textContent = String(this.level + 1);
        dom.clearLevel.textContent = `Lv ${clearedLevel.toLocaleString()}`;
        dom.rankSubmitRow.classList.add("hidden");
        if (dom.next.parentElement) dom.next.parentElement.classList.remove("hidden");
      }
      this.applyClearCopy(isFinalLevel);
      dom.modal.classList.remove("is-timeout");
      dom.modal.classList.add("is-clear");
      dom.modal.classList.remove("hidden");
      this.activateDialog(dom.modal);
      animatePanelIn(dom.modal);
      countText(dom.clearMoves, this.moves);
      countText(dom.nextLevel, isFinalLevel ? this.runMoves : this.level + 1);
      countText(
        dom.clearLevel,
        clearedLevel,
        value => isFinalLevel ? `${Number(value).toLocaleString()} / ${MAX_LEVEL}` : `Lv ${Number(value).toLocaleString()}`
      );
      this.mode = "complete";
    }

    applyClearCopy(isFinalLevel) {
      dom.clearMovesLabel.textContent = isFinalLevel ? t("clear.last") : t("clear.moves");
      dom.clearLevelCaption.textContent = t("clear.done");
      if (isFinalLevel) {
        dom.clearTitle.textContent = t("clear.allTitle");
        dom.nextLevelCaption.textContent = t("clear.totalMoves");
        if (!this.rankEligible) dom.next.textContent = t("clear.toMenu");
      } else {
        dom.clearTitle.textContent = t("clear.levelTitle", { level: this.level });
        dom.nextLevelCaption.textContent = t("clear.next");
        dom.next.textContent = t("clear.nextBtn");
      }
    }

    applyFailCopy() {
      dom.clearTitle.textContent = t("fail.title");
      dom.clearMovesLabel.textContent = t("fail.moves");
      dom.nextLevelCaption.textContent = t("fail.failed");
      dom.clearLevelCaption.textContent = t("fail.reached");
      dom.next.textContent = this.rankEligible ? t("fail.menu") : t("fail.retry");
    }

    failLevel() {
      if (this.mode !== "playing") return;
      this.mode = "timeout";
      this.animating = false;
      this.nextLevelTarget = this.level;
      this.timeLeft = 0;
      this.cancelDrag();
      this.cancelTweens({ clearFx: true });
      this.clearOverlayFx();
      if (!prefersReducedMotion()) {
        this.timeoutFlashAlpha = 1;
        this.shakeBoard(9);
      }
      this.lastClear = {
        ...(this.runRecord || {}),
        level: this.level,
        rankLevel: this.level,
        displayLevel: this.level,
        allClear: false,
        moves: this.runMoves + this.moves,
        levelMoves: this.moves,
        vehicles: this.initialVehicleCount,
        seed: this.levelSeed,
        clearedBeforeTimeout: this.runRecord ? this.runRecord.rankLevel : 0,
        failedLevel: this.level,
        timedOut: true,
      };
      dom.clearMoves.textContent = String(this.moves);
      dom.nextLevel.textContent = String(this.level);
      dom.clearLevel.textContent = `Lv ${this.lastClear.rankLevel.toLocaleString()}`;
      dom.nickname.value = readStorage(NICK_KEY) || "";
      this.rankStatusKey = "";
      dom.submitStatus.textContent = "";
      this.setRankSubmitLoading(false);
      dom.rankSubmitRow.classList.toggle("hidden", !this.rankEligible);
      dom.submitRank.disabled = false;
      dom.skipRank.disabled = false;
      if (dom.next.parentElement) dom.next.parentElement.classList.toggle("hidden", this.rankEligible);
      if (!this.rankEligible) {
        this.nextLevelTarget = this.level;
        this.nextReturnsToMenu = false;
      }
      this.applyFailCopy();
      dom.modal.classList.remove("is-clear");
      dom.modal.classList.add("is-timeout");
      dom.modal.classList.remove("hidden");
      this.activateDialog(dom.modal);
      animatePanelIn(dom.modal);
      countText(dom.clearMoves, this.moves);
      countText(dom.nextLevel, this.level);
      countText(dom.clearLevel, this.lastClear.rankLevel, value => `Lv ${Number(value).toLocaleString()}`);
      this.updateHud();
      this.playTone("timeout");
    }

    updateHud() { var __oc6;
      dom.level.textContent = String(this.level);
      if (dom.time) dom.time.textContent = formatTime(this.timeLeft);
      if (dom.timeStat) dom.timeStat.classList.toggle("is-low", this.mode === "playing" && this.timeLeft <= 5);
      dom.moves.textContent = String(this.moves);
      if (dom.par) dom.par.textContent = String((((__oc6 = this.levelMetrics) === null || __oc6 === void 0 ? void 0 : __oc6.depth)) || "-");
    }

    async openRankModal() {
      this.playTone("rank");
      this.rankRows = null;
      this.rankView = "loading";
      this.renderRankView({ animate: false });
      dom.rankModal.classList.remove("hidden");
      this.activateDialog(dom.rankModal);
      animatePanelIn(dom.rankModal);
      try {
        const rows = await this.fetchRankings();
        this.rankRows = rows;
        this.rankView = "rows";
        this.renderRankView();
      } catch (error) {
        this.rankView = "error";
        this.renderRankView({ animate: false });
      }
    }

    renderRankView({ animate = true } = {}) {
      if (this.rankView === "loading") {
        dom.rankContent.innerHTML = `<div class="rank-loading">${escapeHtml(t("rank.loading"))}</div>`;
        return;
      }
      if (this.rankView === "error") {
        dom.rankContent.innerHTML = `<div class="rank-error">${escapeHtml(t("rank.error"))}</div>`;
        return;
      }
      if (this.rankView === "rows") this.renderRankRows(this.rankRows || [], { animate });
    }

    async fetchRankingRows() {
      const url = `${RANK_API_BASE}/rankings?game_id=${encodeURIComponent(GAME_ID)}&limit=${RANK_FETCH_LIMIT}`;
      const response = await fetch(url, { method: "GET" });
      if (!response.ok) throw new Error(`rankings ${response.status}`);
      const data = await response.json();
      if (!Array.isArray(data.rankings)) throw new Error("invalid rankings response");
      return data.rankings;
    }

    async fetchRankings() {
      const rows = await this.fetchRankingRows();
      return rows
        .filter(row => getRankExtra(row).ruleset === RANK_RULESET)
        .slice(0, RANK_LIMIT);
    }

    renderRankRows(rows, { animate = true } = {}) {
      if (!rows.length) {
        dom.rankContent.innerHTML = `<div class="rank-empty">${escapeHtml(t("rank.empty"))}</div>`;
        return;
      }
      const sortedRows = rows.slice().sort((a, b) => {
        const levelDiff = getRankLevel(b) - getRankLevel(a);
        if (levelDiff !== 0) return levelDiff;
        return getRankTime(a) - getRankTime(b);
      });
      dom.rankContent.innerHTML = sortedRows.map((row, index) => {
        const rank = index + 1;
        const level = getRankLevel(row);
        const levelLabel = getRankLevelLabel(row, level);
        let meta = "";
        if (row.created_at) {
          const date = new Date(row.created_at);
          if (!Number.isNaN(date.getTime())) meta = date.toLocaleDateString(uiLang() === "en" ? "en-US" : "ko-KR");
        }
        const cls = ["rank-row"];
        if (rank <= 3) cls.push(`top${rank}`);
        const metaHtml = meta ? `<span class="rank-meta">${escapeHtml(meta)}</span>` : "";
        return `
          <div class="${cls.join(" ")}">
            <div class="rank-pos">${rank}</div>
            <div class="rank-name">${escapeHtml(row.player_name || "PLAYER")}${metaHtml}</div>
            <div class="rank-level">${escapeHtml(levelLabel)}</div>
          </div>
        `;
      }).join("");
      if (animate) animateRankRows();
    }

    async handleSubmitRank() { var __oc7, __oc8;
      if (!this.rankEligible || !this.lastClear) return;
      if (dom.submitRank.disabled) return;
      const name = (dom.nickname.value || "").trim().slice(0, 20);
      if (!name) {
        this.rankStatusKey = "rank.needName";
        dom.submitStatus.textContent = t(this.rankStatusKey);
        return;
      }
      this.setRankSubmitLoading(true, "rank.submitting");
      try {
        if (!window.ArcherRanking) {
          const synced = await this.ensureRankClearRecorded(this.lastClear);
          if (!this.rankSessionId || !synced || this.rankSyncFailed) throw new Error("rank score sync failed");
        }
        const response = await fetch(`${RANK_API_BASE}/rankings`, {
          method: "POST",
          headers: { "Content-Type": "application/json", "Accept": "application/json" },
          body: JSON.stringify({
            game_id: GAME_ID,
            player_name: name,
            score: this.lastClear.rankLevel,
            session_id: this.rankSessionId,
            extra_data: {
              ruleset: RANK_RULESET,
              max_level: MAX_LEVEL,
              session_id: this.rankSessionId,
              level: this.lastClear.rankLevel,
              cleared_level: this.lastClear.rankLevel,
              display_level: this.lastClear.displayLevel || this.lastClear.rankLevel,
              all_clear: !!this.lastClear.allClear,
              moves: this.lastClear.moves,
              level_moves: this.lastClear.levelMoves,
              vehicles: this.lastClear.vehicles,
              seed: this.lastClear.seed,
              cleared_before_timeout: this.lastClear.clearedBeforeTimeout || null,
              failed_level: this.lastClear.failedLevel || null,
              timed_out: !!this.lastClear.timedOut,
            },
          }),
        });
        const result = await response.json().catch(() => null);
        if (!response.ok) throw new Error(((result === null || result === void 0 ? void 0 : result.error)) || `submit ${response.status}`);
        writeStorage(NICK_KEY, name);
        this.setRankSubmitLoading(false);
        dom.submitRank.disabled = true;
        dom.skipRank.disabled = true;
        dom.nickname.disabled = true;
        this.rankButtonKey = ((result === null || result === void 0 ? void 0 : result.pending)) ? "rank.pendingBtn" : "rank.doneBtn";
        dom.submitRank.textContent = t(this.rankButtonKey);
        this.rankStatusKey = ((result === null || result === void 0 ? void 0 : result.pending)) ? "rank.pendingStatus" : "rank.doneStatus";
        dom.submitStatus.textContent = t(this.rankStatusKey);
        this.playTone("submit");
        this.returnToMenuAfterRank();
      } catch (error) {
        (((__oc8 = (__oc7 = window.ArcherLabClientErrorReporter) === null || __oc7 === void 0 ? void 0 : __oc7.reportCodeException) === null || __oc8 === void 0 ? void 0 : __oc8.call(__oc7, error, { phase: 'rank-submit' }, 'ranking_client_exception')));
        console.warn("[Parking] rank submit failed:", error.message);
        const syncFailed = error.message.includes("rank score sync");
        this.setRankSubmitLoading(
          false,
          syncFailed ? "rank.syncFail" : "rank.submitFail"
        );
      }
    }

    handleSkipRank() {
      this.playTone("button");
      this.setRankSubmitLoading(false);
      dom.submitRank.disabled = true;
      dom.skipRank.disabled = true;
      dom.nickname.disabled = true;
      this.rankStatusKey = "rank.skipped";
      dom.submitStatus.textContent = t(this.rankStatusKey);
      this.returnToMenuAfterRank(180);
    }

    setRankSubmitLoading(isLoading, message) {
      dom.rankSubmitRow.classList.toggle("is-submitting", isLoading);
      dom.rankSubmitRow.setAttribute("aria-busy", isLoading ? "true" : "false");
      if (dom.submitProgress) {
        dom.submitProgress.classList.toggle("hidden", !isLoading);
        dom.submitProgress.setAttribute("aria-hidden", isLoading ? "false" : "true");
      }
      dom.submitRank.disabled = isLoading;
      this.rankButtonKey = isLoading ? "rank.submittingShort" : "rank.submit";
      dom.submitRank.textContent = t(this.rankButtonKey);
      dom.skipRank.disabled = isLoading;
      dom.nickname.disabled = isLoading;
      if (message !== undefined) {
        this.rankStatusKey = message || "";
        dom.submitStatus.textContent = message ? t(message) : "";
      }
    }

    returnToMenuAfterRank(delay = 650) {
      clearTimeout(this.rankReturnTimer);
      this.rankReturnTimer = setTimeout(() => {
        this.rankReturnTimer = null;
        this.showMenu({ playSound: false });
      }, delay);
    }

    showToast(text) {
      dom.toast.textContent = text;
      dom.toast.classList.remove("hidden");
      clearTimeout(this.toastTimer);
      if (motionEnabled()) {
        const gsap = window.gsap;
        gsap.killTweensOf(dom.toast);
        gsap.fromTo(dom.toast, {
          autoAlpha: 0,
          xPercent: -50,
          y: 18,
          scale: 0.96,
        }, {
          autoAlpha: 1,
          xPercent: -50,
          y: 0,
          scale: 1,
          duration: 0.2,
          ease: "back.out(1.45)",
        });
        this.toastTimer = setTimeout(() => {
          gsap.to(dom.toast, {
            autoAlpha: 0,
            xPercent: -50,
            y: 14,
            scale: 0.98,
            duration: 0.16,
            ease: "power2.in",
            onComplete: () => {
              dom.toast.classList.add("hidden");
              gsap.set(dom.toast, { clearProps: "opacity,visibility,transform" });
            },
          });
        }, 1100);
        return;
      }
      this.toastTimer = setTimeout(() => dom.toast.classList.add("hidden"), 1100);
    }

    playTone(type, intensity = 1) {
      if (this.sound && this.sound.play) this.sound.play(type, intensity);
    }

    maybePlayTimeAlert() {
      if (this.timeLeft <= 0 || this.timeLeft > 5) return;
      const second = Math.ceil(this.timeLeft);
      if (second === this.lastTimeAlertSecond) return;
      this.lastTimeAlertSecond = second;
      this.playTone("timer", 1 - second * 0.08);
    }

    toggleSound() {
      if (!this.sound || !this.sound.toggle) return;
      const enabled = this.sound.toggle();
      this.updateSoundButton();
      if (enabled) {
        this.ensureAudio();
        this.playTone("button");
      }
    }

    updateSoundButton() {
      if (!dom.soundToggle) return;
      const enabled = !this.sound || !this.sound.isEnabled || this.sound.isEnabled();
      const label = enabled ? t("sound.on") : t("sound.off");
      dom.soundToggle.classList.toggle("is-muted", !enabled);
      dom.soundToggle.setAttribute("aria-pressed", enabled ? "true" : "false");
      dom.soundToggle.setAttribute("aria-label", label);
      dom.soundToggle.title = label;
      const tooltip = dom.soundToggle.querySelector(".icon-tooltip");
      if (tooltip) tooltip.textContent = label;
    }

    ensureAudio() {
      if (this.sound && this.sound.ensure) this.sound.ensure();
    }
  }


  function getVehicleRange(vehicle, vehicles, size) {
    const occupied = makeVehicleOccupancy(vehicles, vehicle.id);
    if (vehicle.axis === "H") {
      let min = vehicle.x;
      while (min > 0 && !occupied.has(key(min - 1, vehicle.y))) min -= 1;
      let max = vehicle.x;
      while (max + vehicle.w < size && !occupied.has(key(max + vehicle.w, vehicle.y))) max += 1;
      return { min, max };
    }
    let min = vehicle.y;
    while (min > 0 && !occupied.has(key(vehicle.x, min - 1))) min -= 1;
    let max = vehicle.y;
    while (max + vehicle.h < size && !occupied.has(key(vehicle.x, max + vehicle.h))) max += 1;
    return { min, max };
  }

  function makeVehicleOccupancy(vehicles, exceptId = null) {
    const occupied = new Set();
    for (const vehicle of vehicles) {
      if (vehicle.id === exceptId) continue;
      for (const cell of vehicleCells(vehicle)) occupied.add(key(cell.x, cell.y));
    }
    return occupied;
  }

  function vehicleCells(vehicle) {
    const cells = [];
    for (let y = 0; y < vehicle.h; y++) {
      for (let x = 0; x < vehicle.w; x++) {
        cells.push({ x: vehicle.x + x, y: vehicle.y + y });
      }
    }
    return cells;
  }

  function getVehicleTexture(vehicle) {
    const longVehicle = (vehicle.axis === "H" ? vehicle.w : vehicle.h) >= 3;
    const pool = vehicle.target ? [0] : longVehicle ? [3, 4, 5] : [1, 2, 6, 7];
    const index = pool[Math.abs(vehicle.colorIndex || 0) % pool.length];
    return textures[VEHICLE_ASSETS[index]] || null;
  }

  function drawCar(container, vehicle, cell) {
    const palette = vehicle.target ? CAR_PALETTE[0] : CAR_PALETTE[vehicle.colorIndex % CAR_PALETTE.length];
    const w = vehicle.w * cell;
    const h = vehicle.h * cell;
    const inset = cell * 0.08;
    const radius = cell * 0.16;

    const shadow = new PIXI.Graphics();
    shadow.roundRect(inset * 0.25, inset * 1.05, w - inset * 0.1, h - inset * 0.05, radius * 1.05)
      .fill({ color: 0x000000, alpha: 0.44 });
    shadow.roundRect(inset * 0.8, inset * 1.55, w - inset * 1.1, h - inset * 0.85, radius * 0.92)
      .fill({ color: 0x000000, alpha: 0.28 });
    container.addChild(shadow);

    const glow = new PIXI.Graphics();
    glow.roundRect(inset * 0.45, inset * 0.45, w - inset * 0.9, h - inset * 0.9, radius)
      .stroke({ width: Math.max(1.5, cell * 0.026), color: vehicle.target ? 0xffd36b : palette.glow, alpha: vehicle.target ? 0.62 : 0.2 });
    glow.roundRect(inset * 0.85, inset * 0.85, w - inset * 1.7, h - inset * 1.7, radius * 0.78)
      .stroke({ width: Math.max(1, cell * 0.014), color: 0xffffff, alpha: vehicle.target ? 0.16 : 0.08 });
    container.addChild(glow);

    const spriteTexture = getVehicleTexture(vehicle);
    if (spriteTexture) {
      const sprite = new PIXI.Sprite(spriteTexture);
      const texW = spriteTexture.width || 1;
      const texH = spriteTexture.height || 1;
      const targetW = Math.max(cell * 0.72, w - inset * 1.15);
      const targetH = Math.max(cell * 0.72, h - inset * 1.15);
      sprite.anchor.set(0.5);
      sprite.x = w * 0.5;
      sprite.y = h * 0.5;
      sprite.rotation = vehicle.axis === "H" ? Math.PI / 2 : 0;
      if (vehicle.axis === "H") {
        sprite.scale.set(targetH / texW, targetW / texH);
      } else {
        sprite.scale.set(targetW / texW, targetH / texH);
      }
      sprite.alpha = vehicle.target ? 1 : 0.98;
      container.addChild(sprite);

      if (vehicle.target) {
        const targetGlow = new PIXI.Graphics();
        targetGlow.roundRect(inset * 0.24, inset * 0.24, w - inset * 0.48, h - inset * 0.48, radius)
          .stroke({ width: Math.max(2, cell * 0.032), color: 0xfff1b0, alpha: 0.68 });
        targetGlow.roundRect(inset * 0.55, inset * 0.55, w - inset * 1.1, h - inset * 1.1, radius * 0.82)
          .stroke({ width: Math.max(1, cell * 0.012), color: 0xffffff, alpha: 0.24 });
        container.addChild(targetGlow);
      }
      return;
    }

    const body = new PIXI.Graphics();
    body.roundRect(inset, inset, w - inset * 2, h - inset * 2, radius)
      .fill({ color: palette.dark, alpha: 1 });
    body.roundRect(inset * 1.35, inset * 1.25, w - inset * 2.7, h - inset * 2.7, radius * 0.82)
      .fill({ color: palette.body, alpha: 1 });
    body.roundRect(inset * 1.65, inset * 1.55, w - inset * 3.3, Math.max(cell * 0.12, (h - inset * 3.1) * 0.38), radius * 0.55)
      .fill({ color: palette.light, alpha: 0.22 });
    container.addChild(body);

    const glass = new PIXI.Graphics();
    if (vehicle.axis === "H") {
      const cabinW = Math.min(w * 0.38, cell * 0.82);
      glass.roundRect(w * 0.5 - cabinW * 0.5, h * 0.24, cabinW, h * 0.52, cell * 0.08)
        .fill({ color: palette.glass, alpha: 0.84 })
        .stroke({ width: Math.max(1, cell * 0.014), color: 0xdff7ff, alpha: 0.26 });
      body.rect(inset * 1.3, h * 0.28, inset * 0.9, h * 0.16).fill({ color: 0xfff0a4, alpha: 0.9 });
      body.rect(inset * 1.3, h * 0.56, inset * 0.9, h * 0.16).fill({ color: 0xfff0a4, alpha: 0.9 });
      body.rect(w - inset * 2.0, h * 0.28, inset * 0.7, h * 0.16).fill({ color: 0xff3048, alpha: 0.72 });
      body.rect(w - inset * 2.0, h * 0.56, inset * 0.7, h * 0.16).fill({ color: 0xff3048, alpha: 0.72 });
    } else {
      const cabinH = Math.min(h * 0.38, cell * 0.82);
      glass.roundRect(w * 0.24, h * 0.5 - cabinH * 0.5, w * 0.52, cabinH, cell * 0.08)
        .fill({ color: palette.glass, alpha: 0.84 })
        .stroke({ width: Math.max(1, cell * 0.014), color: 0xdff7ff, alpha: 0.26 });
      body.rect(w * 0.28, h - inset * 2.2, w * 0.16, inset * 0.75).fill({ color: 0xfff0a4, alpha: 0.9 });
      body.rect(w * 0.56, h - inset * 2.2, w * 0.16, inset * 0.75).fill({ color: 0xfff0a4, alpha: 0.9 });
      body.rect(w * 0.28, inset * 1.3, w * 0.16, inset * 0.65).fill({ color: 0xff3048, alpha: 0.72 });
      body.rect(w * 0.56, inset * 1.3, w * 0.16, inset * 0.65).fill({ color: 0xff3048, alpha: 0.72 });
    }
    container.addChild(glass);

    if (vehicle.target) {
      const stripe = new PIXI.Graphics();
      if (vehicle.axis === "H") {
        stripe.roundRect(w * 0.16, h * 0.42, w * 0.68, h * 0.16, h * 0.08).fill({ color: 0xffffff, alpha: 0.82 });
      } else {
        stripe.roundRect(w * 0.42, h * 0.16, w * 0.16, h * 0.68, w * 0.08).fill({ color: 0xffffff, alpha: 0.82 });
      }
      container.addChild(stripe);
    }
  }

  function cloneVehicle(vehicle) {
    return {
      id: vehicle.id,
      target: !!vehicle.target,
      axis: vehicle.axis,
      x: vehicle.x,
      y: vehicle.y,
      w: vehicle.w,
      h: vehicle.h,
      colorIndex: vehicle.colorIndex || 0,
    };
  }

  function cloneVehicles(vehicles) {
    return vehicles.map(cloneVehicle);
  }

  function key(x, y) {
    return `${x},${y}`;
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function easeOutCubic(value) {
    return 1 - Math.pow(1 - value, 3);
  }

  function calculateClearedLevel(level) {
    return Math.max(1, level | 0);
  }

  function getLevelTimeLimit(level) { var __oc9;
    const parMoves = (((__oc9 = puzzleCatalog.getLevel(clamp(level | 0, 1, MAX_LEVEL))) === null || __oc9 === void 0 ? void 0 : __oc9.parMoves)) || 2;
    return Math.max(LEVEL_TIME_LIMIT, Math.ceil(18 + parMoves * 1.5));
  }

  function formatTime(seconds) {
    return String(Math.ceil(Math.max(0, seconds))).padStart(2, "0");
  }

  function getRankExtra(row) {
    const extra = row.extra_data || row.extra || {};
    if (typeof extra === "string") {
      try {
        return JSON.parse(extra) || {};
      } catch (error) {
        return {};
      }
    }
    return extra;
  }

  function getRankLevel(row) {
    const extra = getRankExtra(row);
    return Number(extra.cleared_level || extra.level || row.score || 0);
  }

  function getRankLevelLabel(row, level = getRankLevel(row)) {
    const extra = getRankExtra(row);
    if (extra.all_clear === true) return t("rank.allClear");
    const displayLevel = Number(extra.display_level || level || 0);
    return `Lv ${displayLevel.toLocaleString()}`;
  }

  function getRankTime(row) {
    const time = row.created_at ? new Date(row.created_at).getTime() : Number.POSITIVE_INFINITY;
    return Number.isNaN(time) ? Number.POSITIVE_INFINITY : time;
  }

  function normalizeRankName(value) {
    return String(value).trim().normalize("NFKC").toLocaleLowerCase("ko-KR");
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function readInt(name, fallback) {
    const value = parseInt(readStorage(name) || "", 10);
    return Number.isFinite(value) && value > 0 ? value : fallback;
  }

  function readStorage(name) {
    try { return localStorage.getItem(name); } catch (_err) { return null; }
  }

  function writeStorage(name, value) {
    try { localStorage.setItem(name, value); } catch (_err) { /* Gameplay continues when storage is unavailable. */ }
  }

  function nextFrame() {
    return new Promise(resolve => requestAnimationFrame(() => resolve()));
  }

  function waitMs(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  function clearLayer(layer) {
    if (!layer) return;
    for (const child of layer.removeChildren()) {
      if (child && !child.destroyed) child.destroy({ children: true });
    }
  }

  function coverSprite(sprite, width, height) {
    const texture = sprite.texture;
    const sourceW = texture.width || 1;
    const sourceH = texture.height || 1;
    const scale = Math.max(width / sourceW, height / sourceH);
    sprite.width = sourceW * scale;
    sprite.height = sourceH * scale;
    sprite.x = (width - sprite.width) / 2;
    sprite.y = (height - sprite.height) / 2;
  }

  window.__parkingGame = new ParkingGame();
})();
