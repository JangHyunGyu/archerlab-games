// CSS-pixel geometry shared by the canvas and its input hit areas.
function getBlockpangLayout(width, height) {
    const w = Math.max(240, width);
    const h = Math.max(240, height);
    const padding = Math.max(8, Math.min(w, h) * 0.025);
    const sideTray = w > h * 1.15 && h <= 600;
    const hudWidth = Math.min(w, 740);
    const scoreAreaH = Math.max(94, Math.min(124, h * 0.135));
    const trayWidth = sideTray ? Math.min(280, w * 0.34) : Math.min(w, 740);
    const trayHeight = Math.max(132, Math.min(186, h * 0.23));
    const maxBoardWidth = sideTray ? w - trayWidth - padding * 4 : w - padding * 2;
    const maxBoardHeight = h - scoreAreaH - padding * 3 - (sideTray ? 0 : trayHeight);
    let cellSize = 8;
    for (let cell = 64; cell >= 8; cell--) {
        const ext = getBlockpangBoardPanelExt(cell, w, h);
        if (cell * GRID_SIZE + ext * 2 <= Math.min(maxBoardWidth, maxBoardHeight)) {
            cellSize = cell;
            break;
        }
    }
    const boardExt = getBlockpangBoardPanelExt(cellSize, w, h);
    const grid = cellSize * GRID_SIZE;
    const boardVisual = grid + boardExt * 2;
    const boardAreaWidth = sideTray ? w - trayWidth - padding * 2 : w;
    const boardX = Math.floor((boardAreaWidth - grid) / 2);
    const boardY = Math.floor(scoreAreaH + padding + boardExt + Math.max(0, maxBoardHeight - boardVisual) / 2);
    return {
        cellSize, padding, scoreAreaH, boardX, boardY, boardExt, sideTray,
        hudWidth, hudX: (w - hudWidth) / 2,
        trayWidth,
        trayX: sideTray ? w - trayWidth - padding : (w - trayWidth) / 2,
        trayY: sideTray ? scoreAreaH + padding : boardY + grid + boardExt + padding,
        trayHeight: sideTray ? h - scoreAreaH - padding * 2 : trayHeight,
    };
}

// Title fade (400 ms) and board entrance (450 ms) of startGame, plus a short
// guard. Board and tray input is ignored until they finish, so the second
// click of a double click on a title button cannot grab or drop a tray piece.
const START_TITLE_FADE_MS = 400;
const START_BOARD_ENTRANCE_MS = 450;
const START_INPUT_GUARD_MS = 200;

class Game {
    constructor(app) { var __oc0;
        this.app = app;
        this._reducedMotion = typeof window !== 'undefined' && !!(((__oc0 = window.matchMedia) === null || __oc0 === void 0 ? void 0 : __oc0.call(window, '(prefers-reduced-motion: reduce)').matches));
        this.cellSize = 0;
        this.isGameOver = false;
        this.isAnimating = false;
        this.state = 'title'; // 'title' | 'playing' | 'gameover'
        this._pendingTimeouts = [];
        this._placementAnimationToken = 0;
        this._placementSafetyTimeoutId = null;
        this._boardInputLockedUntil = 0;
        this.rankSessionId = null;
        this.rankSessionPromise = null;
        this.rankEventQueue = [];
        this.rankFlushPromise = null;
        this.rankSyncFailed = false;
        this.rankProtocol = 0;
        this.rankSeed = 0;
        this.rankMoveSeq = 0;
        this.pieceRngState = 0;

        // ── Containers (render order) ──
        this.zoomContainer = new PIXI.Container();
        app.stage.addChild(this.zoomContainer);

        this.gameContainer = new PIXI.Container();
        this.zoomContainer.addChild(this.gameContainer);

        this.bgContainer = new PIXI.Container();
        this.gameContainer.addChild(this.bgContainer);

        // ── Managers ──
        this.sound = new SoundManager();
        this.scoreManager = new ScoreManager();

        this.board = new Board(this);
        this.gameContainer.addChild(this.board.container);

        this.tray = new PieceTray(this);
        this.gameContainer.addChild(this.tray.container);

        this.effects = new EffectManager(this);
        this.gameContainer.addChild(this.effects.container);

        this.ui = new UIManager(this);
        this.gameContainer.addChild(this.ui.container);

        this.input = new InputManager(this);

        // Hide game elements until start
        this.board.container.visible = false;
        this.tray.container.visible = false;

        // ── Background ──
        this._stars = [];
        this._nebulae = [];
        this._shootingStars = [];
        this._shootingStarPool = [];
        this._bgTime = 0;
        this._shootingStarTimer = 0;
        this._createBackground();

        // ── Background animation ticker ──
        app.ticker.add(this._updateBackground, this);

        // ── Initial layout ──
        this.resize();

        // ── Show title screen instead of starting immediately ──
        this.ui.hideGameHUD();
        this.ui.showTitleScreen();
    }

