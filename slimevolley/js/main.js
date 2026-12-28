function svt(key, fallback) {
    const value = window.SlimeVolleyI18n && window.SlimeVolleyI18n.t(key);
    return value && value !== key ? value : fallback;
}

function svtf(key, fallback, values = {}) {
    let text = svt(key, fallback);
    for (const [name, value] of Object.entries(values)) {
        text = text.split(`{${name}}`).join(value);
    }
    return text;
}

// Main Game Controller
class SlimeVolleyGame {
    constructor() {
        this.physics = new PhysicsEngine();
        this.renderer = null;
        this.sound = new SoundManager();
        this.network = new NetworkClient('slimevolley');
        this.lobby = null;
        this.botMap = new Map(); // slimeId -> BotAI
        this.running = false;
        this.mode = null; // 'practice' | 'multiplayer'
        this.mySlimeId = 0;
        this.myTeam = 0;
        this.keys = {};
        this.gameLoop = null;
        this.countdown = 0;
        this.countdownTimer = null;
        this.gameOverTimer = null;
        this.relayUrl = 'wss://relay.archerlab.dev';
        this._migrating = false;
        this._playingAlone = false; // 새 방장 연결 실패 뒤 혼자 봇과 이어서 진행 중

        // 멀티플레이 롤백 세션과 화면 보정
        this.rollback = null;
        this._hostId = null;
        this._pendingGameOver = null;
        this._resetVisuals();

        // 가로 회전 안내(#rotate-overlay)가 뜨는 조건. css/style.css와 동일
        this._rotateQuery = window.matchMedia
            ? window.matchMedia('(max-width: 768px) and (orientation: portrait), (hover: none) and (pointer: coarse) and (orientation: portrait)')
            : null;

        this.setupInput();
        this.setupNetworkHandlers();
    }

    async init() {
        this.renderer = new GameRenderer(document.getElementById('game-canvas-container'));
        this.lobby = new LobbyManager(this);

        let soundInitStarted = false;
        const initSound = () => {
            if (soundInitStarted) return;
            soundInitStarted = true;
            this.sound.init();
            document.removeEventListener('pointerdown', initSound);
            document.removeEventListener('touchstart', initSound);
            document.removeEventListener('click', initSound);
            document.removeEventListener('keydown', initSound);
        };
        document.addEventListener('pointerdown', initSound, { passive: true });
        document.addEventListener('touchstart', initSound, { passive: true });
        document.addEventListener('click', initSound);
        document.addEventListener('keydown', initSound);

        this.updateSoundButton();
        window.addEventListener('slimevolley:languagechange', () => this.updateSoundButton());
    }

    setupInput() {
        this._onKeyDown = (e) => {
            if (e.repeat) return;
            this.keys[e.code] = true;
            if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
                if (this.running) e.preventDefault();
            }
        };
        this._onKeyUp = (e) => {
            this.keys[e.code] = false;
        };
        window.addEventListener('keydown', this._onKeyDown);
        window.addEventListener('keyup', this._onKeyUp);
        this._onInputBlur = () => this.resetInput();
        this._onInputVisibility = () => {
            if (document.hidden) this.resetInput();
            if (this.sound && typeof this.sound.handleVisibilityChange === 'function') {
                this.sound.handleVisibilityChange(document.hidden);
            }
        };
        window.addEventListener('blur', this._onInputBlur);
        document.addEventListener('visibilitychange', this._onInputVisibility);

