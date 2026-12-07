// 고양이 타워 — PixiJS 8 WebGL 필드 렌더러
// 물리(Matter.js)와 분리된 순수 GPU 렌더링 레이어 — 풀링으로 프레임 할당 최소화
(function (global) {
  'use strict';

  const TAU = Math.PI * 2;
  const MERGE_PARTICLE_CELL = 64;
  const MERGE_PARTICLE_FRAMES = 6;
  const MERGE_BURST_CELL = 192;
  const MERGE_BURST_FRAMES = 16;
  const MERGE_FINAL_BURST_FRAMES = 30;
  const LANDING_DUST_CELL = 64;
  const LANDING_DUST_FRAMES = 6;
  const LANDING_DUST_MAX = 20;
  const FLOATING_TEXT_MAX = 16;
  const CONFETTI_MAX = 70;
  const AMBIENT_MOTE_COUNT = 14;
  const EMBER_POOL_MAX = 56;
  const TRAIL_SAMPLES = 4;

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function parseHexColor(hex, fallback = 0xffffff) {
    if (typeof hex === 'number' && Number.isFinite(hex)) return hex;
    if (typeof hex !== 'string') return fallback;
    const clean = hex.trim().replace(/^#/, '');
    if (!/^[0-9a-f]{6}$/i.test(clean)) return fallback;
    return parseInt(clean, 16);
  }

  function drawCanvasTexture(width, height, paintFn) {
    const c = document.createElement('canvas');
    c.width = width;
    c.height = height;
    const ctx = c.getContext('2d');
    if (ctx) paintFn(ctx, width, height);
    return global.PIXI.Texture.from(c);
  }

  function createTextureFromImage(img) {
    if (!img) return null;
    const ready = (img instanceof HTMLCanvasElement)
      || (img instanceof HTMLImageElement && img.complete && img.naturalWidth > 0);
    if (!ready) return null;
    const PIXI = global.PIXI;
    const source = new PIXI.ImageSource({ resource: img, scaleMode: 'linear' });
    return new PIXI.Texture({ source });
  }

  function sliceHorizontalSheet(img, frameWidth, frameCount) {
    if (!img || !img.complete || img.naturalWidth <= 0) return [];
    const PIXI = global.PIXI;
    const source = new PIXI.ImageSource({ resource: img, scaleMode: 'linear' });
    const frameH = Math.min(frameWidth, img.naturalHeight || frameWidth);
    const available = Math.min(frameCount, Math.floor(img.naturalWidth / frameWidth));
    const frames = [];
    for (let i = 0; i < available; i++) {
      frames.push(new PIXI.Texture({
        source,
        frame: new PIXI.Rectangle(i * frameWidth, 0, frameWidth, frameH),
      }));
    }
    return frames;
  }

  function drawDashedLine(gfx, x1, y1, x2, y2, dashLen, gapLen, style) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const total = Math.hypot(dx, dy);
    if (total <= 0.001) return;
    const ux = dx / total;
    const uy = dy / total;
    let pos = 0;
    while (pos < total) {
      const end = Math.min(total, pos + dashLen);
      gfx.moveTo(x1 + ux * pos, y1 + uy * pos);
      gfx.lineTo(x1 + ux * end, y1 + uy * end);
      pos += dashLen + gapLen;
    }
    gfx.stroke(style);
  }

  class CatTowerPixiRenderer {
    constructor(canvas, options = {}) {
      this.canvas = canvas;
      this.width = options.width || 400;
      this.height = options.height || 540;
      this.dangerLine = options.dangerLine || 85;
      this.graceMs = options.graceMs || 2000;
      this.tiers = options.tiers || [];

      this.app = null;
      this.ready = false;
      this.destroyed = false;
      this.contextLost = false;

      this.worldRoot = null;
      this.bgLayer = null;
      this.ambientLayer = null;
      this.guideLayer = null;
      this.dustLayer = null;
      this.trailLayer = null;
      this.shadowLayer = null;
      this.auraLayer = null;
      this.catLayer = null;
      this.warnLayer = null;
      this.fxLayer = null;
      this.textLayer = null;
      this.feverLayer = null;
      this.flashLayer = null;

      this.textures = {
        tiers: [],
        mergeParticleFrames: [],
        mergeBurstFrames: [],
        mergeFinalBurstFrames: [],
        landingDustFrames: [],
        cushion: null,
        bgGrad: null,
        vignette: null,
        dangerWash: null,
        groundShadow: null,
        ambientShadow: null,
        savannahAura: null,
        sunburst: null,
        bloom: null,
        mote: null,
        ember: null,
        trailOrb: null,
        feverFrame: null,
        fallbackStar: null,
        fallbackDot: null,
      };

      this._assetImages = {};
      this._boundImages = new WeakSet();
      this._catNodes = new Map();
      this._catPool = [];
      this._trailHistory = new Map();
      this._trailPool = [];
      this._ambientMotes = [];
      this._embers = [];
      this._emberPool = [];
      this._dustPool = [];
      this._bloomPool = [];
      this._sunburstPool = [];
      this._burstPool = [];
      this._particlePool = [];
      this._confettiPool = [];
      this._textPool = [];
      this._lastDangerStateKey = '';
      this._textIdSeq = 1;
      this._onContextLost = null;
      this._onContextRestored = null;
    }

    async init() {
      const PIXI = global.PIXI;
      if (!PIXI || !PIXI.Application) throw new Error('PIXI v8 not loaded');
      if (!this.canvas) throw new Error('Target canvas missing');

      const resolution = Math.min(global.devicePixelRatio || 1, 2);
      this.app = new PIXI.Application();
      await this.app.init({
        canvas: this.canvas,
        width: this.width,
        height: this.height,
        resolution,
        autoDensity: false,
        backgroundAlpha: 0,
        antialias: true,
        autoStart: false,
        powerPreference: 'high-performance',
        preference: 'webgl',
      });
      if (this.app.ticker) this.app.ticker.stop();

      this._onContextLost = (e) => {
        if (e && typeof e.preventDefault === 'function') e.preventDefault();
        this.contextLost = true;
      };
      this._onContextRestored = () => {
        this.contextLost = false;
        this.refreshAssets();
        this.resetScene();
      };
      this.canvas.addEventListener('webglcontextlost', this._onContextLost, false);
      this.canvas.addEventListener('webglcontextrestored', this._onContextRestored, false);

      this._buildProceduralTextures();
      this._buildSceneGraph();
      this.syncTierTextures();
      this.ready = true;
      this.resetScene();
      return true;
    }

    _buildProceduralTextures() {
      const W = this.width;
      const H = this.height;

      // 배경 그라데이션 (#FBF4E8 -> #E3E8CE)
      this.textures.bgGrad = drawCanvasTexture(16, H, (ctx, w, h) => {
        const grad = ctx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, '#FBF4E8');
        grad.addColorStop(1, '#E3E8CE');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      });

      // 따뜻한 외곽 비네트 (코지 쿠션 깊이감)
      this.textures.vignette = drawCanvasTexture(200, 270, (ctx, w, h) => {
        const grad = ctx.createRadialGradient(w * 0.5, h * 0.48, w * 0.28, w * 0.5, h * 0.5, Math.max(w, h) * 0.68);
        grad.addColorStop(0.0, 'rgba(92, 62, 34, 0)');
        grad.addColorStop(0.72, 'rgba(92, 62, 34, 0.04)');
        grad.addColorStop(1.0, 'rgba(92, 62, 34, 0.22)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      });

      // 위험선 상단 워시 그라데이션
      const washH = Math.ceil(this.dangerLine + 36);
      this.textures.dangerWash = drawCanvasTexture(16, washH, (ctx, w, h) => {
        const grad = ctx.createLinearGradient(0, 0, 0, h);
        grad.addColorStop(0, 'rgba(232, 90, 79, 0.24)');
        grad.addColorStop(1, 'rgba(232, 90, 79, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      });

      // 접지 타원 그림자
      this.textures.groundShadow = drawCanvasTexture(128, 40, (ctx, w, h) => {
        ctx.fillStyle = 'rgba(58, 41, 32, 0.11)';
        ctx.beginPath();
        ctx.ellipse(w / 2, h * 0.56, w * 0.48, h * 0.36, 0, 0, TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(58, 41, 32, 0.18)';
        ctx.beginPath();
        ctx.ellipse(w / 2, h * 0.50, w * 0.335, h * 0.225, 0, 0, TAU);
        ctx.fill();
      });

      // 고양이 본체 뒤 부드러운 환경 그림자
      this.textures.ambientShadow = drawCanvasTexture(128, 128, (ctx, w, h) => {
        const grad = ctx.createRadialGradient(w / 2, h / 2, w * 0.18, w / 2, h / 2, w * 0.48);
        grad.addColorStop(0, 'rgba(34, 20, 12, 0.34)');
        grad.addColorStop(0.65, 'rgba(34, 20, 12, 0.14)');
        grad.addColorStop(1, 'rgba(34, 20, 12, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      });

      // 사바나/고티어 황금 오라
      this.textures.savannahAura = drawCanvasTexture(160, 160, (ctx, w, h) => {
        const grad = ctx.createRadialGradient(w / 2, h / 2, w * 0.10, w / 2, h / 2, w * 0.50);
        grad.addColorStop(0.0, 'rgba(242, 180, 58, 0.72)');
        grad.addColorStop(0.52, 'rgba(242, 180, 58, 0.28)');
        grad.addColorStop(1.0, 'rgba(242, 180, 58, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      });

      // 6갈래 햇살 스타버스트 (합성 + 사바나 회전 광륜용)
      this.textures.sunburst = drawCanvasTexture(192, 192, (ctx, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        ctx.save();
        ctx.translate(cx, cy);
        for (let i = 0; i < 6; i++) {
          ctx.save();
          ctx.rotate((TAU * i) / 6);
          const grad = ctx.createLinearGradient(0, 0, cx * 0.94, 0);
          grad.addColorStop(0, 'rgba(255, 248, 210, 0.72)');
          grad.addColorStop(0.45, 'rgba(255, 216, 118, 0.28)');
          grad.addColorStop(1, 'rgba(255, 196, 84, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(0, -6);
          ctx.lineTo(cx * 0.94, -18);
          ctx.lineTo(cx * 0.94, 18);
          ctx.lineTo(0, 6);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        const core = ctx.createRadialGradient(0, 0, 0, 0, 0, cx * 0.48);
        core.addColorStop(0, 'rgba(255, 252, 232, 0.85)');
        core.addColorStop(1, 'rgba(255, 224, 140, 0)');
        ctx.fillStyle = core;
        ctx.beginPath();
        ctx.arc(0, 0, cx * 0.48, 0, TAU);
        ctx.fill();
        ctx.restore();
      });

      // 합성 워밍 블룸
      this.textures.bloom = drawCanvasTexture(160, 160, (ctx, w, h) => {
        const grad = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.50);
        grad.addColorStop(0.0, 'rgba(255, 245, 200, 0.95)');
        grad.addColorStop(0.55, 'rgba(255, 194, 92, 0.48)');
        grad.addColorStop(1.0, 'rgba(255, 184, 77, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      });

      // 부유 먼지 햇살 모트
      this.textures.mote = drawCanvasTexture(32, 32, (ctx, w, h) => {
        const grad = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w * 0.5);
        grad.addColorStop(0.0, 'rgba(255, 244, 200, 0.95)');
        grad.addColorStop(0.45, 'rgba(255, 218, 140, 0.45)');
        grad.addColorStop(1.0, 'rgba(255, 200, 110, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      });

      // 4각 빛나는 스파클 엠버
      this.textures.ember = drawCanvasTexture(36, 36, (ctx, w, h) => {
        const cx = w / 2;
        const cy = h / 2;
        const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, cx);
        glow.addColorStop(0, 'rgba(255, 252, 232, 0.95)');
        glow.addColorStop(0.42, 'rgba(255, 214, 110, 0.45)');
        glow.addColorStop(1, 'rgba(255, 190, 80, 0)');
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.moveTo(cx, cy - 12);
        ctx.quadraticCurveTo(cx + 2, cy - 2, cx + 12, cy);
        ctx.quadraticCurveTo(cx + 2, cy + 2, cx, cy + 12);
        ctx.quadraticCurveTo(cx - 2, cy + 2, cx - 12, cy);
        ctx.quadraticCurveTo(cx - 2, cy - 2, cx, cy - 12);
        ctx.closePath();
        ctx.fill();
      });

      // 낙하 잔상 오브
      this.textures.trailOrb = drawCanvasTexture(64, 64, (ctx, w, h) => {
        const grad = ctx.createRadialGradient(w / 2, h / 2, w * 0.08, w / 2, h / 2, w * 0.48);
        grad.addColorStop(0.0, 'rgba(255, 255, 255, 0.65)');
        grad.addColorStop(0.6, 'rgba(255, 255, 255, 0.25)');
        grad.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      });

      // 콤보 피버 테두리 발광 프레임
      this.textures.feverFrame = drawCanvasTexture(W, H, (ctx, w, h) => {
        const edge = 28;
        const top = ctx.createLinearGradient(0, 0, 0, edge);
        top.addColorStop(0, 'rgba(255, 214, 112, 0.85)');
        top.addColorStop(1, 'rgba(255, 214, 112, 0)');
        ctx.fillStyle = top;
        ctx.fillRect(0, 0, w, edge);

        const bottom = ctx.createLinearGradient(0, h, 0, h - edge);
        bottom.addColorStop(0, 'rgba(255, 184, 77, 0.85)');
        bottom.addColorStop(1, 'rgba(255, 184, 77, 0)');
        ctx.fillStyle = bottom;
        ctx.fillRect(0, h - edge, w, edge);

        const left = ctx.createLinearGradient(0, 0, edge, 0);
        left.addColorStop(0, 'rgba(255, 214, 112, 0.80)');
        left.addColorStop(1, 'rgba(255, 214, 112, 0)');
        ctx.fillStyle = left;
        ctx.fillRect(0, 0, edge, h);

        const right = ctx.createLinearGradient(w, 0, w - edge, 0);
        right.addColorStop(0, 'rgba(255, 214, 112, 0.80)');
        right.addColorStop(1, 'rgba(255, 214, 112, 0)');
        ctx.fillStyle = right;
        ctx.fillRect(w - edge, 0, edge, h);
      });

      // 폴백 파티클 (별/원)
      this.textures.fallbackStar = drawCanvasTexture(64, 64, (ctx) => {
        ctx.translate(32, 32);
        ctx.fillStyle = '#FFB84D';
        ctx.strokeStyle = 'rgba(58, 41, 32, 0.70)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const r = (i % 2 === 0) ? 26 : 10.5;
          const a = -Math.PI / 2 + i * Math.PI / 5;
          const px = Math.cos(a) * r;
          const py = Math.sin(a) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      });

      this.textures.fallbackDot = drawCanvasTexture(64, 64, (ctx) => {
        ctx.translate(32, 32);
        ctx.fillStyle = '#FFB84D';
        ctx.strokeStyle = 'rgba(58, 41, 32, 0.70)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 20, 0, TAU);
        ctx.fill();
        ctx.stroke();
      });
    }

    _buildSceneGraph() {
      const PIXI = global.PIXI;
      const W = this.width;
      const H = this.height;

      this.worldRoot = new PIXI.Container();
      this.bgLayer = new PIXI.Container();
      this.ambientLayer = new PIXI.Container();
      this.guideLayer = new PIXI.Container();
      this.dustLayer = new PIXI.Container();
      this.trailLayer = new PIXI.Container();
      this.shadowLayer = new PIXI.Container();
      this.auraLayer = new PIXI.Container();
      this.catLayer = new PIXI.Container();
      this.warnLayer = new PIXI.Container();
      this.fxLayer = new PIXI.Container();
      this.textLayer = new PIXI.Container();
      this.feverLayer = new PIXI.Container();
      this.flashLayer = new PIXI.Container();

      this.worldRoot.addChild(
        this.bgLayer,
        this.ambientLayer,
        this.guideLayer,
        this.dustLayer,
        this.trailLayer,
        this.shadowLayer,
        this.auraLayer,
        this.catLayer,
        this.warnLayer,
        this.fxLayer,
        this.textLayer,
        this.feverLayer,
        this.flashLayer
      );
      this.app.stage.addChild(this.worldRoot);

      // 배경 그라데이션
      this.bgGradSprite = new PIXI.Sprite(this.textures.bgGrad);
      this.bgGradSprite.position.set(-16, -16);
      this.bgGradSprite.width = W + 32;
      this.bgGradSprite.height = H + 32;
      this.bgLayer.addChild(this.bgGradSprite);

      // 쿠션 필드 배경 이미지 (cover 크롭 마스크)
      this.cushionSprite = new PIXI.Sprite(PIXI.Texture.EMPTY);
      this.cushionSprite.anchor.set(0.5);
      this.cushionSprite.position.set(W / 2, H / 2);
      this.cushionSprite.alpha = 0.16;
      this.cushionSprite.visible = false;
      this.cushionMask = new PIXI.Graphics();
      this.cushionMask.rect(0, 0, W, H).fill({ color: 0xffffff });
      this.cushionSprite.mask = this.cushionMask;
      this.bgLayer.addChild(this.cushionMask, this.cushionSprite);

      // 외곽 비네트
      this.vignetteSprite = new PIXI.Sprite(this.textures.vignette);
      this.vignetteSprite.position.set(0, 0);
      this.vignetteSprite.width = W;
      this.vignetteSprite.height = H;
      this.bgLayer.addChild(this.vignetteSprite);

      // 위험선 상단 워시
      this.dangerWashSprite = new PIXI.Sprite(this.textures.dangerWash);
      this.dangerWashSprite.position.set(0, 0);
      this.dangerWashSprite.width = W;
      this.dangerWashSprite.height = this.dangerLine + 36;
      this.dangerWashSprite.visible = false;
      this.bgLayer.addChild(this.dangerWashSprite);

      // 내부 벽/바닥 테두리선
      this.frameGfx = new PIXI.Graphics();
      this.frameGfx.rect(1.5, 1.5, W - 3, H - 3).stroke({ color: 0x3a2920, alpha: 0.12, width: 3 });
      this.bgLayer.addChild(this.frameGfx);

      // 위험 점선
      this.dangerLineGfx = new PIXI.Graphics();
      this.bgLayer.addChild(this.dangerLineGfx);

      // 부유 햇살 모트
      for (let i = 0; i < AMBIENT_MOTE_COUNT; i++) {
        const sp = new PIXI.Sprite(this.textures.mote);
        sp.anchor.set(0.5);
        sp.blendMode = 'add';
        const size = 6 + (i % 4) * 3.5;
        sp.width = size;
        sp.height = size;
        this.ambientLayer.addChild(sp);
        this._ambientMotes.push({
          sprite: sp,
          x: (W / AMBIENT_MOTE_COUNT) * (i + 0.5),
          y: ((H * 0.72) / AMBIENT_MOTE_COUNT) * i + H * 0.16,
          speedY: 0.14 + (i % 5) * 0.045,
          phase: i * 1.37,
          ampX: 4 + (i % 3) * 3,
        });
      }

      // 조준 스포트라이트 + 조준선 + 드롭 링
      this.aimGlowSprite = new PIXI.Sprite(this.textures.bloom);
      this.aimGlowSprite.anchor.set(0.5);
      this.aimGlowSprite.blendMode = 'add';
      this.aimGlowSprite.visible = false;
      this.aimGfx = new PIXI.Graphics();
      this.releasePuffGfx = new PIXI.Graphics();
      this.guideLayer.addChild(this.aimGlowSprite, this.aimGfx, this.releasePuffGfx);

      // 폴백 착지 먼지
      this.fallbackDustGfx = new PIXI.Graphics();
      this.dustLayer.addChild(this.fallbackDustGfx);

      // 경고 진행 링
      this.warnGfx = new PIXI.Graphics();
      this.warnLayer.addChild(this.warnGfx);

      // 합성 이펙트 링
      this.ringGfx = new PIXI.Graphics();
      this.fxLayer.addChild(this.ringGfx);

      // 물리 기반 부유 스파클 엠버 풀
      for (let i = 0; i < EMBER_POOL_MAX; i++) {
        const sp = new PIXI.Sprite(this.textures.ember);
        sp.anchor.set(0.5);
        sp.blendMode = 'add';
        sp.visible = false;
        this.fxLayer.addChild(sp);
        this._emberPool.push(sp);
        this._embers.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, size: 10, rot: 0, vr: 0, age: 0, max: 30, color: 0xffe484 });
      }

      // 풀링된 플로팅 점수 텍스트 슬롯
      for (let i = 0; i < FLOATING_TEXT_MAX; i++) {
        const container = new PIXI.Container();
        container.visible = false;
        const mainText = new PIXI.Text({
          text: '',
          style: {
            fontFamily: 'Pretendard, sans-serif',
            fontWeight: '800',
            fontSize: 16,
            fill: 0xfff8e7,
            stroke: { color: 0x4a2b16, width: 4, join: 'round' },
          },
        });
        mainText.anchor.set(0.5);
        const subText = new PIXI.Text({
          text: '',
          style: {
            fontFamily: 'Pretendard, sans-serif',
            fontWeight: '800',
            fontSize: 12,
            fill: 0xff9f43,
            stroke: { color: 0x4a2b16, width: 3.5, join: 'round' },
          },
        });
        subText.anchor.set(0.5);
        subText.visible = false;
        container.addChild(mainText, subText);
        this.textLayer.addChild(container);
        this._textPool.push({ container, mainText, subText, boundKey: '' });
      }

      // 콤보 피버 테두리 발광
      this.feverSprite = new PIXI.Sprite(this.textures.feverFrame);
      this.feverSprite.position.set(0, 0);
      this.feverSprite.width = W;
      this.feverSprite.height = H;
      this.feverSprite.blendMode = 'add';
      this.feverSprite.visible = false;
      this.feverLayer.addChild(this.feverSprite);

      // 필드 플래시
      this.flashSprite = new PIXI.Sprite(PIXI.Texture.WHITE);
      this.flashSprite.position.set(-16, -16);
      this.flashSprite.width = W + 32;
      this.flashSprite.height = H + 32;
      this.flashSprite.blendMode = 'add';
      this.flashSprite.visible = false;
      this.flashLayer.addChild(this.flashSprite);
    }

    syncTierTextures() {
      const CatAssets = global.CatAssets;
      if (!CatAssets) return;
      for (let i = 0; i < this.tiers.length; i++) {
        const img = typeof CatAssets.getSpriteImage === 'function' ? CatAssets.getSpriteImage(i) : null;
        if (img) {
          this.textures.tiers[i] = createTextureFromImage(img);
        } else if (!this.textures.tiers[i] && typeof CatAssets.createFallbackCanvas === 'function') {
          const fallback = CatAssets.createFallbackCanvas(i, 2);
          if (fallback) this.textures.tiers[i] = createTextureFromImage(fallback);
        }
      }
    }

    _watchImageLoad(img) {
      if (!img || this._boundImages.has(img)) return;
      if (img.complete && img.naturalWidth > 0) return;
      this._boundImages.add(img);
      img.addEventListener('load', () => {
        if (!this.destroyed) this.refreshAssets();
      }, { once: true });
    }

    setAssetImages(images = {}) {
      this._assetImages = { ...this._assetImages, ...images };
      Object.values(this._assetImages).forEach((img) => this._watchImageLoad(img));
      this.refreshAssets();
    }

    refreshAssets() {
      if (this.destroyed) return;
      this.syncTierTextures();

      const { fieldBg, mergeParticle, mergeBurst, mergeFinalBurst, landingDust } = this._assetImages;
      if (fieldBg && fieldBg.complete && fieldBg.naturalWidth > 0 && !this.textures.cushion) {
        this.textures.cushion = createTextureFromImage(fieldBg);
        if (this.textures.cushion && this.cushionSprite) {
          this.cushionSprite.texture = this.textures.cushion;
          const scale = Math.max(this.width / fieldBg.naturalWidth, this.height / fieldBg.naturalHeight);
          this.cushionSprite.width = fieldBg.naturalWidth * scale;
          this.cushionSprite.height = fieldBg.naturalHeight * scale;
          this.cushionSprite.visible = true;
        }
      }
      if (mergeParticle && !this.textures.mergeParticleFrames.length) {
        this.textures.mergeParticleFrames = sliceHorizontalSheet(mergeParticle, MERGE_PARTICLE_CELL, MERGE_PARTICLE_FRAMES);
      }
      if (mergeBurst && !this.textures.mergeBurstFrames.length) {
        this.textures.mergeBurstFrames = sliceHorizontalSheet(mergeBurst, MERGE_BURST_CELL, MERGE_BURST_FRAMES);
      }
      if (mergeFinalBurst && !this.textures.mergeFinalBurstFrames.length) {
        this.textures.mergeFinalBurstFrames = sliceHorizontalSheet(mergeFinalBurst, MERGE_BURST_CELL, MERGE_FINAL_BURST_FRAMES);
      }
      if (landingDust && !this.textures.landingDustFrames.length) {
        this.textures.landingDustFrames = sliceHorizontalSheet(landingDust, LANDING_DUST_CELL, LANDING_DUST_FRAMES);
      }
    }

    _acquireCatNode() {
      const PIXI = global.PIXI;
      if (this._catPool.length > 0) {
        const reused = this._catPool.pop();
        reused.groundShadow.visible = true;
        reused.group.visible = true;
        return reused;
      }
      const groundShadow = new PIXI.Sprite(this.textures.groundShadow);
      groundShadow.anchor.set(0.5, 0.5);
      this.shadowLayer.addChild(groundShadow);

      const aura = new PIXI.Sprite(this.textures.savannahAura);
      aura.anchor.set(0.5, 0.5);
      aura.blendMode = 'add';
      aura.visible = false;

      const auraRays = new PIXI.Sprite(this.textures.sunburst);
      auraRays.anchor.set(0.5, 0.5);
      auraRays.blendMode = 'add';
      auraRays.visible = false;

      const orbitStars = [];
      for (let i = 0; i < 4; i++) {
        const st = new PIXI.Sprite(this.textures.ember);
        st.anchor.set(0.5, 0.5);
        st.blendMode = 'add';
        st.tint = 0xffe484;
        st.visible = false;
        orbitStars.push(st);
      }
      this.auraLayer.addChild(aura, auraRays, ...orbitStars);

      const group = new PIXI.Container();
      const ambientShadow = new PIXI.Sprite(this.textures.ambientShadow);
      ambientShadow.anchor.set(0.5, 0.5);
      ambientShadow.alpha = 0.24;

      const rotNode = new PIXI.Container();
      const sprite = new PIXI.Sprite(PIXI.Texture.EMPTY);
      sprite.anchor.set(0.5, 0.5);
      rotNode.addChild(sprite);
      group.addChild(ambientShadow, rotNode);
      this.catLayer.addChild(group);

      return { groundShadow, aura, auraRays, orbitStars, group, ambientShadow, rotNode, sprite, boundTier: -1 };
    }

    _releaseCatNode(node) {
      node.groundShadow.visible = false;
      node.aura.visible = false;
      node.auraRays.visible = false;
      for (let i = 0; i < node.orbitStars.length; i++) node.orbitStars[i].visible = false;
      node.group.visible = false;
      this._catPool.push(node);
    }

    _ensureSpritePool(pool, parent, index, texture, blendMode = 'normal') {
      const PIXI = global.PIXI;
      let sprite = pool[index];
      if (!sprite) {
        sprite = new PIXI.Sprite(texture || PIXI.Texture.WHITE);
        sprite.anchor.set(0.5, 0.5);
        if (blendMode !== 'normal') sprite.blendMode = blendMode;
        parent.addChild(sprite);
        pool[index] = sprite;
      } else if (texture && sprite.texture !== texture) {
        sprite.texture = texture;
      }
      sprite.visible = true;
      return sprite;
    }

    _hidePoolFrom(pool, startIdx) {
      for (let i = startIdx; i < pool.length; i++) {
        pool[i].visible = false;
      }
    }

    _spawnEmbers(x, y, count, speedMin, speedMax, sizeMin, sizeMax, colorHex, maxAgeMin = 24, maxAgeMax = 44) {
      const tint = parseHexColor(colorHex, 0xffe484);
      for (let n = 0; n < count; n++) {
        let slot = null;
        for (let i = 0; i < this._embers.length; i++) {
          if (!this._embers[i].active) { slot = this._embers[i]; break; }
        }
        if (!slot) {
          slot = this._embers[Math.floor(Math.random() * this._embers.length)];
        }
        const ang = (TAU * n) / Math.max(1, count) + (Math.random() - 0.5) * 0.45;
        const spd = speedMin + Math.random() * (speedMax - speedMin);
        slot.active = true;
        slot.x = x;
        slot.y = y;
        slot.vx = Math.cos(ang) * spd;
        slot.vy = Math.sin(ang) * spd - 0.85;
        slot.size = sizeMin + Math.random() * (sizeMax - sizeMin);
        slot.rot = Math.random() * TAU;
        slot.vr = (Math.random() - 0.5) * 0.16;
        slot.age = 0;
        slot.max = maxAgeMin + Math.random() * (maxAgeMax - maxAgeMin);
        slot.color = tint;
      }
    }

    _renderEmbers(frameStep, reduced) {
      if (reduced) {
        this._hidePoolFrom(this._emberPool, 0);
        return;
      }
      let idx = 0;
      for (let i = 0; i < this._embers.length; i++) {
        const em = this._embers[i];
        if (!em.active) continue;
        em.age += frameStep;
        if (em.age >= em.max) {
          em.active = false;
          continue;
        }
        em.vx *= Math.pow(0.955, frameStep);
        em.vy = (em.vy - 0.045 * frameStep) * Math.pow(0.96, frameStep);
        em.x += em.vx * frameStep;
        em.y += em.vy * frameStep;
        em.rot += em.vr * frameStep;

        const t = em.age / em.max;
        const scale = (t < 0.2 ? (0.4 + (t / 0.2) * 0.6) : (1 - (t - 0.2) * 0.55));
        const sp = this._emberPool[idx++];
        sp.position.set(em.x, em.y);
        sp.width = em.size * scale;
        sp.height = em.size * scale;
        sp.rotation = em.rot;
        sp.tint = em.color;
        sp.alpha = clamp((1 - t) * 0.92, 0, 1);
        sp.visible = true;
      }
      this._hidePoolFrom(this._emberPool, idx);
    }

    _renderAmbientMotes(frameStep, nowMs, reduced) {
      for (let i = 0; i < this._ambientMotes.length; i++) {
        const m = this._ambientMotes[i];
        if (reduced) {
          m.sprite.visible = false;
          continue;
        }
        m.y -= m.speedY * frameStep;
        if (m.y < -12) m.y = this.height + 12;
        const swayX = Math.sin(nowMs * 0.0012 + m.phase) * m.ampX;
        const twinkle = 0.14 + 0.16 * (0.5 + 0.5 * Math.sin(nowMs * 0.0024 + m.phase * 1.7));
        m.sprite.visible = true;
        m.sprite.position.set(m.x + swayX, m.y);
        m.sprite.alpha = twinkle;
      }
    }

    _updateDangerLine(dangerActive, dangerPulse) {
      const stateKey = dangerActive ? `1:${dangerPulse.toFixed(2)}` : '0';
      if (stateKey === this._lastDangerStateKey) return;
      this._lastDangerStateKey = stateKey;

      this.dangerWashSprite.visible = dangerActive;
      if (dangerActive) {
        this.dangerWashSprite.alpha = (0.10 + dangerPulse * 0.06) / 0.24;
      }
      this.dangerLineGfx.clear();
      drawDashedLine(
        this.dangerLineGfx,
        6,
        this.dangerLine,
        this.width - 6,
        this.dangerLine,
        dangerActive ? 10 : 9,
        dangerActive ? 5 : 7,
        {
          color: 0xe85a4f,
          alpha: dangerActive ? (0.70 + dangerPulse * 0.25) : 0.55,
          width: dangerActive ? 2.5 : 2,
        }
      );
    }

    _renderAimGuide(aimGuide, nowMs, reduced) {
      this.aimGfx.clear();
      if (!aimGuide) {
        this.aimGlowSprite.visible = false;
        return;
      }

      const { dropX, catY, dropR, landY } = aimGuide;
      const lineStart = catY + dropR * 0.72;
      if (landY > lineStart + 6) {
        if (reduced) {
          const segments = Math.max(2, Math.floor((landY - lineStart) / 11));
          for (let i = 0; i < segments; i++) {
            const t0 = i / segments;
            const t1 = Math.min(1, (i + 0.48) / segments);
            const y0 = lineStart + (landY - lineStart) * t0;
            const y1 = lineStart + (landY - lineStart) * t1;
            this.aimGfx.moveTo(dropX, y0).lineTo(dropX, y1).stroke({ color: 0xc38246, alpha: 0.40 - t0 * 0.30, width: 2 });
          }
        } else {
          // 흐르는 애니메이션 가이드 도트
          const spacing = 12;
          const phase = (nowMs * 0.032) % spacing;
          for (let y = lineStart + phase; y < landY - 4; y += spacing) {
            const t = clamp((y - lineStart) / (landY - lineStart), 0, 1);
            const dotR = 2.0 - t * 0.65;
            this.aimGfx.circle(dropX, y, dotR).fill({ color: 0xc6823e, alpha: (1 - t * 0.75) * 0.52 });
          }
        }
        const ringPulse = reduced ? 0 : (0.5 + 0.5 * Math.sin(nowMs * 0.008));
        this.aimGfx
          .ellipse(dropX, landY, Math.max(9, dropR * (0.44 + ringPulse * 0.08)), 4.5)
          .fill({ color: 0xda9448, alpha: 0.16 + ringPulse * 0.08 })
          .stroke({ color: 0xe69f48, alpha: 0.25 + ringPulse * 0.18, width: 1.5 });
      }

      if (!reduced) {
        const haloPulse = 0.5 + 0.5 * Math.sin(nowMs * 0.006);
        this.aimGlowSprite.visible = true;
        this.aimGlowSprite.position.set(dropX, catY);
        this.aimGlowSprite.width = dropR * (2.6 + haloPulse * 0.25);
        this.aimGlowSprite.height = dropR * (2.6 + haloPulse * 0.25);
        this.aimGlowSprite.alpha = 0.24 + haloPulse * 0.12;
        this.aimGfx
          .circle(dropX, catY, dropR + 4 + haloPulse * 2)
          .stroke({ color: 0xf2b43a, alpha: 0.24 + haloPulse * 0.18, width: 2 });
      } else {
        this.aimGlowSprite.visible = false;
      }
    }

    _renderReleasePuffs(releasePuffs) {
      this.releasePuffGfx.clear();
      for (let i = 0; i < releasePuffs.length; i++) {
        const p = releasePuffs[i];
        const t = clamp(p.age / p.max, 0, 1);
        this.releasePuffGfx
          .ellipse(p.x, p.y - t * 6, p.r * (0.7 + t * 0.65), p.r * 0.38 * (1 + t * 0.4))
          .stroke({ color: 0xe8a85b, alpha: (1 - t) * 0.45, width: 2.2 * (1 - t * 0.5) });
      }
    }

    _renderLandingDust(landingDustEffects, reduced) {
      this.fallbackDustGfx.clear();
      const frames = this.textures.landingDustFrames;
      const hasFrames = frames.length > 0;
      let spriteCount = 0;

      for (let i = 0; i < landingDustEffects.length && spriteCount < LANDING_DUST_MAX; i++) {
        const e = landingDustEffects[i];
        if (!reduced && !e._sparksSpawned && (e.intensity || 0) >= 0.45) {
          e._sparksSpawned = true;
          this._spawnEmbers(e.x, e.y - 4, 4, 0.7, 1.9, 6, 10, e.color || '#FFE0A3', 14, 22);
        }
        const t = clamp(e.age / e.max, 0, 1);
        if (hasFrames) {
          const frame = Math.min(frames.length - 1, Math.floor(t * frames.length));
          const size = LANDING_DUST_CELL * e.scale * (0.9 + t * 0.12);
          const s = this._ensureSpritePool(this._dustPool, this.dustLayer, spriteCount++, frames[frame]);
          s.anchor.set(0.5, 0.72);
          s.position.set(e.x, e.y);
          s.width = size;
          s.height = size;
          s.scale.x = Math.abs(s.scale.x) * (e.flip < 0 ? -1 : 1);
          s.alpha = clamp((1 - t) * 0.78, 0, 1);
        } else {
          const fade = 1 - t;
          const spread = e.scale * (0.84 + t * 0.42);
          this.fallbackDustGfx
            .ellipse(e.x - 14 * spread, e.y - 2, 10 * spread, 5 * spread)
            .ellipse(e.x + 1 * spread, e.y - 5, 14 * spread, 7 * spread)
            .ellipse(e.x + 16 * spread, e.y - 2, 9 * spread, 5 * spread)
            .fill({ color: 0xe0a55d, alpha: 0.55 * fade });
          this.fallbackDustGfx
            .ellipse(e.x - 6 * spread, e.y - 7, 11 * spread, 5 * spread)
            .ellipse(e.x + 10 * spread, e.y - 7, 10 * spread, 5 * spread)
            .fill({ color: 0xfff0c8, alpha: 0.38 * fade });
        }
      }
      this._hidePoolFrom(this._dustPool, spriteCount);
    }

    _renderCats(cats, simNowMs, nowMs, reduced) {
      this.warnGfx.clear();
      const seenIds = new Set();
      let trailIdx = 0;

      for (let i = 0; i < cats.length; i++) {
        const c = cats[i];
        const tier = this.tiers[c.tier];
        if (!tier) continue;
        seenIds.add(c.id);

        let node = this._catNodes.get(c.id);
        if (!node) {
          node = this._acquireCatNode();
          this._catNodes.set(c.id, node);
        }

        const r = tier.radius;
        if (node.boundTier !== c.tier) {
          const tex = this.textures.tiers[c.tier];
          if (tex) node.sprite.texture = tex;
          const hasImg = !!(typeof global.CatAssets?.getSpriteImage === 'function' && global.CatAssets.getSpriteImage(c.tier));
          const targetW = hasImg ? r * (tier.spriteScale || 2.2) : r * 2.8;
          const ratio = (tex && tex.width > 0) ? (tex.height / tex.width) : 1;
          const targetH = targetW * ratio;
          node.sprite.width = targetW;
          node.sprite.height = targetH;
          node.sprite.position.set(0, hasImg ? r * (tier.spriteYOffset || 0) : 0);

          node.ambientShadow.width = targetW * 1.04;
          node.ambientShadow.height = targetH * 1.04;
          node.ambientShadow.position.set(0, Math.min(5, Math.max(1, r * 0.05)));
          node.boundTier = c.tier;
        }

        // 고속 낙하 잔상 리본
        if (!reduced && !c.isStatic && c.vy > 2.6) {
          let hist = this._trailHistory.get(c.id);
          if (!hist) {
            hist = [];
            this._trailHistory.set(c.id, hist);
          }
          hist.unshift({ x: c.x, y: c.y });
          if (hist.length > TRAIL_SAMPLES) hist.pop();
          const tint = parseHexColor(tier.fill, 0xffe0b2);
          for (let h = 1; h < hist.length; h++) {
            const pt = hist[h];
            const k = 1 - h / hist.length;
            const tr = this._ensureSpritePool(this._trailPool, this.trailLayer, trailIdx++, this.textures.trailOrb);
            tr.position.set(pt.x, pt.y);
            tr.width = r * 1.85 * k;
            tr.height = r * 1.85 * k;
            tr.tint = tint;
            tr.alpha = 0.22 * k;
          }
        } else if (this._trailHistory.has(c.id)) {
          this._trailHistory.delete(c.id);
        }

        // 접지 그림자 (항상 수평 유지)
        node.groundShadow.position.set(c.x, c.y + r * 0.99 * c.sy);
        node.groundShadow.width = r * 2.02 * c.sx;
        node.groundShadow.height = r * 0.50 * c.sy;

        // 고티어 은은한 광채 & 사바나 전설 오라 + 회전 별빛
        if (tier.aura) {
          const pulse = 1 + Math.sin(nowMs * 0.004 + c.id) * 0.05;
          node.aura.visible = true;
          node.aura.position.set(c.x, c.y);
          node.aura.width = r * 3.45 * c.sx * pulse;
          node.aura.height = r * 3.45 * c.sy * pulse;
          node.aura.alpha = 0.80;

          if (!reduced) {
            node.auraRays.visible = true;
            node.auraRays.position.set(c.x, c.y);
            node.auraRays.width = r * 3.25 * c.sx;
            node.auraRays.height = r * 3.25 * c.sy;
            node.auraRays.rotation = nowMs * 0.00075;
            node.auraRays.alpha = 0.36;

            for (let k = 0; k < node.orbitStars.length; k++) {
              const st = node.orbitStars[k];
              const ang = nowMs * 0.0018 + (TAU * k) / node.orbitStars.length;
              const orbR = r * 1.18;
              const starSize = 14 + 4 * Math.sin(nowMs * 0.007 + k * 1.5);
              st.visible = true;
              st.position.set(c.x + Math.cos(ang) * orbR, c.y + Math.sin(ang) * orbR * 0.88);
              st.width = starSize;
              st.height = starSize;
              st.rotation = ang * 1.5;
              st.alpha = 0.68 + 0.25 * Math.sin(nowMs * 0.009 + k);
            }
          } else {
            node.auraRays.visible = false;
            for (let k = 0; k < node.orbitStars.length; k++) node.orbitStars[k].visible = false;
          }
        } else if (c.tier >= 7 && !reduced) {
          node.aura.visible = true;
          node.aura.position.set(c.x, c.y);
          node.aura.width = r * 2.75 * c.sx;
          node.aura.height = r * 2.75 * c.sy;
          node.aura.alpha = 0.24;
          node.auraRays.visible = false;
          for (let k = 0; k < node.orbitStars.length; k++) node.orbitStars[k].visible = false;
        } else {
          node.aura.visible = false;
          node.auraRays.visible = false;
          for (let k = 0; k < node.orbitStars.length; k++) node.orbitStars[k].visible = false;
        }

        node.group.position.set(c.x, c.y);
        node.group.scale.set(c.sx, c.sy);
        node.rotNode.rotation = c.angle;

        // 위험선 경고 진행 링
        if (c.aboveSince > 0) {
          const ratio = clamp((simNowMs - c.aboveSince) / this.graceMs, 0, 1);
          const warnPulse = 0.55 + 0.45 * Math.sin(nowMs * 0.018);
          this.warnGfx
            .circle(c.x, c.y, r + 4)
            .stroke({ color: 0xe8463e, alpha: 0.42 + warnPulse * 0.42, width: 3 });
          if (ratio > 0.005) {
            const start = -Math.PI / 2;
            const end = start + TAU * ratio;
            const ringR = r + 4;
            this.warnGfx
              .moveTo(c.x + Math.cos(start) * ringR, c.y + Math.sin(start) * ringR)
              .arc(c.x, c.y, ringR, start, end)
              .stroke({ color: 0xff4d4d, alpha: 1, width: 3.5 });
          }
        }
      }

      this._hidePoolFrom(this._trailPool, trailIdx);

      for (const id of this._trailHistory.keys()) {
        if (!seenIds.has(id)) this._trailHistory.delete(id);
      }

      for (const [id, node] of this._catNodes.entries()) {
        if (!seenIds.has(id)) {
          this._catNodes.delete(id);
          this._releaseCatNode(node);
        }
      }
    }

    _renderMergeEffects(mergeEffects, reduced) {
      this.ringGfx.clear();
      let bloomIdx = 0;
      let sunburstIdx = 0;
      let burstIdx = 0;
      let particleIdx = 0;

      const burstStd = this.textures.mergeBurstFrames;
      const burstFinal = this.textures.mergeFinalBurstFrames;
      const pFrames = this.textures.mergeParticleFrames;

      for (let i = 0; i < mergeEffects.length; i++) {
        const e = mergeEffects[i];
        if (!reduced && !e._embersSpawned) {
          e._embersSpawned = true;
          const emberCount = e.isFinal ? 26 : clamp(10 + (e.tier || 0) + ((e.combo || 1) >= 2 ? 6 : 0), 10, 22);
          this._spawnEmbers(
            e.x,
            e.y,
            emberCount,
            1.4,
            e.isFinal ? 5.6 : 4.2,
            8,
            e.isFinal ? 20 : 15,
            e.isFinal ? '#FFD95E' : (e.accentColor || '#FFE484'),
            26,
            e.isFinal ? 54 : 40
          );
        }

        const t = clamp(e.age / e.max, 0, 1);
        const ease = 1 - Math.pow(1 - t, 2);
        const alpha = 1 - t;

        // 햇살 스타버스트 광선
        if (!reduced) {
          const sunR = e.r * (1.35 + ease * (e.isFinal ? 2.1 : 1.45));
          const sun = this._ensureSpritePool(this._sunburstPool, this.fxLayer, sunburstIdx++, this.textures.sunburst, 'add');
          sun.position.set(e.x, e.y);
          sun.width = sunR * 2;
          sun.height = sunR * 2;
          sun.rotation = t * (e.isFinal ? 1.4 : 0.9);
          sun.tint = e.isFinal ? 0xffdf70 : parseHexColor(e.accentColor, 0xffd27a);
          sun.alpha = clamp(alpha * (e.isFinal ? 0.85 : ((e.combo || 1) >= 2 ? 0.68 : 0.48)), 0, 1);
        }

        // 워밍 라디얼 블룸
        const bloomR = e.r * (1.1 + ease * (e.isFinal ? 1.85 : 1.30));
        const bloom = this._ensureSpritePool(this._bloomPool, this.fxLayer, bloomIdx++, this.textures.bloom, 'add');
        bloom.position.set(e.x, e.y);
        bloom.width = bloomR * 2;
        bloom.height = bloomR * 2;
        bloom.alpha = alpha * (e.isFinal ? 0.62 : 0.42);

        // 버스트 스프라이트 시트
        const frames = (e.isFinal && burstFinal.length) ? burstFinal : burstStd;
        if (frames.length) {
          const frame = Math.min(frames.length - 1, Math.floor(t * frames.length));
          const baseSize = e.isFinal
            ? clamp(e.r * 2.18 + 46, 172, 326)
            : clamp(e.r * 2.28 + 24, 68, 232);
          const pulse = 0.92 + Math.sin(Math.min(1, t) * Math.PI) * (e.isFinal ? 0.18 : 0.14);
          const fadeStart = e.isFinal ? 0.80 : 0.72;
          const lateFade = t < fadeStart ? 1 : Math.max(0, 1 - (t - fadeStart) / (1 - fadeStart));
          const size = baseSize * pulse;
          const burst = this._ensureSpritePool(this._burstPool, this.fxLayer, burstIdx++, frames[frame]);
          burst.position.set(e.x, e.y);
          burst.width = size;
          burst.height = size;
          burst.alpha = clamp(lateFade * (e.isFinal ? 0.96 : 0.88), 0, 1);
        }

        // 외곽 + 내부 펄스 링 (티어 색조 조화)
        const ringColor = e.isFinal ? 0xf2b43a : parseHexColor(e.accentColor || e.color, 0xffb84d);
        this.ringGfx
          .circle(e.x, e.y, e.r * (0.74 + ease * (e.isFinal ? 1.45 : 1.05)))
          .stroke({ color: ringColor, alpha: alpha * (e.isFinal ? 0.82 : 0.66), width: e.isFinal ? 4 + (1 - t) * 3 : 3 + (1 - t) * 2 });
        if (t < 0.75) {
          const innerT = t / 0.75;
          this.ringGfx
            .circle(e.x, e.y, e.r * (0.45 + innerT * 0.95))
            .stroke({ color: 0xfffdf2, alpha: (1 - innerT) * 0.58, width: 2 });
        }

        // 합성 방사형 파티클
        const particles = e.particles || [];
        for (let j = 0; j < particles.length; j++) {
          const p = particles[j];
          const localT = clamp((t - p.delay) / (1 - p.delay), 0, 1);
          if (localT <= 0) continue;
          const particleEase = 1 - Math.pow(1 - localT, 2);
          const wobble = Math.sin(localT * Math.PI) * (e.isFinal ? 8 : 5);
          const dist = p.distance * particleEase;
          const px = e.x + Math.cos(p.angle) * dist + Math.cos(p.angle + Math.PI / 2) * wobble;
          const py = e.y + Math.sin(p.angle) * dist + Math.sin(p.angle + Math.PI / 2) * wobble - e.r * 0.12 * localT;
          const size = p.size * (0.72 + Math.sin(localT * Math.PI) * 0.36);

          let tex = null;
          let tint = 0xffffff;
          if (pFrames.length) {
            tex = pFrames[clamp(p.frame, 0, pFrames.length - 1)];
          } else {
            tex = (p.frame === 1 || p.frame === 5) ? this.textures.fallbackStar : this.textures.fallbackDot;
            tint = p.frame === 3 ? 0xff8fa3 : 0xffffff;
          }
          const ps = this._ensureSpritePool(this._particlePool, this.fxLayer, particleIdx++, tex);
          ps.position.set(px, py);
          ps.width = size;
          ps.height = size;
          ps.rotation = p.rot + p.spin * localT;
          ps.tint = tint;
          ps.alpha = clamp(alpha * (1 - p.delay * 0.5), 0, 1);
        }
      }

      this._hidePoolFrom(this._sunburstPool, sunburstIdx);
      this._hidePoolFrom(this._bloomPool, bloomIdx);
      this._hidePoolFrom(this._burstPool, burstIdx);
      this._hidePoolFrom(this._particlePool, particleIdx);
    }

    _renderConfetti(confettiParticles) {
      let idx = 0;
      const white = global.PIXI.Texture.WHITE;
      for (let i = 0; i < confettiParticles.length && idx < CONFETTI_MAX; i++) {
        const c = confettiParticles[i];
        const sp = this._ensureSpritePool(this._confettiPool, this.fxLayer, idx++, white);
        sp.position.set(c.x, c.y);
        sp.width = c.w;
        sp.height = c.h;
        sp.rotation = c.rot;
        sp.tint = parseHexColor(c.color, 0xffd166);
        sp.alpha = Math.min(1, (c.max - c.age) / 18);
      }
      this._hidePoolFrom(this._confettiPool, idx);
    }

    _renderFloatingTexts(floatingTexts) {
      let idx = 0;
      for (let i = 0; i < floatingTexts.length && idx < FLOATING_TEXT_MAX; i++) {
        const f = floatingTexts[i];
        if (!f._pixiKey) f._pixiKey = `${this._textIdSeq++}:${f.text}:${f.subtext || ''}`;
        const slot = this._textPool[idx++];
        const t = clamp(f.age / f.max, 0, 1);
        const pop = t < 0.18 ? (0.65 + (t / 0.18) * 0.50) : (t < 0.34 ? (1.15 - ((t - 0.18) / 0.16) * 0.15) : 1);
        const alpha = t < 0.65 ? 1 : Math.max(0, 1 - (t - 0.65) / 0.35);
        const lift = (1 - Math.pow(1 - t, 2)) * 34;

        if (slot.boundKey !== f._pixiKey) {
          slot.boundKey = f._pixiKey;
          slot.mainText.text = f.text;
          slot.mainText.style.fontSize = Math.round(f.size);
          slot.mainText.style.fill = parseHexColor(f.color, 0xfff8e7);
          slot.mainText.style.stroke = { color: parseHexColor(f.stroke, 0x4a2b16), width: 4, join: 'round' };
          if (f.subtext) {
            slot.subText.text = f.subtext;
            slot.subText.style.stroke = { color: parseHexColor(f.stroke, 0x4a2b16), width: 3.5, join: 'round' };
            slot.subText.position.set(0, -Math.round(f.size * 0.95));
            slot.subText.visible = true;
          } else {
            slot.subText.visible = false;
          }
        }

        slot.container.position.set(f.x, f.y - lift);
        slot.container.scale.set(pop, pop);
        slot.container.alpha = alpha;
        slot.container.visible = true;
      }

      for (let i = idx; i < this._textPool.length; i++) {
        this._textPool[i].container.visible = false;
      }
    }

    render(state) {
      if (!this.ready || this.destroyed || this.contextLost || !this.app) return;
      const {
        shakeX = 0,
        shakeY = 0,
        frameStep = 1,
        comboHeat = 0,
        dangerActive = false,
        dangerPulse = 0,
        aimGuide = null,
        releasePuffs = [],
        landingDustEffects = [],
        cats = [],
        mergeEffects = [],
        confettiParticles = [],
        floatingTexts = [],
        fieldFlashAlpha = 0,
        fieldFlashColor = '#FFE6A3',
        simNowMs = 0,
        nowMs = performance.now(),
        reduced = false,
      } = state || {};

      this.worldRoot.position.set(shakeX, shakeY);
      this._updateDangerLine(dangerActive, dangerPulse);
      this._renderAmbientMotes(frameStep, nowMs, reduced);
      this._renderAimGuide(aimGuide, nowMs, reduced);
      this._renderReleasePuffs(releasePuffs);
      this._renderLandingDust(landingDustEffects, reduced);
      this._renderCats(cats, simNowMs, nowMs, reduced);
      this._renderMergeEffects(mergeEffects, reduced);
      this._renderEmbers(frameStep, reduced);
      this._renderConfetti(confettiParticles);
      this._renderFloatingTexts(floatingTexts);

      if (comboHeat > 0.02 && !reduced) {
        this.feverSprite.visible = true;
        this.feverSprite.alpha = clamp(comboHeat * (0.45 + 0.12 * Math.sin(nowMs * 0.014)), 0, 0.72);
      } else {
        this.feverSprite.visible = false;
      }

      if (fieldFlashAlpha > 0.005 && !reduced) {
        this.flashSprite.visible = true;
        this.flashSprite.tint = parseHexColor(fieldFlashColor, 0xffe6a3);
        this.flashSprite.alpha = clamp(fieldFlashAlpha * 0.85, 0, 1);
      } else {
        this.flashSprite.visible = false;
      }

      this.app.renderer.render(this.app.stage);
    }

    resize(resolution = 1) {
      if (!this.ready || this.destroyed || !this.app) return;
      const res = Math.min(Math.max(1, resolution || 1), 2);
      if (this.app.renderer.resolution !== res) {
        this.app.renderer.resolution = res;
      }
      this.app.renderer.resize(this.width, this.height);
    }

    resetScene() {
      if (!this.ready || this.destroyed) return;
      for (const node of this._catNodes.values()) {
        this._releaseCatNode(node);
      }
      this._catNodes.clear();
      this._trailHistory.clear();
      for (let i = 0; i < this._embers.length; i++) this._embers[i].active = false;
      this._hidePoolFrom(this._trailPool, 0);
      this._hidePoolFrom(this._emberPool, 0);
      this._hidePoolFrom(this._dustPool, 0);
      this._hidePoolFrom(this._sunburstPool, 0);
      this._hidePoolFrom(this._bloomPool, 0);
      this._hidePoolFrom(this._burstPool, 0);
      this._hidePoolFrom(this._particlePool, 0);
      this._hidePoolFrom(this._confettiPool, 0);
      for (let i = 0; i < this._textPool.length; i++) {
        this._textPool[i].container.visible = false;
      }
      this.aimGlowSprite.visible = false;
      this.feverSprite.visible = false;
      this.aimGfx.clear();
      this.releasePuffGfx.clear();
      this.fallbackDustGfx.clear();
      this.warnGfx.clear();
      this.ringGfx.clear();
      this.flashSprite.visible = false;
      this.render({ dangerActive: false, reduced: true });
    }

    destroy() {
      if (this.destroyed) return;
      this.destroyed = true;
      this.ready = false;
      if (this.canvas && this._onContextLost) {
        this.canvas.removeEventListener('webglcontextlost', this._onContextLost, false);
      }
      if (this.canvas && this._onContextRestored) {
        this.canvas.removeEventListener('webglcontextrestored', this._onContextRestored, false);
      }
      if (this.app) {
        try { this.app.destroy(false, { children: true, texture: true }); } catch (_) {}
        this.app = null;
      }
    }
  }

  global.CatTowerPixiRenderer = CatTowerPixiRenderer;
})(window);