    destroy() {
        if (this._destroyed) return;
        this._destroyed = true;
        this._clearPendingTimeouts();
        this.app.ticker.remove(this._updateBackground, this);
        if (this.input) this.input.destroy();
        this.effects.destroy();
        this.ui.destroy();
        this.tray.destroy();
        this.board.destroy();
        this.sound.destroy();
        if (this.zoomContainer && !this.zoomContainer.destroyed) {
            this.zoomContainer.destroy({ children: true });
        }
    }

    // ── Start game from title screen ──
    startGame(resume = false) {
        // A second press while the title is already fading out (pointerdown +
        // delayed pointertap, keyboard repeat) would clear and restart the fade.
        const title = this.ui && this.ui.titleContainer;
        if (this.state === 'playing' && title && !title.destroyed && title._blockpangTitleHiding) return;
        this._clearPendingTimeouts();
        if (this.input) this.input.cancelDrag({ animate: false, restorePiece: true });
        if (this.board && typeof this.board.clearTransientOverlays === 'function') this.board.clearTransientOverlays();
        this.effects.clearTransient();
        if (this.ui && typeof this.ui.clearOrphanTitleScreens === 'function') {
            this.ui.clearOrphanTitleScreens({ keepCurrent: true });
        }
        this.state = 'playing';
        this._lockBoardInput(START_TITLE_FADE_MS + START_BOARD_ENTRANCE_MS + START_INPUT_GUARD_MS);
        const alLink = document.getElementById('archerlab-link');
        if (alLink) alLink.style.display = 'none';
        this.ui.hideTitleScreen(() => {
            // Counted again from the moment the board appears, in case the
            // title fade finished late on a slow frame.
            this._lockBoardInput(START_BOARD_ENTRANCE_MS + START_INPUT_GUARD_MS);
            this.ui.showGameHUD();
            this.board.container.visible = true;
            this.board.container.alpha = 0;
            this.board.container.scale.set(0.85);
            this.tray.container.visible = true;
            this.tray.container.alpha = 0;

            // Board entrance animation
            const boardRef = this.board.container;
            const trayRef = this.tray.container;
            this.effects.tweens.push({
                elapsed: 0,
                duration: START_BOARD_ENTRANCE_MS,
                update(dt) {
                    this.elapsed = advanceTransitionElapsed(this, dt);
                    const t = Math.min(this.elapsed / this.duration, 1);
                    boardRef.alpha = easeOutCubic(t);
                    boardRef.scale.set(0.85 + easeOutBack(t) * 0.15);
                    trayRef.alpha = easeOutCubic(t);
                    if (t >= 1) {
                        boardRef.scale.set(1);
                        return true;
                    }
                    return false;
                }
            });

            if (resume) {
                this.resumeGame({ clearEffects: false });
            } else {
                this._clearSave();
                this.newGame({ clearEffects: false });
            }
        });
    }

    _lockBoardInput(durationMs) {
        const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
        this._boardInputLockedUntil = Math.max(this._boardInputLockedUntil, now + durationMs);
    }

    isBoardInputLocked() {
        const now = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
        return now < this._boardInputLockedUntil;
    }

    // ── Return to title screen ──
    goToTitle() {
        this._clearPendingTimeouts();
        if (this.sound) this.sound.stopAmbient();
        if (this.input) this.input.cancelDrag({ animate: false, restorePiece: true });
        if (this.board && typeof this.board.clearTransientOverlays === 'function') this.board.clearTransientOverlays();
        this.effects.clearTransient();
        if (this.ui && typeof this.ui.clearOrphanTitleScreens === 'function') {
            this.ui.clearOrphanTitleScreens({ keepCurrent: true });
        }
        this.ui.hideGameOver();
        this.state = 'title';
        this.ui._restoreArcherLabLink();
        const alLink = document.getElementById('archerlab-link');
        if (alLink) {
            alLink.style.display = '';
            alLink.style.visibility = '';
            alLink.style.pointerEvents = '';
        }
        this.board.container.visible = false;
        this.tray.container.visible = false;
        this.ui.hideGameHUD();
        this.ui.showTitleScreen();
    }

    _scheduleTimeout(fn, delay) {
        let id = null;
        id = setTimeout(() => {
            this._pendingTimeouts = this._pendingTimeouts.filter(timeoutId => timeoutId !== id);
            fn();
        }, delay);
        this._pendingTimeouts.push(id);
        return id;
    }

    _cancelTimeout(id) {
        if (id == null) return;
        clearTimeout(id);
        this._pendingTimeouts = this._pendingTimeouts.filter(timeoutId => timeoutId !== id);
    }

    _clearPendingTimeouts() {
        this._pendingTimeouts.forEach(id => clearTimeout(id));
        this._pendingTimeouts = [];
        this._placementSafetyTimeoutId = null;
    }