        this.setupMobileControls();
    }

    resetInput() {
        this.keys = {};
        if (this._resetTouchInput) this._resetTouchInput();
    }

    setupMobileControls() {
        const isTouchDevice = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
        const mobileControls = document.getElementById('mobile-controls');
        const controlsGuide = document.querySelector('.controls-guide');

        if (isTouchDevice) {
            if (mobileControls) mobileControls.style.display = 'block';
            if (controlsGuide) controlsGuide.style.display = 'none';
        }

        const moveZone = document.getElementById('touch-move-zone');
        const jumpZone = document.getElementById('touch-jump-zone');
        const joystickKnob = document.getElementById('joystick-knob');
        if (!moveZone || !jumpZone) return;

        let moveStartX = null;
        let moveTouchId = null;
        let jumpTouchId = null;

        this._resetTouchInput = () => {
            moveStartX = null;
            moveTouchId = null;
            jumpTouchId = null;
            moveZone.classList.remove('active');
            jumpZone.classList.remove('active');
            if (joystickKnob) joystickKnob.style.transform = '';
        };
        const DEAD_ZONE = 3;
        const MAX_DRAG = 15;

        const pickTouch = (e, trackedId) => {
            const list = (e.changedTouches && e.changedTouches.length) ? e.changedTouches : e.touches;
            if (!list || list.length === 0) return null;
            if (trackedId === null || trackedId === undefined) return list[0];
            for (let i = 0; i < list.length; i++) {
                const tid = list[i].identifier !== undefined ? list[i].identifier : 'default';
                if (tid === trackedId) return list[i];
            }
            // Fallback for synthetic single-touch events without identifiers
            if (!e.changedTouches) return list[0];
            return null;
        };

        this._onMoveStart = (e) => {
            e.preventDefault();
            if (moveTouchId !== null) return;
            const touch = pickTouch(e, null);
            if (!touch) return;
            moveTouchId = touch.identifier !== undefined ? touch.identifier : 'default';
            moveStartX = touch.clientX;
            moveZone.classList.add('active');
        };
        this._onMoveMove = (e) => {
            e.preventDefault();
            if (moveStartX === null) return;
            const touch = pickTouch(e, moveTouchId);
            if (!touch) return;
            const dx = touch.clientX - moveStartX;
            this.keys['ArrowLeft'] = dx < -DEAD_ZONE;
            this.keys['ArrowRight'] = dx > DEAD_ZONE;
            if (joystickKnob) {
                const clampedDx = Math.max(-MAX_DRAG, Math.min(MAX_DRAG, dx));
                joystickKnob.style.transform = `translateX(${clampedDx}px)`;
            }
        };
        this._onMoveEnd = (e) => {
            e.preventDefault();
            const touch = pickTouch(e, moveTouchId);
            if (!touch && moveTouchId !== null) return;
            moveStartX = null;
            moveTouchId = null;
            this.keys['ArrowLeft'] = false;
            this.keys['ArrowRight'] = false;
            moveZone.classList.remove('active');
            if (joystickKnob) joystickKnob.style.transform = '';
        };
        moveZone.addEventListener('touchstart', this._onMoveStart, { passive: false });
        moveZone.addEventListener('touchmove', this._onMoveMove, { passive: false });
        moveZone.addEventListener('touchend', this._onMoveEnd, { passive: false });
        moveZone.addEventListener('touchcancel', this._onMoveEnd, { passive: false });

        this._onJumpStart = (e) => {
            e.preventDefault();
            if (jumpTouchId !== null) return;
            const touch = pickTouch(e, null);
            if (!touch) return;
            jumpTouchId = touch.identifier !== undefined ? touch.identifier : 'default';
            this.keys['ArrowUp'] = true;
            jumpZone.classList.add('active');
        };
        this._onJumpEnd = (e) => {
            e.preventDefault();
            const touch = pickTouch(e, jumpTouchId);
            if (!touch && jumpTouchId !== null) return;
            jumpTouchId = null;
            this.keys['ArrowUp'] = false;
            jumpZone.classList.remove('active');
        };
        jumpZone.addEventListener('touchstart', this._onJumpStart, { passive: false });
        jumpZone.addEventListener('touchend', this._onJumpEnd, { passive: false });
        jumpZone.addEventListener('touchcancel', this._onJumpEnd, { passive: false });
    }

    getMyInput() {
        if (!this._myInput) this._myInput = { left: false, right: false, jump: false };
        this._myInput.left = this.keys['ArrowLeft'] || this.keys['KeyA'] || false;
        this._myInput.right = this.keys['ArrowRight'] || this.keys['KeyD'] || false;
        this._myInput.jump = this.keys['ArrowUp'] || this.keys['KeyW'] || this.keys['Space'] || false;
        return this._myInput;
    }

    // === Practice Mode ===
    async startPractice(myTeamSize, botTeamSize, difficulty) {
        this.resetInput();
        this.enterFullscreen();
        this.mode = 'practice';
        this.myTeam = 0;
        this.physics.reset();
        this.physics.configure({ sets: 1, scorePerSet: CONFIG.MAX_SCORE, deuce: true });
        this.physics.initSlimes([myTeamSize, botTeamSize]);

        this.botMap = new Map();
        let botIdx = 0;
        for (const slime of this.physics.slimes) {
            if (slime.team === 1) {
                slime.isBot = true;
                slime.nickname = 'Bot ' + (++botIdx);
                this.botMap.set(slime.id, new BotAI(difficulty));
            } else if (slime.id > 0) {
                slime.isBot = true;
                slime.nickname = 'Bot ' + (++botIdx);
                this.botMap.set(slime.id, new BotAI(difficulty));
            } else {
                slime.nickname = 'Player';
            }
        }

        this.mySlimeId = 0;

        if (!this.renderer.initialized) {
            await this.renderer.init();
        } else {
            this.renderer.clearSlimes();
            this.renderer.clearBall();
        }
        this.renderer.setNetworkPing(0);

        this.lobby.showScreen('game-screen');
        this.startCountdown();
    }

    // 회전 안내가 화면을 가리는 동안 연습 경기 정지. 멀티플레이는 계속 진행
    isPracticeHeld() {
        return this.mode === 'practice' && !!(this._rotateQuery && this._rotateQuery.matches);
    }

    startCountdown() {
        if (this.countdownTimer) {
            clearInterval(this.countdownTimer);
            this.countdownTimer = null;
        }
        if (this.gameOverTimer) {
            clearTimeout(this.gameOverTimer);
            this.gameOverTimer = null;
        }

        // Position ball cleanly at serve start and render initial frame immediately
        const halfW = CONFIG.COURT_WIDTH / 2;
        this.physics.ball.x = this.physics.servingTeam === 0 ? halfW / 2 : halfW + halfW / 2;
        this.physics.ball.y = 80;
        this.physics.ball.vx = 0;
        this.physics.ball.vy = 0;
        if (this.renderer && this.renderer.initialized) {
            this.renderer.render(this.physics.getState());
        }

        this.countdown = 3;
        this.running = false;
        this.renderer.showMessage('3', 800);
        this.sound.playCountdown(3);

        let count = 3;
        this.countdownTimer = setInterval(() => {
            if (this.isPracticeHeld()) return;
            count--;
            if (count > 0) {
                this.renderer.showMessage(String(count), 800);
                this.sound.playCountdown(count);
            } else if (count === 0) {
                this.renderer.showMessage('GO!', 600);
                this.sound.playCountdown(0);
            } else {
                clearInterval(this.countdownTimer);
                this.countdownTimer = null;
                this.startGameLoop();
            }
        }, 1000);
    }

    // === 멀티플레이 롤백 ===
    _resetVisuals() {
        this._offsets = { ball: { x: 0, y: 0 }, slimes: [] };
        this._shown = { ball: { x: 0, y: 0 }, slimes: [] };
        this._fxTicks = {};
        this._syncRequestedAt = -Infinity;
    }

    // 이 기기가 경기 진행을 책임지는지 여부
    _isAuthority() {
        return this.network.isHost || !!this._playingAlone;
    }

    _createRollback(startTick = 0) {
        this._resetVisuals();
        this.rollback = new RollbackSession({
            physics: this.physics,
            slot: this.mySlimeId,
            authority: this._isAuthority(),
            matchId: `${this._gameSeed}:${this._hostId}`,
            startTick,
            onFx: (result, tick, resimulating) => this._playRollbackFx(result, tick, resimulating),
            onConfirmed: result => this._handleConfirmedResult(result),
        });
    }

    // 재계산 때 같은 효과가 다시 나지 않도록 직전에 재생한 틱과 비교
    _playRollbackFx(result, tick, resimulating) {
        const fresh = (key) => {
            const last = this._fxTicks[key];
            if (last !== undefined && Math.abs(tick - last) < (resimulating ? 40 : 12)) return false;
            this._fxTicks[key] = tick;
            return true;
        };
        const hit = result.type === 'hit' && fresh('hit' + result.slime.id);
        this.handlePhysicsResult({
            type: hit ? 'hit' : 'bounce',
            slime: result.slime,
            jumped: (result.jumped || []).filter(id => fresh('jump' + id)),
            wallBounce: !!result.wallBounce && fresh('wall'),
            netBounce: !!result.netBounce && fresh('net'),
        });
    }

    _handleConfirmedResult(result) {
        if (result.type === 'gameOver') {
            // 손님은 방장의 종료 통보로 끝냄. 통보 전에 방장이 나가면 1.5초 뒤 직접 마무리
            if (!this._isAuthority()) {
                this._pendingGameOver = result;
                const session = this.rollback;
                setTimeout(() => {
                    if (!this.running || !this._pendingGameOver || this.mode !== 'multiplayer') return;
                    if (this.rollback !== session && !this.network.isHost) return;
                    this._pendingGameOver = null;
                    if (this.network.isHost) this._handleConfirmedResult(result);
                    else this.handlePhysicsResult({ ...result, jumped: null, wallBounce: false, netBounce: false });
                }, 1500);
                return;
            }
            if (this.network.isHost) {
                this.network.sendGameEvent({
                    event: 'gameOver',
                    winner: result.winner,
                    setsWon: result.setsWon,
                    setScores: result.setScores,
                    mvp: result.mvp,
                });
                this.network.endGame();
            }
        }
        this.handlePhysicsResult({ ...result, jumped: null, wallBounce: false, netBounce: false });
    }

    // 화면 좌표 = 직전 틱과 현재 틱 사이 + 보정 잔량
    _writeShown(withOffsets) {
        const { rollback, physics, _shown: out, _offsets: offsets } = this;
        const alpha = rollback.accumulator;
        const prev = rollback.tick > rollback.oldestState
            ? physics._statePool[(rollback.tick - 1) % RollbackSession.STATE_RING] : null;
        const write = (target, from, to, offset) => {
            target.x = from.x + (to.x - from.x) * alpha + (withOffsets ? offset.x : 0);
            target.y = from.y + (to.y - from.y) * alpha + (withOffsets ? offset.y : 0);
        };
        // 서브로 공이 옮겨진 틱은 두 위치 사이를 그리지 않음
        const served = prev && prev.phase !== 'playing' && physics.phase === 'playing';
        write(out.ball, prev && !served ? prev.ball : physics.ball, physics.ball, offsets.ball);
        physics.slimes.forEach((slime, i) => {
            if (!out.slimes[i]) out.slimes[i] = { x: 0, y: 0 };
            if (!offsets.slimes[i]) offsets.slimes[i] = { x: 0, y: 0 };
            write(out.slimes[i], prev ? prev.slimes[i] : slime, slime, offsets.slimes[i]);
        });
    }

    // 상태를 고치는 작업 전후의 화면 좌표 차이를 보정 잔량으로 남겨 순간이동 방지
    _keepVisuals(change) {
        this._writeShown(true);
        const ball = { ...this._shown.ball };
        const slimes = this._shown.slimes.map(s => ({ ...s }));
        change();
        this._writeShown(false);
        this._offsets.ball.x = ball.x - this._shown.ball.x;
        this._offsets.ball.y = ball.y - this._shown.ball.y;
        this.physics.slimes.forEach((_slime, i) => {
            this._offsets.slimes[i].x = slimes[i].x - this._shown.slimes[i].x;
            this._offsets.slimes[i].y = slimes[i].y - this._shown.slimes[i].y;
        });
    }

    _decayOffsets(deltaMS) {
        const frames = Math.min(2.5, deltaMS / 16.667);
        const shrink = (offset, maxStep) => {
            const size = Math.hypot(offset.x, offset.y);
            if (size < 0.2) {
                offset.x = 0;
                offset.y = 0;
                return;
            }
            const step = Math.min(size * (1 - Math.pow(0.8, frames)), maxStep * frames);
            offset.x *= 1 - step / size;
            offset.y *= 1 - step / size;
        };
        shrink(this._offsets.ball, 8);
        this._offsets.slimes.forEach(offset => shrink(offset, 8));
    }

    _requestSync(now) {
        if (now - this._syncRequestedAt < 500) return;
        this._syncRequestedAt = now;
        this.network.sendRollbackSync({ type: 'rbSyncRequest', m: this.rollback.matchId, s: this.mySlimeId });
    }

    // 늦은 입력 반영 -> 이번 프레임 틱 계산 -> 확정 득점 통보 -> 입력 전송 -> 화면 표시
    _runRollbackFrame(deltaMS) {
        const session = this.rollback;
        const now = performance.now();
        const isHost = this._isAuthority();
        const bots = isHost ? this.physics.slimes.filter(s => s.isBot && s.id !== this.mySlimeId) : [];
        if (isHost) {
            const humans = this.physics.slimes.filter(s => !s.isBot && s.id !== this.mySlimeId).map(s => s.id);
            // 사람이 모두 나가 봇만 남으면 입력 지연 해제
            session.delay = humans.length > 0 ? RollbackSession.INPUT_DELAY : 0;
            session.enforceDeadline(humans, now);
        }
        this._decayOffsets(deltaMS);
        if (session.dirty < session.tick) this._keepVisuals(() => session.resolve());

        const ticks = session.planTicks(deltaMS, now);
        const advance = () => {
            const bits = RollbackSession.encode(this.getMyInput());
            for (let i = 0; i < ticks; i++) {
                session.addLocalInput(bits);
                for (const slime of bots) {
                    const bot = this.botMap.get(slime.id);
                    if (!bot) continue;
                    session.addBotInput(slime.id, RollbackSession.encode(
                        bot.getInput(slime, this.physics.ball, this.physics.slimes, this.physics)
                    ));
                }
                session.step();
            }
            session.resolve();
        };
        // 탭 복귀 등으로 한꺼번에 따라잡을 때는 이동을 나눠서 표시
        if (ticks > 14) this._keepVisuals(advance);
        else advance();

        session.dispatchConfirmed();
        // 종료 처리에서 세션이 정리된 경우
        if (this.rollback !== session) return;
        session.verify();
        if (isHost) {
            this.network.sendRollback(session.buildFramePacket(now));
        } else {
            this.network.sendRollback(session.buildInputPacket());
            if (session.needsSync) this._requestSync(now);
        }
        this._renderRollback();
    }

    _renderRollback(score = this.rollback.getConfirmedScore()) {
        const state = this.physics.getState();
        this._writeShown(true);
        state.ball.x = this._shown.ball.x;
        state.ball.y = Math.min(CONFIG.GROUND_Y - CONFIG.BALL_RADIUS, this._shown.ball.y);
        state.slimes.forEach((slime, i) => {
            slime.x = this._shown.slimes[i].x;
            slime.y = Math.min(CONFIG.GROUND_Y, this._shown.slimes[i].y);
        });
        Object.assign(state, score);
        this.renderer.render(state);
    }

    startGameLoop() {
        this.running = true;
        this._migrating = false;
        this.physics.phase = 'serving';
        this.physics.freezeTimer = 60;
        this.physicsAccumulator = 0;
        this._interpPrev = null;

        if (this.gameLoop) {
            this.renderer.app.ticker.remove(this.gameLoop);
        }

        const FIXED_DT = 1000 / 120; // 120fps 고정 물리 스텝
        this.gameLoop = (ticker) => {
            if (!this.running) return;
            if (this._migrating) {
                this.renderer.render(this.physics.getState());
                return;
            }

            if (this.mode === 'multiplayer') {
                if (this.rollback) this._runRollbackFrame(ticker.deltaMS || 16.667);
                return;
            }

            if (this.isPracticeHeld()) {
                this.physicsAccumulator = 0;
                this.renderer.render(this.physics.getState());
                return;
            }

            // 연습모드: 120Hz 물리 실행
            this.physicsAccumulator += ticker.deltaMS;
            if (this.physicsAccumulator > FIXED_DT * 4) {
                this.physicsAccumulator = FIXED_DT * 4;
            }

            while (this.physicsAccumulator >= FIXED_DT) {
                this._saveInterpState();
                this.update();
                this.physicsAccumulator -= FIXED_DT;
            }

            const state = this.physics.getState();
            const alpha = this.physicsAccumulator / FIXED_DT;
            if (this._interpPrev) {
                this._applyInterpolation(state, alpha);
            }
            this.renderer.render(state);
        };

        this.renderer.app.ticker.add(this.gameLoop);
    }

    _saveInterpState() {
        if (!this._interpPrev) {
            this._interpPrev = {
                ball: { x: 0, y: 0 },
                slimes: []
            };
        }
        this._interpPrev.ball.x = this.physics.ball.x;
        this._interpPrev.ball.y = this.physics.ball.y;
        for (let i = 0; i < this.physics.slimes.length; i++) {
            if (!this._interpPrev.slimes[i]) {
                this._interpPrev.slimes[i] = { x: 0, y: 0 };
            }
            this._interpPrev.slimes[i].x = this.physics.slimes[i].x;
            this._interpPrev.slimes[i].y = this.physics.slimes[i].y;
        }
    }

    _applyInterpolation(state, alpha) {
        const prev = this._interpPrev;
        if (!prev) return;
        state.ball.x = prev.ball.x + (state.ball.x - prev.ball.x) * alpha;
        state.ball.y = prev.ball.y + (state.ball.y - prev.ball.y) * alpha;
        for (let i = 0; i < state.slimes.length; i++) {
            if (!prev.slimes[i]) continue;
            state.slimes[i].x = prev.slimes[i].x + (state.slimes[i].x - prev.slimes[i].x) * alpha;
            state.slimes[i].y = prev.slimes[i].y + (state.slimes[i].y - prev.slimes[i].y) * alpha;
        }
    }

    update() {
        const mySlime = this.physics.slimes.find(s => s.id === this.mySlimeId);
        if (mySlime && !mySlime.isBot) {
            mySlime.input = this.getMyInput();
        }

        for (const slime of this.physics.slimes) {
            if (slime.isBot) {
                const bot = this.botMap.get(slime.id);
                if (bot) {
                    slime.input = bot.getInput(
                        slime, this.physics.ball, this.physics.slimes, this.physics
                    );
                }
            }
        }

        this.handlePhysicsResult(this.physics.update());
    }

    handlePhysicsResult(result) {
        if (!result) return;

        if (result.jumped && result.jumped.length > 0) {
            this.sound.playJump();
        }
        if (result.wallBounce) {
            this.sound.playWallBounce();
            this.renderer.spawnWallBounce(this.physics.ball.x, this.physics.ball.y);
        }
        if (result.netBounce) {
            this.sound.playNetBounce();
            this.renderer.triggerNetRipple(this.physics.ball.y);
        }
        if (result.floorBounce) {
            this.sound.playFloorBounce();
            this.renderer.spawnFloorBounce(this.physics.ball.x);
        }

        if (result.type === 'jump' || result.type === 'bounce') return;

        if (result.type === 'hit') {
            const intensity = Math.sqrt(
                this.physics.ball.vx ** 2 + this.physics.ball.vy ** 2
            ) / CONFIG.BALL_MAX_SPEED;
            this.sound.playHit(intensity);
            this.renderer.triggerSlimeBounce(result.slime.id, -0.18);
            this.renderer.spawnHitParticles(
                this.physics.ball.x, this.physics.ball.y,
                CONFIG.TEAM_COLORS[result.slime.team][0],
                intensity,
                this.physics.ball.vx,
                this.physics.ball.vy
            );
            if (intensity > 0.6) {
                this.renderer.shake(intensity * 6);
            }
        } else if (result.type === 'score') {
            this.sound.playScore(result.team);
            this.renderer.spawnScoreParticles(result.team, this.physics.ball.x);
            this.renderer.shake(8);
            this.renderer.showMessage(
                `${result.scores[0]} - ${result.scores[1]}`,
                CONFIG.POINT_FREEZE
            );
        } else if (result.type === 'setWon') {
            this.sound.playScore(result.setWinner);
            this.renderer.spawnCelebrationBurst(result.setWinner);
            this.renderer.shake(10);
            this.renderer.showMessage(
                svtf('game.setScoreBanner', `Set ${result.setNumber}! (${result.setsWon[0]}-${result.setsWon[1]})`, {
                    n: result.setNumber,
                    a: result.setsWon[0],
                    b: result.setsWon[1],
                }),
                1800
            );
        } else if (result.type === 'gameOver') {
            this.running = false;
            const won = result.winner === this.myTeam;
            this.sound.playGameOver(won);
            this.renderer.spawnCelebrationBurst(result.winner);
            this.renderer.shake(12);

            if (this.gameOverTimer) clearTimeout(this.gameOverTimer);
            this.gameOverTimer = setTimeout(() => {
                this.gameOverTimer = null;
                this.lobby.showGameOver(
                    result.winner, result.setsWon, this.myTeam, result.setScores, result.mvp
                );
            }, 1500);
        }
    }

    restartGame() {
        if (this.mode === 'practice') {
            const myTeamSize = parseInt(document.getElementById('practice-my-team').value);
            const botTeamSize = parseInt(document.getElementById('practice-bot-team').value);
            const difficulty = document.getElementById('practice-difficulty').value;
            this.startPractice(myTeamSize, botTeamSize, difficulty);
        } else if (this.mode === 'multiplayer') {
            this.backToLobby({ keepConnection: true });
            if (this.network.connected) {
                this.lobby.setHost(this.network.isHost);
                this.lobby.showScreen('room-screen');
            } else {
                this.lobby.showMultiplayerLobby();
            }
        }
    }

    backToLobby(opts) {
        this.resetInput();
        this.running = false;
        this.rollback = null;
        this._migrating = false;
        this._playingAlone = false;
        this._hideMigrationOverlay();
        if (this.gameLoop && this.renderer && this.renderer.app) {
            this.renderer.app.ticker.remove(this.gameLoop);
            this.gameLoop = null;
        }
        if (this.countdownTimer) {
            clearInterval(this.countdownTimer);
            this.countdownTimer = null;
        }
        if (this.gameOverTimer) {
            clearTimeout(this.gameOverTimer);
            this.gameOverTimer = null;
        }
        this.sound.stopAll();
        if (this.renderer && this.renderer.initialized) {
            this.renderer.setNetworkPing(0);
            this.renderer.clearMessages();
            this.renderer.clearSlimes();
            this.renderer.clearBall();
        }
        if (!(opts && opts.keepConnection)) {
            if (this.network.connected || this.network.roomId) {
                this.network.leaveRoom();
                this.network.disconnect();
            }
        }
    }

    destroy() {
        this.backToLobby({ keepConnection: true });
        if (this._onKeyDown) {
            window.removeEventListener('keydown', this._onKeyDown);
        }
        if (this._onKeyUp) {
            window.removeEventListener('keyup', this._onKeyUp);
        }
        window.removeEventListener('blur', this._onInputBlur);
        document.removeEventListener('visibilitychange', this._onInputVisibility);
        const moveZone = document.getElementById('touch-move-zone');
        const jumpZone = document.getElementById('touch-jump-zone');
        if (moveZone) {
            if (this._onMoveStart) moveZone.removeEventListener('touchstart', this._onMoveStart);
            if (this._onMoveMove) moveZone.removeEventListener('touchmove', this._onMoveMove);
            if (this._onMoveEnd) {
                moveZone.removeEventListener('touchend', this._onMoveEnd);
                moveZone.removeEventListener('touchcancel', this._onMoveEnd);
            }
        }
        if (jumpZone) {
            if (this._onJumpStart) jumpZone.removeEventListener('touchstart', this._onJumpStart);
            if (this._onJumpEnd) {
                jumpZone.removeEventListener('touchend', this._onJumpEnd);
                jumpZone.removeEventListener('touchcancel', this._onJumpEnd);
            }
        }
        this.network.disconnect();
        this.network.clearAllHandlers();
        if (this.renderer) this.renderer.destroy();
        this.sound.destroy();
    }

    // === Host Migration UI ===
    _showMigrationOverlay(title, subtitle) {
        const el = document.getElementById('migration-overlay');
        if (!el) return;
        const t = document.getElementById('mig-title');
        const s = document.getElementById('mig-subtitle');
        if (t && title) t.textContent = title;
        if (s && subtitle) s.textContent = subtitle;
        el.classList.add('active');
    }
    _hideMigrationOverlay() {
        const el = document.getElementById('migration-overlay');
        if (!el) return;
        el.classList.remove('active');
    }

    // === Multiplayer ===
    // 새 방장과 연결 실패: 남은 자리를 봇으로 채우고 확정된 마지막 상태부터 혼자 이어서 진행
    _continueWithBots() {
        if (!this.rollback || this.lobby.currentScreen !== 'game-screen') return;
        for (const slime of this.physics.slimes) {
            if (slime.id === this.mySlimeId || slime.isBot && this.botMap.has(slime.id)) continue;
            slime.isBot = true;
            this.botMap.set(slime.id, new BotAI('normal', (this._gameSeed || 12345) + slime.id));
        }
        this._playingAlone = true;
        const session = this.rollback;
        session.resolve();
        const { t, state } = session.exportSync(true);
        this.physics.loadFullState(state);
        this._createRollback(t);
    }

    async becomeHost() {
        this.network.isHost = true;
        this._playingAlone = false;
        this._migrating = true;

        for (const slime of this.physics.slimes) {
            if (slime.isBot && !this.botMap.has(slime.id)) {
                this.botMap.set(slime.id, new BotAI('normal', (this._gameSeed || 12345) + slime.id));
            }
        }

        // 확정된 마지막 상태에서 새 세션 시작. 다른 손님은 연결 후 이 상태를 받아 이어감
        if (this.rollback) {
            const session = this.rollback;
            session.resolve();
            const { t, state } = session.exportSync(true);
            this.physics.loadFullState(state);
            this._createRollback(t);
        }

        this._showMigrationOverlay(svt('migration.switching', '새 호스트로 전환 중...'), svt('migration.switchingBody', '게임이 곧 재개됩니다'));

        try {
            await this.network.migrateP2P(this.network.playerId);
            this._migrating = false;
            this._hideMigrationOverlay();
            if (this.renderer) {
                this.renderer.showNotice(svt('migration.youAreHost', '이제 새 호스트입니다'), 2500);
            }
        } catch (e) {
            console.error('[Migration] Failed to become P2P host:', e);
            this._migrating = false;
            this._hideMigrationOverlay();
            if (this.renderer) {
                this.renderer.showNotice(svt('migration.switchFailed', '호스트 전환 실패'), 2500);
            }
        }
    }

    setupNetworkHandlers() {
        this.network.on('roomCreated', async (msg) => {
            this.lobby.showRoomScreen(msg.roomId, msg.players, true, msg.metadata);
            try {
                await this.network.initP2P(this.network.playerId);
            } catch (e) {
                console.warn('[P2P] Host peer creation failed:', e);
            }
        });

        this.network.on('joined', async (msg) => {
            const hostPlayer = (msg.players || []).find(p => p.isHost);
            const hostPlayerId = hostPlayer ? hostPlayer.id : null;
            // 방장 없는 빈 방은 lobby.doJoinRoom에서 퇴장 처리
            if (!hostPlayerId) return;
            this.lobby.showRoomScreen(msg.roomId, msg.players, false, msg.metadata);
            try {
                await this.network.initP2P(hostPlayerId);
            } catch (e) {
                console.warn('[P2P] Connect to host failed:', e);
            }
        });

        this.network.on('roomState', (msg) => {
            this.lobby.updatePlayerList(msg.players);
            this.lobby.updateRoomMeta(msg.metadata);
        });

        this.network.on('playerJoined', (msg) => {
            this.lobby.updatePlayerList(msg.players);
        });

        this.network.on('playerLeft', async (msg) => {
            this.lobby.updatePlayerList(msg.players);

            // 카운트다운과 P2P 연결 대기 중(running=false)의 퇴장도 경기 중으로 처리
            if (this.mode === 'multiplayer' && (this.running || this.lobby.currentScreen === 'game-screen')) {
                let leftName = null;
                if (msg.slotIndex !== undefined) {
                    const slime = this.physics.slimes.find(s => s.id === msg.slotIndex);
                    if (slime) {
                        leftName = slime.nickname;
                        if (!slime.isBot) {
                            slime.isBot = true;
                            slime.nickname = (slime.nickname || 'Player') + ' (Bot)';
                            const seed = (this._gameSeed || 12345) + slime.id;
                            this.botMap.set(slime.id, new BotAI('normal', seed));
                        }
                    }
                }

                if (msg.newHostId) this._hostId = msg.newHostId;
                if (msg.newHostId === this.network.playerId && !this.network.isHost) {
                    await this.becomeHost();
                } else if (msg.newHostId && !this.network.isHost && msg.newHostId !== this.network.playerId) {
                    const hostStillSame = this.network.peerjs && this.network.peerjs.isPeerConnected(
                        PeerJSManager.makeHostPeerId(this.network.roomId, msg.newHostId)
                    );
                    if (!hostStillSame) {
                        this._migrating = true;
                        this._playingAlone = false;
                        this._showMigrationOverlay(svt('migration.title', '호스트 이전 중...'), svt('migration.reconnecting', '새 호스트에 연결하고 있습니다'));
                        try {
                            await this.network.migrateP2P(msg.newHostId);
                            if (this.rollback) {
                                this._createRollback(this.rollback.tick);
                                this.rollback.needsSync = true;
                            }
                            this._migrating = false;
                            this._hideMigrationOverlay();
                            if (this.renderer) {
                                this.renderer.showNotice(svt('migration.connected', '새 호스트에 연결됨'), 1500);
                            }
                        } catch (e) {
                            console.error('[Migration] Failed to migrate to new host:', e);
                            this._continueWithBots();
                            this._migrating = false;
                            this._hideMigrationOverlay();
                            if (this.renderer) {
                                this.renderer.showNotice(svt('migration.connectFailed', '호스트 연결 실패 — 봇 모드로 진행'), 3000);
                            }
                        }
                    }
                }

                if (leftName && this.renderer) {
                    this.renderer.showNotice(
                        svtf('game.playerLeftBot', `${leftName} left → Bot`, { name: leftName }),
                        2500
                    );
                }
            } else if (this.lobby.currentScreen === 'room-screen'
                || (this.mode === 'multiplayer' && this.lobby.currentScreen === 'game-over')) {
                // 대기실과 결과 화면의 호스트 승계 처리
                if (msg.newHostId === this.network.playerId && !this.network.isHost) {
                    this.network.isHost = true;
                    this.lobby.setHost(true);
                    try {
                        await this.network.migrateP2P(this.network.playerId);
                    } catch (e) {
                        console.warn('[P2P] Lobby host migration failed:', e);
                    }
                } else if (msg.newHostId && !this.network.isHost) {
                    const targetPeer = PeerJSManager.makeHostPeerId(this.network.roomId, msg.newHostId);
                    if (!this.network.peerjs.isPeerConnected(targetPeer)) {
                        try {
                            await this.network.migrateP2P(msg.newHostId);
                        } catch (e) {
                            console.warn('[P2P] Lobby reconnect failed:', e);
                        }
                    }
                }
            }
        });

        this.network.on('playerReady', (msg) => {
            this.lobby.updatePlayerList(msg.players);
        });

        this.network.on('chat', (msg) => {
            this.lobby.addChatMessage(msg.name, msg.message);
        });

        this.network.on('p2pReady', () => {
            if (this.renderer && this.renderer.initialized && this.running) {
                this.renderer.showNotice(svt('game.p2pConnected', 'P2P 연결됨'), 1800);
            }
        });

        this.network.on('localPing', (ping) => {
            if (this.renderer && this.renderer.initialized && this.mode === 'multiplayer') {
                this.renderer.setNetworkPing(ping);
            }
        });

        this.network.on('pingUpdate', (pings) => {
            this.lobby.updatePingDisplay(pings);
        });

        this.network.on('kicked', () => {
            this.backToLobby({ keepConnection: true });
            this.network.disconnect();
            this.lobby.showError(svt('game.kicked', '방장이 내보냈습니다'));
            this.lobby.showScreen('main-menu');
        });

        this.network.on('gameStart', async (msg) => {
            this.mode = 'multiplayer';
            this.myTeam = msg.myTeam;
            this.mySlimeId = msg.mySlotIndex;
            this.botMap = new Map();

            this.physics.reset();
            const meta = msg.metadata || {};
            this.physics.configure({
                sets: meta.sets || 1,
                scorePerSet: meta.scorePerSet || 25,
                deuce: meta.deuce !== false,
            });
            this.physics.initSlimes(msg.teamSizes);

            const gameSeed = (msg.config && msg.config.gameSeed) || 12345;
            if (msg.players) {
                for (const p of msg.players) {
                    if (p.slotIndex !== undefined) {
                        const slime = this.physics.slimes.find(s => s.id === p.slotIndex);
                        if (slime) {
                            slime.nickname = p.name || '???';
                            if (p.isBot) {
                                slime.isBot = true;
                                this.botMap.set(slime.id, new BotAI('normal', gameSeed + slime.id));
                            }
                        }
                    }
                }
            }
            this._gameSeed = gameSeed;
            this._pendingGameOver = null;
            this._playingAlone = false;
            const currentHost = (msg.players || []).find(p => p.isHost);
            this._hostId = currentHost ? currentHost.id : null;
            // 방장이 먼저 시작해도 입력을 놓치지 않도록 화면 준비 전에 세션 생성
            this._createRollback();

            if (!this.renderer.initialized) {
                await this.renderer.init();
            } else {
                this.renderer.clearSlimes();
                this.renderer.clearBall();
            }
            this.renderer.setNetworkPing(this.network.myPing || 0);

            this.lobby.showScreen('game-screen');

            this.network.mySlotIndex = msg.mySlotIndex;

            const humanPeers = msg.players.filter(p => p.id !== this.network.playerId && !p.isBot);
            if (humanPeers.length === 0) {
                this.startCountdown();
                return;
            }

            if (this.network.p2pReady) {
                this.startCountdown();
            } else {
                this.renderer.showMessage(svt('game.p2pConnecting', 'P2P 연결 중...'), 8000);
                // 대기 중 다른 사람이 모두 나가면 연결을 기다리지 않고 봇과 시작
                let othersLeft = false;
                let stopWaiting = null;
                const onPlayerLeft = (left) => {
                    if ((left.players || []).some(p => p.id !== this.network.playerId && !p.isBot)) return;
                    othersLeft = true;
                    if (stopWaiting) stopWaiting();
                };
                this.network.on('playerLeft', onPlayerLeft);
                try {
                    if (!this.network.peerjs.peer) {
                        const hostPlayer = (msg.players || []).find(p => p.isHost);
                        const hostId = this.network.isHost ? this.network.playerId : (hostPlayer ? hostPlayer.id : null);
                        try {
                            await this.network.initP2P(hostId);
                        } catch (e) {
                            if (!othersLeft) throw e;
                        }
                    }
                    await new Promise((resolve, reject) => {
                        if (this.network.p2pReady || othersLeft) { resolve(); return; }
                        const finish = (error) => {
                            clearTimeout(timeout);
                            this.network.off('p2pReady', onReady);
                            if (error) reject(error);
                            else resolve();
                        };
                        const onReady = () => finish();
                        const timeout = setTimeout(() => finish(new Error('P2P timeout')), 8000);
                        this.network.on('p2pReady', onReady);
                        stopWaiting = onReady;
                    });
                    // 기다리는 동안 메뉴로 나간 경우 시작하지 않음
                    if (this.lobby.currentScreen !== 'game-screen') return;
                    this.startCountdown();
                } catch (e) {
                    if (this.lobby.currentScreen !== 'game-screen') return;
                    console.error('[P2P] Failed:', e);
                    // 릴레이의 경기 중 표시를 풀어 새 참가자 입장 허용
                    if (this.network.isHost) this.network.endGame();
                    this.lobby.showError(svt('game.p2pFailed', 'P2P 연결 실패. 다시 시도해 주세요.'));
                    this.lobby.showScreen('room-screen');
                } finally {
                    this.network.off('playerLeft', onPlayerLeft);
                }
            }
        });

        const sessionFor = msg => (this.rollback && msg.m === this.rollback.matchId ? this.rollback : null);

        // 손님 -> 방장: 내 입력과 수신 확인
        this.network.on('rbInput', (msg) => {
            const session = sessionFor(msg);
            if (session && this.network.isHost) session.receiveInputPacket(msg, performance.now());
        });

        // 방장 -> 손님: 전원의 확정 입력과 방장 시각
        this.network.on('rbFrame', (msg) => {
            const session = sessionFor(msg);
            if (session && !this.network.isHost) {
                session.receiveFramePacket(msg, this.network.smoothedRtt || 0, performance.now());
            }
        });

        this.network.on('rbSyncRequest', (msg) => {
            const session = sessionFor(msg);
            if (!session || !this.network.isHost || !this.running) return;
            session.resolve();
            this.network.sendRollbackSync({ type: 'rbSync', m: msg.m, to: msg.s, ...session.exportSync() });
        });

        this.network.on('rbSync', (msg) => {
            const session = sessionFor(msg);
            if (!session || this.network.isHost || !this.running || msg.to !== this.mySlimeId || !session.needsSync) return;
            this._keepVisuals(() => session.importSync(msg));
        });

        // 득점과 효과는 각자 계산. 경기 종료만 방장이 통보
        this.network.on('gameEvent', (msg) => {
            if (this.network.isHost || msg.event !== 'gameOver' || !this.running) return;
            this._pendingGameOver = null;
            // 통보가 마지막 득점 표시보다 먼저 오므로 점수판을 최종 점수로 맞춤
            if (this.rollback && Array.isArray(msg.setScores) && msg.setScores.length > 0) {
                this._renderRollback({
                    scores: [...msg.setScores[msg.setScores.length - 1]],
                    setsWon: [...msg.setsWon],
                    currentSet: msg.setScores.length,
                });
            }
            this.handlePhysicsResult({
                type: 'gameOver',
                winner: msg.winner,
                setsWon: msg.setsWon,
                setScores: msg.setScores,
                mvp: msg.mvp,
                floorBounce: true,
            });
        });

        this.network.on('error', () => {
            this.lobby.showError(svt('game.serverError', '서버 연결 오류'));
        });

        this.network.on('disconnected', () => {
            if (this.running) {
                this.lobby.showError(svt('game.connectionLost', '연결이 끊겼습니다'));
            }
        });
    }

    startMultiplayerGame() {
        this.enterFullscreen();
        this.network.startGame({ gameSeed: Date.now() });
    }

    enterFullscreen() { var __oc0;
        (((__oc0 = window.ArcherImmersive) === null || __oc0 === void 0 ? void 0 : __oc0.autoEnter()));
    }

    toggleSound() {
        this.sound.setMuted(!this.sound.muted);
        this.updateSoundButton();
    }

    updateSoundButton() {
        const btn = document.getElementById('btn-sound');
        if (btn) {
            const i18n = window.SlimeVolleyI18n;
            const key = this.sound.muted ? 'common.soundOff' : 'common.soundOn';
            btn.textContent = i18n ? i18n.t(key) : (this.sound.muted ? 'Sound OFF' : 'Sound ON');
            btn.classList.toggle('muted', this.sound.muted);
        }
    }
}

