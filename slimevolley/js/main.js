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

        // Client-side prediction & reconciliation state
        this._pendingInputs = [];
        this._pendingInputPool = [];
        this._latestSentInputSeq = 0;
        this._predAccumulator = 0;
        this._visualOffsets = this._createPositions();
        this._visualScratch = this._createPositions();
        this._track = [];
        this._trackLength = 0;
        this._history = [];
        this._localFxAt = {};
        this._flushStateSoon = false;
        this._ackScratch = {};
        this._heldScratch = {};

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
            this._sendInputNow();
        };
        this._onKeyUp = (e) => {
            this.keys[e.code] = false;
            this._sendInputNow();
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
        this._sendInputNow();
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
            this._sendInputNow();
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
            this._sendInputNow();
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
            this._sendInputNow();
            jumpZone.classList.add('active');
        };
        this._onJumpEnd = (e) => {
            e.preventDefault();
            const touch = pickTouch(e, jumpTouchId);
            if (!touch && jumpTouchId !== null) return;
            jumpTouchId = null;
            this.keys['ArrowUp'] = false;
            this._sendInputNow();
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

    _sendInputNow() {
        if (this.running && this.mode === 'multiplayer' && !this.network.isHost) {
            const seq = this.network.sendInput(this.getMyInput());
            if (seq) this._latestSentInputSeq = seq;
        }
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

    // === 비호스트 예측 ===
    // 호스트 상태에 미처리 입력을 재생하고 틱별 좌표를 _track에 기록
    // 내 슬라임: 예측(입력이 반영되는 시점)
    // 상대: 엔티티 보간(이미 받은 스냅샷 사이를 재생, 추측 없음)
    // 공: 내 쪽으로 올수록 예측, 상대 쪽에서는 상대와 같은 시점
    _createPositions() {
        return { ball: { x: 0, y: 0 }, slimes: [] };
    }

    _resetPrediction() {
        this._clearPendingInputs();
        this._latestSentInputSeq = 0;
        this._predAccumulator = 0;
        this._visualOffsets = this._createPositions();
        this._localFxAt = {};
        this._interpPrev = null;
        this._trackLength = 0;
        this._history = [];
        this._leadTicks = 0;
        this._leadJitter = 0;
        this._ballLead = 0;
        this._lastPredictedFrameAt = 0;
    }

    _recordTrack(restart = false) {
        if (restart) this._trackLength = 0;
        let entry = this._track[this._trackLength];
        if (!entry) entry = this._track[this._trackLength] = this._createPositions();
        this._trackLength++;
        entry.ball.x = this.physics.ball.x;
        entry.ball.y = this.physics.ball.y;
        this.physics.slimes.forEach((slime, i) => {
            if (!entry.slimes[i]) entry.slimes[i] = { x: 0, y: 0 };
            entry.slimes[i].x = slime.x;
            entry.slimes[i].y = slime.y;
        });
    }

    // 틱 사이 보간을 포함한 내 슬라임의 _track 위치
    _fullLead() {
        return Math.max(0, this._trackLength - 2 + this._predAccumulator / (1000 / 120));
    }

    // 상대 표시 시점(최신 스냅샷 기준 틱, 음수는 과거). 스냅샷 간격 2틱에 지터만큼 더 늦춤
    _remoteLead(full) {
        if (this.physics.phase !== 'playing') return 0;
        const delay = 2 + this._leadJitter * 1.5;
        return Math.max(-12, Math.min(full, full - this._leadTicks - delay));
    }

    _rememberSnapshot(tick) {
        const history = this._history;
        // 틱 번호가 없는 이전 버전 호스트는 최신 스냅샷만 사용
        if (!Number.isSafeInteger(tick)) {
            history.length = 0;
            return;
        }
        const entry = history.length >= 12 ? history.shift() : this._createPositions();
        const latest = this._track[0];
        entry.tick = tick;
        entry.ball.x = latest.ball.x;
        entry.ball.y = latest.ball.y;
        latest.slimes.forEach((slime, i) => {
            entry.slimes[i] = Object.assign(entry.slimes[i] || {}, slime);
        });
        history.push(entry);
    }

    // lead 시점의 앞뒤 기록과 비율. 0 이상은 예측 틱, 음수는 지난 스냅샷
    _findTrackSpan(lead) {
        const span = { a: this._track[0], b: this._track[0], t: 0 };
        if (lead >= 0) {
            const i = Math.min(this._trackLength - 1, Math.floor(lead));
            span.a = this._track[i];
            span.b = this._track[Math.min(this._trackLength - 1, i + 1)];
            span.t = lead - i;
            return span;
        }
        const history = this._history;
        if (history.length === 0) return span;
        const tick = history[history.length - 1].tick + lead;
        let i = history.length - 1;
        while (i > 0 && history[i].tick > tick) i--;
        span.a = history[i];
        span.b = history[Math.min(history.length - 1, i + 1)];
        const gap = span.b.tick - span.a.tick;
        span.t = gap > 0 ? Math.max(0, Math.min(1, (tick - span.a.tick) / gap)) : 0;
        return span;
    }

    // 공이 내 쪽에 있거나 곧 넘어오면 1, 상대 쪽이면 0
    _updateBallLead(deltaMS) {
        const { ball } = this.physics;
        const toward = this.myTeam === 0 ? -1 : 1;
        const depth = (ball.x + ball.vx * 25 - CONFIG.NET_X) * toward;
        const target = Math.max(0, Math.min(1, (depth + 200) / 180));
        const maxStep = 0.06 * Math.min(2.5, deltaMS / 16.667);
        this._ballLead += Math.max(-maxStep, Math.min(maxStep, target - this._ballLead));
    }

    _pushPendingInput(seq, input) {
        const last = this._pendingInputs[this._pendingInputs.length - 1];
        const nth = last && last.seq === seq ? last.nth + 1
            : (this._lastPendingSeq === seq ? this._lastPendingNth + 1 : 0);
        const entry = this._pendingInputPool.pop()
            || { seq: 0, nth: 0, time: 0, left: false, right: false, jump: false };
        entry.seq = seq;
        entry.nth = nth; // 같은 seq로 계산한 몇 번째 틱인지
        entry.time = performance.now();
        entry.left = !!input.left;
        entry.right = !!input.right;
        entry.jump = !!input.jump;
        this._lastPendingSeq = seq;
        this._lastPendingNth = nth;
        this._pendingInputs.push(entry);
    }

    _clearPendingInputs() {
        while (this._pendingInputs.length > 0) {
            this._pendingInputPool.push(this._pendingInputs.pop());
        }
        this._lastPendingSeq = -1;
        this._lastPendingNth = 0;
    }

    // 호스트가 이미 계산에 넣은 입력 제거. held가 없는 이전 버전 호스트는 RTT로 추정
    _dropConsumedInputs(msg) {
        const ack = msg.ack ? msg.ack[this.mySlimeId] : undefined;
        const held = msg.held ? msg.held[this.mySlimeId] : undefined;
        const hasAck = Number.isSafeInteger(ack);
        const hasHeld = hasAck && Number.isSafeInteger(held);
        const rtt = this.network.smoothedRtt || this.network.myPing || 0;
        const cutoff = rtt > 0 ? performance.now() - rtt : Infinity;
        while (this._pendingInputs.length > 0) {
            const head = this._pendingInputs[0];
            let consumed;
            if (!hasAck) consumed = head.time <= cutoff;
            else if (head.seq !== ack) consumed = head.seq < ack;
            else consumed = hasHeld ? head.nth < held : head.time <= cutoff;
            if (!consumed) break;
            this._pendingInputPool.push(this._pendingInputs.shift());
        }
    }

    // 현재 화면에 그려지는 좌표(_track 보간 + 보정 잔량)를 out에 기록
    _writeVisualPositions(out, withOffsets) {
        const offsets = this._visualOffsets;
        const full = this._fullLead();
        const remote = this._remoteLead(full);
        const write = (target, offset, lead, pick) => {
            const span = this._findTrackSpan(lead);
            const a = pick(span.a);
            const b = pick(span.b);
            target.x = a.x + (b.x - a.x) * span.t + (withOffsets ? offset.x : 0);
            target.y = a.y + (b.y - a.y) * span.t + (withOffsets ? offset.y : 0);
        };
        write(out.ball, offsets.ball, remote + (full - remote) * this._ballLead, entry => entry.ball);
        this.physics.slimes.forEach((slime, i) => {
            if (!out.slimes[i]) out.slimes[i] = { x: 0, y: 0 };
            if (!offsets.slimes[i]) offsets.slimes[i] = { x: 0, y: 0 };
            write(out.slimes[i], offsets.slimes[i], slime.id === this.mySlimeId ? full : remote, entry => entry.slimes[i]);
        });
    }

    // 스냅샷 수신: 화면 좌표 기억 -> 호스트 상태로 교체 -> 미처리 입력 재생 -> 차이를 보정 잔량으로 저장
    _applyHostState(msg) {
        const seen = this._visualScratch;
        // 탭 전환 등으로 화면이 멈춰 있었다면 이어 붙일 좌표가 없으므로 바로 교체
        const hadVisual = this._trackLength > 0 && performance.now() - this._lastPredictedFrameAt < 300;
        if (hadVisual) this._writeVisualPositions(seen, true);

        const wasPlaying = this.physics.phase === 'playing';
        this.physics.setState(msg.state);
        this._recordTrack(true);
        // 서브로 공이 새 위치에 놓일 때만 즉시 이동
        const served = !wasPlaying && this.physics.phase === 'playing';
        if (served) this._history.length = 0;
        this._rememberSnapshot(msg.tick);
        if (this.physics.phase === 'playing') {
            this._dropConsumedInputs(msg);
            for (const input of this._pendingInputs) {
                this.physics.predictStep(this.mySlimeId, input);
                this._recordTrack();
            }
            const full = this._fullLead();
            const deviation = Math.abs(full - this._leadTicks);
            // 서브 직후에는 선행 틱이 0에서 차오르므로 큰 쪽을 빠르게 반영
            this._leadTicks += (full - this._leadTicks) * (full > this._leadTicks ? 0.1 : 0.03);
            this._leadJitter += (Math.min(4, deviation) - this._leadJitter) * 0.05;
        } else {
            this._clearPendingInputs();
            this._predAccumulator = 0;
        }

        const offsets = this._visualOffsets;
        if (!hadVisual) {
            this._visualOffsets = this._createPositions();
            return;
        }
        const before = { ball: { ...seen.ball }, slimes: seen.slimes.map(s => ({ ...s })) };
        this._writeVisualPositions(seen, false);
        offsets.ball.x = served ? 0 : before.ball.x - seen.ball.x;
        offsets.ball.y = served ? 0 : before.ball.y - seen.ball.y;
        this.physics.slimes.forEach((slime, i) => {
            offsets.slimes[i].x = before.slimes[i].x - seen.slimes[i].x;
            offsets.slimes[i].y = before.slimes[i].y - seen.slimes[i].y;
        });
    }

    // 보정 잔량을 프레임마다 일부씩 소진. 한 프레임 보정 거리를 제한해 순간이동 방지
    _decayVisualOffsets(deltaMS) {
        const frames = Math.min(2.5, deltaMS / 16.667);
        const shrink = (offset, rate, maxStep) => {
            const size = Math.hypot(offset.x, offset.y);
            if (size < 0.2) {
                offset.x = 0;
                offset.y = 0;
                return;
            }
            const step = Math.min(size * (1 - Math.pow(rate, frames)), maxStep * frames);
            offset.x *= 1 - step / size;
            offset.y *= 1 - step / size;
        };
        shrink(this._visualOffsets.ball, 0.85, 6);
        this.physics.slimes.forEach((slime, i) => {
            const offset = this._visualOffsets.slimes[i];
            if (offset) shrink(offset, slime.id === this.mySlimeId ? 0.72 : 0.8, 8);
        });
    }

    _getPredictedState() {
        const state = this.physics.getState();
        if (this._trackLength === 0) return state;
        const shown = this._visualScratch;
        this._writeVisualPositions(shown, true);
        state.ball.x = shown.ball.x;
        state.ball.y = Math.min(CONFIG.GROUND_Y - CONFIG.BALL_RADIUS, shown.ball.y);
        for (let i = 0; i < state.slimes.length; i++) {
            state.slimes[i].x = shown.slimes[i].x;
            state.slimes[i].y = Math.min(CONFIG.GROUND_Y, shown.slimes[i].y);
        }
        return state;
    }

    // 예측 효과음 기록. 잇따른 틱에서 같은 효과가 겹치면 false
    _markLocalFx(kind) {
        const now = performance.now();
        if (now - (this._localFxAt[kind] || -Infinity) < 200) return false;
        this._localFxAt[kind] = now;
        return true;
    }

    // 방금 직접 재생한 효과의 호스트 이벤트인지 확인. 이벤트는 RTT만큼 늦게 도착
    _wasPlayedLocally(kind) {
        const windowMs = Math.max(220, (this.network.smoothedRtt || 0) + 150);
        return performance.now() - (this._localFxAt[kind] || -Infinity) < windowMs;
    }

    _playPredictedFx(result) {
        const ball = this.physics.ball;
        if (result.jumped && this._markLocalFx('jump')) this.sound.playJump();
        if (result.hitSlimeId === this.mySlimeId && this._markLocalFx('hit')) {
            const intensity = Math.hypot(ball.vx, ball.vy) / CONFIG.BALL_MAX_SPEED;
            this.sound.playHit(intensity);
            this.renderer.triggerSlimeBounce(this.mySlimeId, -0.18);
            this.renderer.spawnHitParticles(
                ball.x, ball.y, CONFIG.TEAM_COLORS[this.myTeam][0], intensity, ball.vx, ball.vy
            );
            if (intensity > 0.6) this.renderer.shake(intensity * 6);
        }
        // 상대 쪽 공은 앞당겨 그리지 않으므로 벽·네트 효과도 호스트 이벤트에 맡김
        if (this._ballLead < 0.5) return;
        if (result.wallBounce && this._markLocalFx('wallBounce')) {
            this.sound.playWallBounce();
            this.renderer.spawnWallBounce(ball.x, ball.y);
        }
        if (result.netBounce && this._markLocalFx('netBounce')) {
            this.sound.playNetBounce();
            this.renderer.triggerNetRipple(ball.y);
        }
    }

    _runPredictedFrame(deltaMS) {
        const FIXED_DT = 1000 / 120;
        const myInput = this.getMyInput();
        const sentSeq = this.network.sendInput(myInput);
        if (sentSeq) this._latestSentInputSeq = sentSeq;

        if (this.physics.phase === 'playing') {
            this._predAccumulator += Math.min(FIXED_DT * 8, deltaMS);
            while (this._predAccumulator >= FIXED_DT) {
                // 호스트 응답이 끊기면 예측을 멈추고 다음 스냅샷 대기
                if (this._pendingInputs.length >= CONFIG.MAX_PREDICT_TICKS) {
                    this._predAccumulator = 0;
                    break;
                }
                const result = this.physics.predictStep(this.mySlimeId, myInput);
                this._recordTrack();
                this._pushPendingInput(this._latestSentInputSeq, myInput);
                this._predAccumulator -= FIXED_DT;
                this._playPredictedFx(result);
            }
        } else {
            this._predAccumulator = 0;
            this._clearPendingInputs();
        }
        this._updateBallLead(deltaMS);
        this._decayVisualOffsets(deltaMS);
        this._lastPredictedFrameAt = performance.now();
        this.renderer.render(this._getPredictedState());
    }

    startGameLoop() {
        this.running = true;
        this._migrating = false;
        this.physics.phase = 'serving';
        this.physics.freezeTimer = 60;
        this.physicsAccumulator = 0;
        this._flushStateSoon = false;
        this._resetPrediction();

        if (this.gameLoop) {
            this.renderer.app.ticker.remove(this.gameLoop);
        }

        const FIXED_DT = 1000 / 120; // 120fps 고정 물리 스텝
        this._remotePlayerInputs = new Map();
        this._remoteInputSeqs = new Map();
        this._remoteInputHeld = new Map();

        this.gameLoop = (ticker) => {
            if (!this.running) return;
            if (this._migrating) {
                this.renderer.render(this.physics.getState());
                return;
            }

            if (this.mode === 'multiplayer' && !this.network.isHost) {
                this._runPredictedFrame(ticker.deltaMS || 16.667);
                return;
            }

            if (this.isPracticeHeld()) {
                this.physicsAccumulator = 0;
                this.renderer.render(this.physics.getState());
                return;
            }

            // 호스트 또는 연습모드: 120Hz 물리 실행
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

    _getDelayedHostInput() {
        return this.getMyInput();
    }

    update() {
        const mySlime = this.physics.slimes.find(s => s.id === this.mySlimeId);
        if (mySlime && !mySlime.isBot) {
            mySlime.input = this._getDelayedHostInput();
        }

        if (this.mode === 'multiplayer' && this._remotePlayerInputs) {
            for (const slime of this.physics.slimes) {
                if (slime.id !== this.mySlimeId && !slime.isBot) {
                    const ri = this._remotePlayerInputs.get(slime.id);
                    if (ri) {
                        slime.input = ri;
                    }
                }
            }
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

        const wasPlaying = this.physics.phase === 'playing';
        const result = this.physics.update();
        this.handlePhysicsResult(result);

        // 호스트: 게임 상태를 클라이언트에 전송 (60fps + 입력 변화/임팩트 즉시 플러시)
        if (this.mode === 'multiplayer' && this.network.isHost) {
            if (wasPlaying && this._remoteInputHeld) {
                for (const [slotIdx, ticks] of this._remoteInputHeld) {
                    this._remoteInputHeld.set(slotIdx, ticks + 1);
                }
            }
            if (!this._netSendCounter) this._netSendCounter = 0;
            this._netSendCounter++;
            this._hostTick = (this._hostTick || 0) + 1;
            if (this._flushStateSoon || (result && result.type && result.type !== 'jump')) {
                this._netSendCounter = 2;
                this._flushStateSoon = false;
            }
            if (this._netSendCounter >= 2) {
                this._netSendCounter = 0;
                let ackMap = null;
                let heldMap = null;
                if (this._remoteInputSeqs && this._remoteInputSeqs.size > 0) {
                    ackMap = this._ackScratch;
                    heldMap = this._heldScratch;
                    for (const key in ackMap) delete ackMap[key];
                    for (const key in heldMap) delete heldMap[key];
                    for (const [slotIdx, seqVal] of this._remoteInputSeqs) {
                        ackMap[slotIdx] = seqVal;
                        heldMap[slotIdx] = this._remoteInputHeld.get(slotIdx) || 0;
                    }
                }
                this.network.sendGameState(this.physics.getState(), ackMap, heldMap, this._hostTick);
            }

            if (result) {
                if (result.jumped && result.jumped.length > 0) {
                    this.network.sendGameEvent({ event: 'jump', slimeIds: result.jumped });
                }
                if (result.wallBounce) {
                    this.network.sendGameEvent({ event: 'wallBounce' });
                }
                if (result.netBounce) {
                    this.network.sendGameEvent({ event: 'netBounce' });
                }
                if (result.type === 'hit') {
                    const intensity = Math.sqrt(
                        this.physics.ball.vx ** 2 + this.physics.ball.vy ** 2
                    ) / CONFIG.BALL_MAX_SPEED;
                    this.network.sendGameEvent({
                        event: 'hit',
                        intensity,
                        x: this.physics.ball.x,
                        y: this.physics.ball.y,
                        color: CONFIG.TEAM_COLORS[result.slime.team][0],
                        slimeId: result.slime.id,
                    });
                } else if (result.type === 'score') {
                    this.network.sendGameEvent({
                        event: 'scored',
                        team: result.team,
                        scores: result.scores,
                    });
                } else if (result.type === 'setWon') {
                    this.network.sendGameEvent({
                        event: 'setWon',
                        setWinner: result.setWinner,
                        setNumber: result.setNumber,
                        setsWon: result.setsWon,
                    });
                } else if (result.type === 'gameOver') {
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
        }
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
        this._migrating = false;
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
    async becomeHost() {
        this.network.isHost = true;
        this._migrating = true;

        for (const slime of this.physics.slimes) {
            if (slime.isBot && !this.botMap.has(slime.id)) {
                this.botMap.set(slime.id, new BotAI('normal', (this._gameSeed || 12345) + slime.id));
            }
        }

        this.physicsAccumulator = 0;
        this._netSendCounter = 0;
        this._resetPrediction();
        this._remotePlayerInputs = new Map();
        this._remoteInputSeqs = new Map();
        this._remoteInputHeld = new Map();

        for (const slime of this.physics.slimes) {
            if (slime.isBot) {
                slime.input = { left: false, right: false, jump: false };
            }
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

                if (msg.newHostId === this.network.playerId && !this.network.isHost) {
                    await this.becomeHost();
                } else if (msg.newHostId && !this.network.isHost && msg.newHostId !== this.network.playerId) {
                    const hostStillSame = this.network.peerjs && this.network.peerjs.isPeerConnected(
                        PeerJSManager.makeHostPeerId(this.network.roomId, msg.newHostId)
                    );
                    if (!hostStillSame) {
                        this._migrating = true;
                        this._showMigrationOverlay(svt('migration.title', '호스트 이전 중...'), svt('migration.reconnecting', '새 호스트에 연결하고 있습니다'));
                        try {
                            await this.network.migrateP2P(msg.newHostId);
                            this._resetPrediction();
                            this._migrating = false;
                            this._hideMigrationOverlay();
                            if (this.renderer) {
                                this.renderer.showNotice(svt('migration.connected', '새 호스트에 연결됨'), 1500);
                            }
                        } catch (e) {
                            console.error('[Migration] Failed to migrate to new host:', e);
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

            if (!this.renderer.initialized) {
                await this.renderer.init();
            } else {
                this.renderer.clearSlimes();
                this.renderer.clearBall();
            }
            this.renderer.setNetworkPing(this.network.myPing || 0);

            this.lobby.showScreen('game-screen');

            this.network.mySlotIndex = msg.mySlotIndex;
            this._remotePlayerInputs = new Map();
            this._remoteInputSeqs = new Map();
            this._remoteInputHeld = new Map();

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

        this.network.on('gameState', (msg) => {
            if (!this.network.isHost && msg.state) this._applyHostState(msg);
        });

        this.network.on('input', (msg) => {
            if (this.network.isHost && msg.input && msg.slotIndex !== undefined) {
                if (this._remotePlayerInputs) {
                    if (!this._remoteInputSeqs) this._remoteInputSeqs = new Map();
                    if (!this._remoteInputHeld) this._remoteInputHeld = new Map();
                    const hasSequence = Number.isSafeInteger(msg.seq);
                    const lastSequence = this._remoteInputSeqs.get(msg.slotIndex);
                    if (!hasSequence || lastSequence === undefined || msg.seq > lastSequence) {
                        const prev = this._remotePlayerInputs.get(msg.slotIndex);
                        if (!prev || prev.left !== msg.input.left || prev.right !== msg.input.right || prev.jump !== msg.input.jump) {
                            this._flushStateSoon = true;
                        }
                        this._remotePlayerInputs.set(msg.slotIndex, msg.input);
                        if (hasSequence) this._remoteInputSeqs.set(msg.slotIndex, msg.seq);
                        this._remoteInputHeld.set(msg.slotIndex, 0);
                    }
                }
            }
        });

        this.network.on('gameEvent', (msg) => {
            if (!this.network.isHost) {
                const ballPosX = this.renderer.ballSprite ? this.renderer.ballSprite.x : CONFIG.COURT_WIDTH / 2;
                const ballPosY = this.renderer.ballSprite ? this.renderer.ballSprite.y : CONFIG.COURT_HEIGHT / 2;
                if (msg.event === 'jump') {
                    const ids = Array.isArray(msg.slimeIds) ? msg.slimeIds : [];
                    const onlySelfRecent = ids.length === 1 && ids[0] === this.mySlimeId &&
                        this._wasPlayedLocally('jump');
                    if (!onlySelfRecent && this.sound && typeof this.sound.playJump === 'function') {
                        this.sound.playJump();
                    }
                } else if (msg.event === 'wallBounce') {
                    if (this._wasPlayedLocally('wallBounce')) return;
                    this.sound.playWallBounce();
                    this.renderer.spawnWallBounce(ballPosX < CONFIG.COURT_WIDTH / 2 ? 0 : CONFIG.COURT_WIDTH, ballPosY);
                } else if (msg.event === 'netBounce') {
                    if (this._wasPlayedLocally('netBounce')) return;
                    this.sound.playNetBounce();
                    this.renderer.triggerNetRipple(ballPosY);
                } else if (msg.event === 'hit') {
                    const isLocalRecentHit = msg.slimeId === this.mySlimeId && this._wasPlayedLocally('hit');
                    if (!isLocalRecentHit) {
                        this.sound.playHit(msg.intensity || 0.5);
                        if (msg.slimeId !== undefined) {
                            this.renderer.triggerSlimeBounce(msg.slimeId, -0.18);
                        }
                        this.renderer.spawnHitParticles(msg.x, msg.y, msg.color, msg.intensity || 0.5);
                        if (msg.intensity > 0.6) this.renderer.shake(msg.intensity * 6);
                    }
                } else if (msg.event === 'scored') {
                    this.sound.playFloorBounce();
                    this.sound.playScore(msg.team);
                    const impactX = msg.team === 0 ? CONFIG.COURT_WIDTH * 3 / 4 : CONFIG.COURT_WIDTH / 4;
                    this.renderer.spawnFloorBounce(impactX);
                    this.renderer.spawnScoreParticles(msg.team, impactX);
                    this.renderer.shake(8);
                    this.renderer.showMessage(`${msg.scores[0]} - ${msg.scores[1]}`, CONFIG.POINT_FREEZE);
                } else if (msg.event === 'setWon') {
                    this.sound.playFloorBounce();
                    this.sound.playScore(msg.setWinner);
                    this.renderer.spawnCelebrationBurst(msg.setWinner);
                    this.renderer.shake(10);
                    this.renderer.showMessage(
                        svtf('game.setScoreBanner', `Set ${msg.setNumber}! (${msg.setsWon[0]}-${msg.setsWon[1]})`, {
                            n: msg.setNumber,
                            a: msg.setsWon[0],
                            b: msg.setsWon[1],
                        }),
                        1800
                    );
                } else if (msg.event === 'gameOver') {
                    this.sound.playFloorBounce();
                    this.running = false;
                    const won = msg.winner === this.myTeam;
                    this.sound.playGameOver(won);
                    this.renderer.spawnCelebrationBurst(msg.winner);
                    this.renderer.shake(12);
                    // 호스트와 같이 타이머를 보관한다. 1.5초 안에 나가거나 다음 경기가
                    // 시작되면 backToLobby / startCountdown 이 이 연출을 취소한다.
                    if (this.gameOverTimer) clearTimeout(this.gameOverTimer);
                    this.gameOverTimer = setTimeout(() => {
                        this.gameOverTimer = null;
                        this.lobby.showGameOver(msg.winner, msg.setsWon, this.myTeam, msg.setScores, msg.mvp);
                    }, 1500);
                }
            }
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