    _getBoardFilledCellCount() {
        if (!this.board || !Array.isArray(this.board.grid)) return null;
        let count = 0;
        for (let r = 0; r < this.board.grid.length; r++) {
            const row = this.board.grid[r];
            if (!Array.isArray(row)) continue;
            for (let c = 0; c < row.length; c++) {
                if (row[c] !== -1) count++;
            }
        }
        return count;
    }

    getErrorMetadata(scope, extra = {}) {
        const trayFilledSlots = this.tray && Array.isArray(this.tray.slots)
            ? this.tray.slots.filter(Boolean).length
            : null;

        return {
            scope,
            state: this.state,
            isAnimating: this.isAnimating,
            isGameOver: this.isGameOver,
            placementToken: this._placementAnimationToken,
            pendingTimeouts: this._pendingTimeouts.length,
            filledCells: this._getBoardFilledCellCount(),
            trayFilledSlots,
            score: this.scoreManager ? this.scoreManager.score : null,
            level: this.scoreManager ? this.scoreManager.level : null,
            combo: this.scoreManager ? this.scoreManager.combo : null,
            screen: this.app && this.app.screen
                ? { width: this.app.screen.width, height: this.app.screen.height }
                : null,
            extra,
        };
    }

    _isCurrentPlacementAnimation(token) {
        return this.isAnimating && token === this._placementAnimationToken;
    }

    _finishPlacementAnimation(token) {
        if (token !== this._placementAnimationToken) return false;
        this._cancelTimeout(this._placementSafetyTimeoutId);
        this._placementSafetyTimeoutId = null;
        this.isAnimating = false;
        return true;
    }

    _armPlacementSafetyTimeout(token, delay = 3000) {
        this._cancelTimeout(this._placementSafetyTimeoutId);
        this._placementSafetyTimeoutId = this._scheduleTimeout(() => {
            if (!this._isCurrentPlacementAnimation(token) || this.state !== 'playing') return;

            if (document.hidden) {
                this._armPlacementSafetyTimeout(token, 1000);
                return;
            }

            if (window._sendGameError) {
                window._sendGameError(
                    'GameStuck',
                    'isAnimating stuck — auto-recovering',
                    '',
                    'Game.js:placePiece',
                    this.getErrorMetadata('placement-safety-timeout', {
                        token,
                        delayMs: delay,
                        documentHidden: !!document.hidden,
                        trayAllPlaced: this.tray.allPlaced(),
                    })
                );
            }

            if (typeof this._pendingClearApply === 'function') {
                const apply = this._pendingClearApply;
                this._pendingClearApply = null;
                try { apply(); } catch (_) {}
                this.ui.updateScore(this.scoreManager.score, this.scoreManager.bestScore);
                this.ui.updateLevel(this.scoreManager.level, this.scoreManager.levelProgress);
            }

            if (this.tray.allPlaced()) {
                this.generatePieces();
            } else {
                this._checkGameOver();
            }

            this._finishPlacementAnimation(token);
        }, delay);
    }

    _beginPlacementAnimation() {
        const token = ++this._placementAnimationToken;
        this.isAnimating = true;
        this._armPlacementSafetyTimeout(token);
        return token;
    }

    _createBackground() {
        // Destroy old background objects to free GPU memory
        const oldChildren = this.bgContainer.removeChildren();
        oldChildren.forEach(c => c.destroy({ children: true }));
        this._stars = [];
        this._nebulae = [];
        this._shootingStars = [];
        if (this._shootingStarPool) {
            this._shootingStarPool.forEach(g => { if (!g.destroyed) g.destroy(); });
            this._shootingStarPool = [];
        }

        const w = this.app.screen.width;
        const h = this.app.screen.height;

        const bgTexture = getBlockpangTexture('arcadeBg');
        if (bgTexture) {
            const bgSprite = new PIXI.Sprite(bgTexture);
            const textureW = Math.max(1, bgTexture.width || (bgTexture.orig && bgTexture.orig.width) || w);
            const textureH = Math.max(1, bgTexture.height || (bgTexture.orig && bgTexture.orig.height) || h);
            const coverScale = Math.max(w / textureW, h / textureH);
            bgSprite.width = textureW * coverScale;
            bgSprite.height = textureH * coverScale;
            bgSprite.position.set(
                Math.floor((w - bgSprite.width) * 0.5),
                Math.floor((h - bgSprite.height) * 0.5)
            );
            this.bgContainer.addChild(bgSprite);
        }

        // Dark neon base (fallback plus a tint layer over the bitmap)
        const baseBg = new PIXI.Graphics();
        baseBg.rect(0, 0, w, h).fill({ color: THEME.bg, alpha: bgTexture ? 0.62 : 1 });
        baseBg.rect(0, h * 0.42, w, h * 0.58).fill({ color: THEME.bgDeep, alpha: bgTexture ? 0.18 : 0.75 });
        baseBg.rect(0, h * 0.78, w, h * 0.22).fill({ color: THEME.accentSoft, alpha: 0.20 });
        this.bgContainer.addChild(baseBg);
        this.bgBase = baseBg;

        // Drifting neon glow fields for a little life without heavy particle churn.
        const blobColors = [THEME.secondary, THEME.accent, THEME.gold];
        for (let i = 0; i < 3; i++) {
            const g = new PIXI.Graphics();
            const r = Math.min(w, h) * (0.36 + i * 0.12);
            for (let j = 6; j >= 0; j--) {
                g.circle(0, 0, r + j * 18)
                 .fill({ color: blobColors[i], alpha: 0.008 });
            }
            const bx = i === 0 ? w * 0.16 : i === 1 ? w * 0.84 : w * 0.5;
            const by = i === 0 ? h * 0.25 : i === 1 ? h * 0.72 : h * 0.92;
            g.position.set(bx, by);
            this.bgContainer.addChild(g);
            this._nebulae.push({
                gfx: g, baseX: bx, baseY: by,
                speed: 0.00012 + Math.random() * 0.00008,
                range: 14 + Math.random() * 10,
                phase: Math.random() * Math.PI * 2,
                rotSpeed: 0,
                pulseSpeed: 0.0004,
                pulsePhase: Math.random() * Math.PI * 2,
            });
        }

        // (Starfield and shooting stars removed — casual puzzle aesthetic)
        this._starContainer = new PIXI.Container();
        this._shootingStarContainer = new PIXI.Container();
    }