// Initialize on load
window.addEventListener('DOMContentLoaded', async () => {
    const game = new SlimeVolleyGame();
    await game.init();
    window.game = game;
});

// 【글로벌 에러 핸들러】
(function() {
    var ERROR_ENDPOINT = 'https://chatbot-api.yama5993.workers.dev/error-logs';
    var APP_ID = 'slimevolley';
    var _lastError = '';
    var _errorCount = 0;
    var _session = Math.random().toString(36).substring(2, 8);

    function _classifyError(msg, stack, src) {
        if (!msg) return 'noise';
        if (msg === 'Script error.' && !stack) return 'noise';
        if (/Can't find variable: (gmo|__gCrWeb|ytcfg|__)/.test(msg)) return 'noise';
        if (/ResizeObserver loop/.test(msg)) return 'noise';
        if (src && /googletagmanager|google-analytics|gtag\/js|cloudflare|chrome-extension|moz-extension|safari-extension/.test(src)) return 'external';
        if (src && /^undefined:/.test(src) && !(stack || '').match(/\/(assets|js|modules)\//)) return 'external';
        if (/Loading chunk|dynamically imported module/.test(msg)) return 'network';
        return 'app';
    }

    function _sendError(type, msg, stack, src) {
        var errClass = _classifyError(msg, stack, src);
        if (!msg) return;
        if (errClass === 'noise') return;
        var key = msg + '|' + src;
        if (key === _lastError) { _errorCount++; if (_errorCount > 5) return; }
        else { _lastError = key; _errorCount = 1; }

        var ctx = 'sess:' + _session + ' | path:' + location.pathname + ' | online:' + navigator.onLine + ' | vw:' + innerWidth + 'x' + innerHeight;
        var payload = {
            appId: APP_ID, userId: '',
            message: ('[' + errClass + ':' + type + '] ' + (msg || '')).substring(0, 500),
            stack: (
                '[ctx] ' + ctx +
                '\n[src] ' + (src || 'N/A') +
                '\n[ua] ' + navigator.userAgent.substring(0, 150) +
                '\n[ref] ' + (document.referrer || 'direct') +
                '\n[time] ' + new Date().toISOString() +
                '\n[trace]\n' + (stack || 'no stack')
            ).substring(0, 2000),
            url: (src || location.href).substring(0, 500)
        };

        try { navigator.sendBeacon(ERROR_ENDPOINT, JSON.stringify(payload)); } catch (_) {}
    }

    if (!window.ArcherLabClientErrorReporter) {
    window.addEventListener('error', function(e) { var __oc1, __oc2;
        var src = (e.filename || '') + ':' + e.lineno + ':' + e.colno;
        if (window.__slimeVolleyIgnoreError && window.__slimeVolleyIgnoreError(e.message, e.filename, e.lineno, e.colno, e.error)) return;
        _sendError((((__oc1 = e.error) === null || __oc1 === void 0 ? void 0 : __oc1.name)) || 'Error', e.message, (((__oc2 = e.error) === null || __oc2 === void 0 ? void 0 : __oc2.stack)) || '', src);
    });

    window.addEventListener('unhandledrejection', function(e) {
        var reason = e.reason;
        var msg = ((reason === null || reason === void 0 ? void 0 : reason.message)) || String(reason || 'Unhandled rejection');
        _sendError('UnhandledRejection', msg, ((reason === null || reason === void 0 ? void 0 : reason.stack)) || '', location.href);
    });
    }
})();