    _updateBackground(ticker) {
        if (this._reducedMotion) return;
        const delta = ticker.deltaTime;
        const dt = delta * (1000 / 60);
        this._bgTime += dt;

        // Gentle blob drift for subtle life (no starfield / shooting stars)
        this._nebulae.forEach(neb => {
            const t = this._bgTime * neb.speed + neb.phase;
            neb.gfx.x = neb.baseX + Math.sin(t) * neb.range;
            neb.gfx.y = neb.baseY + Math.cos(t * 0.7) * neb.range * 0.5;
            const pulse = 1 + Math.sin(this._bgTime * neb.pulseSpeed + neb.pulsePhase) * 0.04;
            neb.gfx.scale.set(pulse);
        });
    }

    resize() {
        if (this.input && (this.input.dragging || this.input.dragReturning)) {
            this.input.cancelDrag({ animate: false, restorePiece: true });
        }
        if (this.board && typeof this.board.clearTransientOverlays === 'function') this.board.clearTransientOverlays();
        const w = this.app.screen.width;
        const h = this.app.screen.height;
        const layout = getBlockpangLayout(w, h);
        this.cellSize = layout.cellSize;
        this.board.resize(this.cellSize, layout.boardX, layout.boardY);
        this.tray.resize(this.cellSize, layout.trayWidth, layout.trayHeight, layout.trayX, layout.trayY, layout.sideTray);
        this.ui.resize(layout.hudWidth, layout.scoreAreaH, layout.padding, layout.hudX);
        this.input.updateHitArea();

        // Only recreate background if dimensions changed significantly (>5px)
        if (!this._lastBgW || !this._lastBgH ||
            Math.abs(w - this._lastBgW) > 5 || Math.abs(h - this._lastBgH) > 5) {
            this._lastBgW = w;
            this._lastBgH = h;
            this._createBackground();
        }

        // Resize title screen or open overlays cleanly
        if (this.state === 'title' && this.ui.titleContainer) {
            this.ui.showTitleScreen();
        }
        if (this.ui && typeof this.ui.handleViewportResize === 'function') {
            this.ui.handleViewportResize();
        }
    }

    newGame({ clearEffects = true } = {}) {
        this._clearPendingTimeouts();
        if (this.input) this.input.cancelDrag({ animate: false, restorePiece: true });
        if (this.board && typeof this.board.clearTransientOverlays === 'function') this.board.clearTransientOverlays();
        if (clearEffects) {
            this.effects.clearTransient();
        } else {
            this.effects.trimPool();
        }
        this.state = 'playing';
        this.isGameOver = false;
        this.isAnimating = false;
        this.scoreManager.reset();
        this.board.clearAll();
        this._initRankSeed();
        this._startRankSession();
        this.ui.updateScore(0, this.scoreManager.bestScore);
        this.ui.updateLevel(1, 0);
        this.sound.startAmbient();
        this.generatePieces();
    }

    restart() {
        this.ui.hideGameOver();
        this.newGame();
    }

    _resetRankSessionState() {
        this.rankRunToken = {};
        this.rankSessionId = null;
        this.rankSessionPromise = null;
        this.rankEventQueue = [];
        this.rankFlushPromise = null;
        this.rankSyncFailed = false;
    }

    _initRankSeed(seed = makeBlockpangSeed()) {
        this.rankProtocol = 2;
        this.rankSeed = normalizeBlockpangSeed(seed);
        this.pieceRngState = this.rankSeed;
        this.rankMoveSeq = 0;
    }

    _nextPieceRandom() {
        if (!this.pieceRngState) this._initRankSeed();
        const result = nextBlockpangRandomState(this.pieceRngState);
        this.pieceRngState = result.state;
        return result.value;
    }

    _generateRankPiece(level) {
        return generateRandomPiece(level, () => this._nextPieceRandom());
    }

    async _createRankSession() {
        const token = this.rankRunToken;
        if (!this.rankSeed) this._initRankSeed();
        const res = await fetch(`${GAME_API_URL}/score-sessions`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            body: JSON.stringify({
                game_id: GAME_ID_BLOCKPANG,
                seed: this.rankSeed,
            }),
        });
        if (!res.ok) throw new Error(`rank session ${res.status}`);
        const data = await res.json();
        if (token !== this.rankRunToken) return null;
        if (!data || !data.session_id) throw new Error('rank session response invalid');
        if (data.protocol !== 2 || normalizeBlockpangSeed(data.seed) !== this.rankSeed) {
            throw new Error('rank session protocol mismatch');
        }
        this.rankSessionId = data.session_id;
        this._autoSave();
        return this.rankSessionId;
    }

    _startRankSession() {
        this._resetRankSessionState();
        const token = this.rankRunToken;
        this.rankSessionPromise = this._createRankSession().catch((e) => { var __oc1, __oc2;
            if (token !== this.rankRunToken) return null;
            this.rankSyncFailed = true;
            (((__oc2 = (__oc1 = window.ArcherLabClientErrorReporter) === null || __oc1 === void 0 ? void 0 : __oc1.reportCodeException) === null || __oc2 === void 0 ? void 0 : __oc2.call(__oc1, e, { phase: 'rank-session' }, 'ranking_client_exception')));
            console.warn('[Blockpang] rank session failed:', e.message);
            return null;
        });
    }

    _restoreRankSession(sessionId, restoredScore = 0, rankData = {}) {
        this._resetRankSessionState();
        const protocol = Number(rankData.protocol || 0);
        const seed = normalizeBlockpangSeed(rankData.seed || 0);
        const rngState = normalizeBlockpangSeed(rankData.rngState || 0);
        const moveSeq = parseInt(rankData.moveSeq || 0, 10);
        if (!sessionId && window.ArcherRanking && seed) {
            const candidates = window.ArcherRanking.pending().filter(entry => { var __oc3; return (
entry.gameId === GAME_ID_BLOCKPANG
                && entry.path === '/score-sessions' && normalizeBlockpangSeed((((__oc3 = entry.body) === null || __oc3 === void 0 ? void 0 : __oc3.seed))) === seed
); });
            if (candidates.length === 1) sessionId = candidates[0].sessionId;
        }
        if (sessionId && protocol === 2 && seed && rngState && Number.isFinite(moveSeq)) {
            this.rankSessionId = String(sessionId);
            this.rankSessionPromise = Promise.resolve(this.rankSessionId);
            this.rankProtocol = protocol;
            this.rankSeed = seed;
            this.pieceRngState = rngState;
            this.rankMoveSeq = Math.max(0, moveSeq);
        } else if (sessionId || restoredScore > 0) {
            this.rankSyncFailed = true;
        } else {
            this._initRankSeed();
            this._startRankSession();
        }
    }

    _ensureRankSession() {
        if (this.rankSessionId) return Promise.resolve(this.rankSessionId);
        if (!this.rankSessionPromise) {
            const token = this.rankRunToken;
            this.rankSessionPromise = this._createRankSession().catch((e) => {
                if (token !== this.rankRunToken) return null;
                this.rankSyncFailed = true;
                throw e;
            });
        }
        return this.rankSessionPromise;
    }

    _queueRankMove(slotIndex, gridX, gridY) { var __oc4;
        if (this.rankSyncFailed) return;
        const event = {
            type: 'move',
            seq: this.rankMoveSeq + 1,
            slot_index: slotIndex,
            grid_x: gridX,
            grid_y: gridY,
        };
        this.rankMoveSeq = event.seq;
        if (this.rankSyncFailed || !event) return;
        (((__oc4 = window.ArcherRanking) === null || __oc4 === void 0 ? void 0 : __oc4.track(GAME_ID_BLOCKPANG, event, this.rankSessionId)));
        this.rankEventQueue.push(event);
        this.flushRankEvents();
    }

    async flushRankEvents() {
        if (this.rankFlushPromise) return this.rankFlushPromise;
        const token = this.rankRunToken;
        this.rankFlushPromise = (async () => {
            if (this.rankSyncFailed) return false;
            const sessionId = await this._ensureRankSession();
            if (token !== this.rankRunToken) return false;
            if (!sessionId) return false;
            while (this.rankEventQueue.length > 0) {
                const batch = this.rankEventQueue.slice(0, 20);
                const res = await fetch(`${GAME_API_URL}/score-events`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
                    body: JSON.stringify({
                        game_id: GAME_ID_BLOCKPANG,
                        session_id: sessionId,
                        events: batch,
                    }),
                });
                if (token !== this.rankRunToken) return false;
                if (!res.ok) {
                    throw new Error(`rank event ${res.status}`);
                }
                const data = await res.json().catch(() => null);
                if (token !== this.rankRunToken) return false;
                if (!data || data.success !== true) throw new Error('rank event response invalid');
                this.rankEventQueue.splice(0, batch.length);
            }
            return true;
        })().catch((e) => { var __oc5, __oc6;
            if (token !== this.rankRunToken) return false;
            this.rankSyncFailed = true;
            (((__oc6 = (__oc5 = window.ArcherLabClientErrorReporter) === null || __oc5 === void 0 ? void 0 : __oc5.reportCodeException) === null || __oc6 === void 0 ? void 0 : __oc6.call(__oc5, e, { phase: 'rank-sync' }, 'ranking_client_exception')));
            console.warn('[Blockpang] rank sync failed:', e.message);
            return false;
        }).finally(() => {
            if (token === this.rankRunToken) this.rankFlushPromise = null;
        });
        return this.rankFlushPromise;
    }

    generatePieces() {
        const lv = this.scoreManager.level;
        const pieces = [
            this._generateRankPiece(lv),
            this._generateRankPiece(lv),
            this._generateRankPiece(lv),
        ];
        this.tray.setPieces(pieces);
        this._checkGameOver();
    }

    placePiece(slotIndex, gridX, gridY) {
        const piece = this.tray.slots[slotIndex];
        if (!piece) return;
        if (this.board && typeof this.board.clearTransientOverlays === 'function') this.board.clearTransientOverlays();

        const animationToken = this._beginPlacementAnimation();

        const result = this.board.place(piece.shape, gridX, gridY, piece.colorIndex);
        this.tray.removePiece(slotIndex);

        this.scoreManager.addPlacementScore(piece.cellCount);
        this._queueRankMove(slotIndex, gridX, gridY);
        this.sound.playPlace();
        this.effects.playPlaceEffect(result.sprites);

        // Ring burst at placement center
        const boardPos = this.board.getGlobalPosition();
        const cx = boardPos.x + (gridX + piece.cols / 2) * this.cellSize;
        const cy = boardPos.y + (gridY + piece.rows / 2) * this.cellSize;
        this.effects.playPlacementImpact(
            cx,
            cy,
            BLOCK_COLORS[piece.colorIndex].glow,
            piece.cellCount
        );

        this._scheduleTimeout(() => {
            if (!this._isCurrentPlacementAnimation(animationToken)) return;

            this._handleLineClear(() => {
                if (!this._isCurrentPlacementAnimation(animationToken)) return;

                this.ui.updateScore(this.scoreManager.score, this.scoreManager.bestScore);
                this.ui.updateLevel(this.scoreManager.level, this.scoreManager.levelProgress);

                if (this.tray.allPlaced()) {
                    this.generatePieces();
                } else {
                    this._checkGameOver();
                }

                this._finishPlacementAnimation(animationToken);
                this._autoSave();
            });
        }, 120);
    }

    _handleLineClear(onComplete) {
        const clearResult = this.board.checkAndClearLines();

        if (clearResult.lines === 0) {
            this.scoreManager.addClearScore(0);
            onComplete();
            return;
        }

        const result = this.scoreManager.addClearScore(clearResult.lines);
        const pts = result.points;
        const combo = this.scoreManager.combo;

        if (combo > 1 && clearResult.lines >= 2) {
            // 콤보 + 멀티라인 동시: 유리 깨지는 소리 먼저 → 콤보 사운드
            this.sound.playClear(clearResult.lines);
            this._scheduleTimeout(() => this.sound.playCombo(combo), 150);
        } else if (combo > 1) {
            this.sound.playCombo(combo);
        } else {
            this.sound.playClear(clearResult.lines);
        }

        // 모바일/태블릿 진동 피드백 (콤보 + 라인수 조합)
        if (navigator.vibrate) {
            const lines = clearResult.lines;
            if (combo >= 6) {
                // 콤보 Tier 3: 강렬한 롱 진동 + 스타카토 연타
                navigator.vibrate([200, 30, 60, 20, 60, 20, 60, 20, 150, 40, 40, 15, 40, 15, 40]);
            } else if (combo >= 4) {
                // 콤보 Tier 2: 강한 진동 + 빠른 연타
                navigator.vibrate([150, 30, 50, 20, 50, 20, 50, 30, 120]);
            } else if (combo >= 2) {
                // 콤보 Tier 1: 중간 연타
                navigator.vibrate([80, 25, 40, 20, 40, 25, 80]);
            } else if (lines >= 4) {
                // 4줄+: 강렬한 더블 임팩트
                navigator.vibrate([150, 25, 60, 20, 60, 20, 120, 30, 50, 15, 50]);
            } else if (lines === 3) {
                // 3줄: 강한 임팩트 + 연타
                navigator.vibrate([120, 25, 50, 20, 50, 25, 80]);
            } else if (lines === 2) {
                // 2줄: 중간 임팩트
                navigator.vibrate([80, 25, 40, 20, 60]);
            } else {
                // 1줄: 가벼운 탭
                navigator.vibrate([40, 20, 25]);
            }
        }

        if (clearResult.rows || clearResult.cols) {
            const boardPos = this.board.getGlobalPosition();
            this.effects.playLineSweep(clearResult.rows || [], clearResult.cols || [], boardPos);
        }

        if (clearResult.lines >= 2) {
            const pulse = Math.min(0.022, 0.008 + clearResult.lines * 0.004);
            this.effects.playScreenZoomPulse(pulse, 240);
        }

        this._pendingClearApply = clearResult.apply;
        this.effects.playFlashEffect(clearResult.sprites, () => {
            this._pendingClearApply = null;
            try {
                clearResult.apply();

                const boardPos = this.board.getGlobalPosition();
                this.effects.playClearEffect(clearResult.cells, boardPos);
                this.effects.playBoardResonance(
                    boardPos,
                    clearResult.lines,
                    clearResult.cells
                );

                // Calculate center of cleared cells
                let avgX = 0, avgY = 0;
                if (clearResult.cells.length > 0) {
                    clearResult.cells.forEach(c => { avgX += c.col; avgY += c.row; });
                    avgX = boardPos.x + (avgX / clearResult.cells.length) * this.cellSize + this.cellSize / 2;
                    avgY = boardPos.y + (avgY / clearResult.cells.length) * this.cellSize + this.cellSize / 2;
                }

                // ── Clamp popup positions inside screen ──
                const screenW = this.app.screen.width;
                const screenH = this.app.screen.height;
                const clampX = (v) => Math.max(60, Math.min(screenW - 60, v));
                const clampY = (v) => Math.max(40, Math.min(screenH - 40, v));

                // ── Effect + Popup System ──
                const fxX = clampX(avgX);
                const fxY = clampY(avgY);
                const midCell = clearResult.cells[Math.floor(clearResult.cells.length / 2)];
                const popupX = clampX(boardPos.x + midCell.col * this.cellSize + this.cellSize / 2);
                const popupY = clampY(boardPos.y + midCell.row * this.cellSize);

                if (combo > 1 && clearResult.lines >= 2) {
                    // ── 콤보 + 멀티라인 동시: 시차(stagger) 연출 ──
                    this.effects.playSingleClearEffect(clearResult.lines, fxX, fxY, clearResult.cells);
                    const mlY = clampY(popupY - this.cellSize * 2.5);
                    this.effects.showMultiLinePopup(popupX, mlY, clearResult.lines);

                    this._scheduleTimeout(() => {
                        this.effects.playComboEffect(combo, fxX, fxY, clearResult.lines);
                    }, 180);

                    this._scheduleTimeout(() => {
                        this.effects.showScorePopup(popupX, popupY, `+${pts}`);
                    }, 100);

                } else if (combo > 1) {
                    this.effects.playComboEffect(combo, fxX, fxY, clearResult.lines);
                    this.effects.showScorePopup(popupX, popupY, `+${pts}`);

                } else {
                    if (clearResult.cells.length > 0) {
                        this.effects.playSingleClearEffect(clearResult.lines, fxX, fxY, clearResult.cells);
                    }
                    this.effects.showScorePopup(popupX, popupY, `+${pts}`);

                    if (clearResult.lines >= 2) {
                        const mlY = clampY(popupY - this.cellSize * 2);
                        this.effects.showMultiLinePopup(popupX, mlY, clearResult.lines);
                    }
                }

                if (result.leveledUp) {
                    this.sound.playLevelUp();
                    this.effects.showLevelUp(result.level);
                }

                if (this.board.isEmpty()) {
                    const pcBonus = this.scoreManager.addPerfectClearBonus();
                    this.sound.playPerfectClear();
                    this.effects.showPerfectClear();
                    this._scheduleTimeout(() => {
                        this.effects.showBonusPopup(
                            this.app.screen.width / 2,
                            boardPos.y + (GRID_SIZE * this.cellSize) / 2 + 40,
                            `PERFECT +${pcBonus}`,
                            0xFF4081
                        );
                    }, 500);
                }
            } catch (e) {
                if (window._sendGameError) {
                    window._sendGameError(
                        'LineClearError',
                        e.message || String(e),
                        e.stack || '',
                        'Game.js:_handleLineClear',
                        this.getErrorMetadata('line-clear', {
                            lines: clearResult.lines,
                            clearedCells: clearResult.cells.length,
                            rows: clearResult.rows || [],
                            cols: clearResult.cols || [],
                        })
                    );
                }
            }

            onComplete();
        });
    }

    // ── Auto-Save / Resume ──

    _autoSave() { var __oc7;
        try {
            const data = {
                grid: this.board.grid.map(row => [...row]),
                slots: this.tray.slots.map(s => s ? {
                    shape: s.shape,
                    colorIndex: s.colorIndex,
                    rows: s.rows,
                    cols: s.cols,
                    cellCount: s.cellCount,
                } : null),
                score: this.scoreManager.score,
                combo: this.scoreManager.combo,
                level: this.scoreManager.level,
                linesCleared: this.scoreManager.linesCleared,
                totalLinesForLevel: this.scoreManager.totalLinesForLevel,
                rankSessionId: this.rankSessionId || (((__oc7 = window.ArcherRanking) === null || __oc7 === void 0 ? void 0 : __oc7.sessionId(GAME_ID_BLOCKPANG))),
                rankProtocol: this.rankProtocol,
                rankSeed: this.rankSeed,
                rankMoveSeq: this.rankMoveSeq,
                pieceRngState: this.pieceRngState,
                ts: Date.now(),
            };
            localStorage.setItem('blockpang_save', JSON.stringify(data));
        } catch (_) {}
    }

    _clearSave() {
        try { localStorage.removeItem('blockpang_save'); } catch (_) {}
    }

    static hasSavedGame() {
        try {
            const raw = localStorage.getItem('blockpang_save');
            if (!raw) return false;
            JSON.parse(raw);
            return true;
        } catch (_) { return false; }
    }

    static getSavedScore() {
        try {
            const data = JSON.parse(localStorage.getItem('blockpang_save'));
            return ((data === null || data === void 0 ? void 0 : data.score)) || 0;
        } catch (_) { return 0; }
    }

    resumeGame({ clearEffects = true } = {}) {
        let raw = null;
        try {
            raw = localStorage.getItem('blockpang_save');
            if (!raw) { this.newGame(); return; }
            const data = JSON.parse(raw);

            this._clearPendingTimeouts();
            if (this.input) this.input.cancelDrag({ animate: false, restorePiece: true });
            if (this.board && typeof this.board.clearTransientOverlays === 'function') this.board.clearTransientOverlays();
            if (clearEffects) {
                this.effects.clearTransient();
            } else {
                this.effects.trimPool();
            }
            this.state = 'playing';
            this.isGameOver = false;
            this.isAnimating = false;

            // Restore board
            this.board.clearAll();
            for (let r = 0; r < GRID_SIZE; r++) {
                for (let c = 0; c < GRID_SIZE; c++) {
                    const colorIdx = data.grid[r][c];
                    this.board.grid[r][c] = colorIdx;
                    if (colorIdx >= 0) {
                        const sprite = this.board.cellSprites[r][c];
                        sprite.texture = this.board.cellTextures[colorIdx];
                        this.board.fitCellSprite(sprite, r, c);
                        sprite.visible = true;
                        sprite.alpha = 1;
                    }
                }
            }

            // Restore score
            this.scoreManager.score = data.score;
            this.scoreManager.combo = data.combo;
            this.scoreManager.level = data.level;
            this.scoreManager.linesCleared = data.linesCleared;
            this.scoreManager.totalLinesForLevel = data.totalLinesForLevel;
            this._restoreRankSession(data.rankSessionId, data.score || 0, {
                protocol: data.rankProtocol,
                seed: data.rankSeed,
                rngState: data.pieceRngState,
                moveSeq: data.rankMoveSeq,
            });

            this.ui.updateScore(data.score, this.scoreManager.bestScore);
            this.ui.updateLevel(data.level, this.scoreManager.levelProgress);

            // Restore tray pieces
            this.tray.setPieces(data.slots.map(s => s || null));

            this.sound.startAmbient();
            this._checkGameOver();
        } catch (e) {
            if (window._sendGameError) {
                window._sendGameError(
                    'ResumeError',
                    e.message || String(e),
                    e.stack || '',
                    'Game.js:resumeGame',
                    this.getErrorMetadata('resume-game', {
                        hasSavedData: !!raw,
                        savedDataLength: raw ? raw.length : 0,
                    })
                );
            }
            this._clearSave();
            this.newGame();
        }
    }

    _checkGameOver() {
        const pieces = this.tray.slots;
        for (let i = 0; i < 3; i++) {
            if (!pieces[i]) continue;
            if (this.board.canPlaceAnywhere(pieces[i].shape)) return;
        }

        this.state = 'gameover';
        this.isGameOver = true;
        const previousBestScore = this.scoreManager.bestScore;
        this.scoreManager.finalize();
        this._clearSave();
        this.sound.stopAmbient();
        this.sound.playGameOver();

        const isNewBest = this.scoreManager.score > previousBestScore;
        const finalScore = this.scoreManager.score;
        const bestScore = this.scoreManager.bestScore;
        this.flushRankEvents();

        this._scheduleTimeout(() => {
            // Show name input first, then game over screen
            this.ui.showNameInput(finalScore, () => {
                this.ui.showGameOver(finalScore, bestScore, isNewBest);
            });
        }, 600);
    }
}
