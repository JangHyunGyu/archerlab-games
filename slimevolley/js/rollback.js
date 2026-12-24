// 롤백 동기화: 모든 기기가 같은 경기를 120Hz로 계산하고 입력만 교환
// 입력은 INPUT_DELAY 틱 뒤에 적용. 늦게 온 입력이 예측과 다르면 그 틱으로 되돌아가 재계산
// 방장(authority)은 입력 중계, 봇 입력 생성, 너무 늦은 입력의 확정을 담당
class RollbackSession {
    static get TICK_MS() { return 1000 / 120; }
    static get INPUT_DELAY() { return 6; } // 50ms
    static get DEADLINE() { return 30; } // 방장이 손님 입력을 기다리는 한도(250ms)
    static get MAX_AHEAD() { return 60; } // 확정 입력 없이 앞서 계산하는 한도(500ms)
    static get STATE_RING() { return 256; }
    static get INPUT_RING() { return 1024; }
    static get MAX_SEND() { return 90; }
    static get CHECK_EVERY() { return 60; }

    constructor({ physics, slot, authority, matchId, startTick = 0, onFx = null, onConfirmed = null }) {
        this.physics = physics;
        this.slot = slot;
        this.authority = authority;
        this.matchId = matchId;
        this.onFx = onFx;
        this.onConfirmed = onConfirmed;
        this.delay = RollbackSession.INPUT_DELAY;
        this.slots = physics.slimes.length;
        this.conf = [];
        this.used = [];
        for (let i = 0; i < this.slots; i++) {
            this.conf.push(new Int8Array(RollbackSession.INPUT_RING));
            this.used.push(new Int8Array(RollbackSession.INPUT_RING));
        }
        this.local = new Int8Array(RollbackSession.INPUT_RING);
        this.results = new Array(RollbackSession.STATE_RING).fill(null);
        this.acks = new Map(); // 손님 slot -> { known, at }
        this.lastHeard = new Map(); // 손님 slot -> 마지막 수신 시각
        physics.initStatePool(RollbackSession.STATE_RING, Math.max(1, this.slots));
        this._resetTo(startTick);
        this.nextConfirmed = startTick;
        this.needsSync = false;
    }

    static encode(input) {
        return (input.left ? 1 : 0) | (input.right ? 2 : 0) | (input.jump ? 4 : 0);
    }

    _resetTo(tick) {
        this.tick = tick; // 다음에 계산할 틱
        this.known = new Array(this.slots).fill(tick - 1); // slot별 확정 입력의 마지막 틱
        this.localKnown = tick - 1;
        this.dirty = Infinity;
        this.accumulator = 0;
        this.clockOffset = null;
        this.nextCheck = (Math.floor(tick / RollbackSession.CHECK_EVERY) + 1) * RollbackSession.CHECK_EVERY;
        this.check = null;
        this.oldestState = tick;
        this.results.fill(null);
    }

    // === 입력 ===
    _append(slot, bits) {
        const t = ++this.known[slot];
        const i = t % RollbackSession.INPUT_RING;
        this.conf[slot][i] = bits;
        if (t < this.tick && this.used[slot][i] !== bits) this.dirty = Math.min(this.dirty, t);
    }

    _inputAt(slot, t) {
        const ring = RollbackSession.INPUT_RING;
        if (t <= this.known[slot]) return this.conf[slot][t % ring];
        if (slot === this.slot && !this.authority && this.localKnown > this.known[slot]) {
            return this.local[Math.min(t, this.localKnown) % ring];
        }
        return this._lastInput(slot);
    }

    _lastInput(slot) {
        const t = this.known[slot];
        return t >= 0 ? this.conf[slot][t % RollbackSession.INPUT_RING] : 0;
    }

    addLocalInput(bits) {
        const until = this.tick + this.delay;
        if (this.authority) {
            this.addBotInput(this.slot, bits);
            return;
        }
        this.localKnown = Math.max(this.localKnown, this.known[this.slot]);
        while (this.localKnown < until) {
            this.local[++this.localKnown % RollbackSession.INPUT_RING] = bits;
        }
    }

    // 방장이 직접 정하는 입력(본인, 봇, 나간 사람을 대신하는 봇)
    addBotInput(slot, bits) {
        const until = this.tick + this.delay;
        while (this.known[slot] < until) this._append(slot, bits);
    }

    // 한도보다 늦은 손님 입력 확정. 300ms 이상 소식이 없으면 멈춘 것으로 처리
    enforceDeadline(slots, now) {
        for (const slot of slots) {
            const silent = now - (this.lastHeard.get(slot) || 0) > 300;
            while (this.known[slot] < this.tick - RollbackSession.DEADLINE) {
                this._append(slot, silent ? 0 : this._lastInput(slot));
            }
        }
    }

    // 이어지는 틱만 받음. 중간이 비었으면 false
    receiveInputs(slot, from, text) {
        if (!(slot >= 0 && slot < this.slots) || !Number.isSafeInteger(from) || typeof text !== 'string') return true;
        for (let i = 0; i < text.length; i++) {
            const t = from + i;
            if (t <= this.known[slot]) continue;
            if (t > this.known[slot] + 1) return false;
            if (t - this.tick > RollbackSession.INPUT_RING - 128) return false;
            this._append(slot, text.charCodeAt(i) & 7);
        }
        return true;
    }

    _inputText(ring, from, to) {
        let text = '';
        for (let t = from; t <= to; t++) text += ring[t % RollbackSession.INPUT_RING];
        return text;
    }

    // === 계산 ===
    _stateIndex(t) { return t % RollbackSession.STATE_RING; }

    step(resimulating = false) {
        const physics = this.physics;
        const t = this.tick;
        physics._statePoolIdx = this._stateIndex(t);
        physics.saveStatePooled();
        for (let slot = 0; slot < this.slots; slot++) {
            const bits = this._inputAt(slot, t);
            this.used[slot][t % RollbackSession.INPUT_RING] = bits;
            const input = physics.slimes[slot].input;
            input.left = !!(bits & 1);
            input.right = !!(bits & 2);
            input.jump = !!(bits & 4);
        }
        const result = physics.update();
        const scoring = result && (result.type === 'score' || result.type === 'setWon' || result.type === 'gameOver');
        this.results[this._stateIndex(t)] = scoring ? result : null;
        this.tick++;
        this.oldestState = Math.max(this.oldestState, this.tick - RollbackSession.STATE_RING);
        if (result && this.onFx) this.onFx(result, t, resimulating);
    }

    // 예측이 틀린 가장 이른 틱부터 재계산
    resolve() {
        if (this.dirty >= this.tick) {
            this.dirty = Infinity;
            return false;
        }
        const target = this.tick;
        const from = this.dirty;
        this.dirty = Infinity;
        if (from < this.oldestState) {
            this.needsSync = true;
            return false;
        }
        this.physics.loadStatePooled(this.physics._statePool[this._stateIndex(from)]);
        this.tick = from;
        while (this.tick < target) this.step(true);
        return true;
    }

    // 다른 사람 입력이 모두 도착한 마지막 틱. 내 입력은 이미 알고 있으므로 제외
    _othersKnown() {
        let min = Infinity;
        for (let slot = 0; slot < this.slots; slot++) {
            if (slot !== this.slot) min = Math.min(min, this.known[slot]);
        }
        return min;
    }

    // 확정된 득점만 순서대로 통보
    dispatchConfirmed() {
        const last = Math.min(this.tick - 1, this._othersKnown());
        while (this.nextConfirmed <= last) {
            const t = this.nextConfirmed++;
            const result = t >= this.oldestState ? this.results[this._stateIndex(t)] : null;
            if (result && this.onConfirmed) this.onConfirmed(result);
        }
    }

    // 점수판용 확정 상태. 예측 득점이 취소되어도 점수가 깜빡이지 않음
    getConfirmedScore() {
        const t = this.nextConfirmed;
        if (t >= this.tick || t < this.oldestState) {
            const p = this.physics;
            return { scores: [p.scores[0], p.scores[1]], setsWon: [p.setsWon[0], p.setsWon[1]], currentSet: p.currentSet };
        }
        const st = this.physics._statePool[this._stateIndex(t)];
        return { scores: [st.scores0, st.scores1], setsWon: [st.setsWon0, st.setsWon1], currentSet: st.currentSet };
    }

    // === 시간 맞추기(손님) ===
    observeHostTick(hostTick, rttMs, now) {
        const sample = hostTick + rttMs / 2 / RollbackSession.TICK_MS - now / RollbackSession.TICK_MS;
        if (this.clockOffset === null || Math.abs(sample - this.clockOffset) > 60) this.clockOffset = sample;
        else this.clockOffset += (sample - this.clockOffset) * 0.05;
    }

    // 이번 프레임에 계산할 틱 수
    planTicks(deltaMS, now) {
        const elapsed = Math.min(100, deltaMS) / RollbackSession.TICK_MS;
        if (this.authority) {
            this.accumulator += elapsed;
        } else {
            if (this.clockOffset === null || this.needsSync) return 0;
            const behind = this.clockOffset + now / RollbackSession.TICK_MS - this.tick - this.accumulator - elapsed;
            if (behind > 120) {
                this.needsSync = true;
                return 0;
            }
            if (behind > 12) this.accumulator += Math.min(30, behind);
            this.accumulator += elapsed * (1 + Math.max(-0.2, Math.min(0.2, behind * 0.04)));
        }
        let ticks = Math.floor(this.accumulator);
        this.accumulator -= ticks;
        if (!this.authority) {
            const room = Math.max(0, this._othersKnown() + RollbackSession.MAX_AHEAD - this.tick);
            if (ticks > room) {
                ticks = room;
                this.accumulator = 0;
            }
        }
        return ticks;
    }

    // === 전송 ===
    buildInputPacket() {
        const from = Math.max(this.known[this.slot] + 1, this.localKnown - RollbackSession.MAX_SEND + 1);
        return {
            type: 'rbInput', m: this.matchId, s: this.slot,
            a: from, d: this._inputText(this.local, from, this.localKnown), k: this.known,
        };
    }

    receiveInputPacket(msg, now) {
        if (msg.s === this.slot || !(msg.s >= 0 && msg.s < this.slots)) return;
        this.lastHeard.set(msg.s, now);
        this.receiveInputs(msg.s, msg.a, msg.d);
        if (Array.isArray(msg.k) && msg.k.length === this.slots) {
            const previous = this.acks.get(msg.s);
            // 순서가 뒤바뀐 패킷의 낡은 수신 확인은 무시
            if (!previous || now - previous.at > 500 || msg.k[this.slot] >= previous.known[this.slot]) {
                this.acks.set(msg.s, { known: msg.k.map(Number), at: now });
            }
        }
    }

    // 손님별로 마지막으로 받은 틱 다음부터 다시 보내 패킷 손실 보완
    buildFramePacket(now) {
        const from = [];
        const data = [];
        for (let slot = 0; slot < this.slots; slot++) {
            const oldest = Math.max(0, this.known[slot] - RollbackSession.MAX_SEND + 1);
            let start = Infinity;
            for (const ack of this.acks.values()) {
                if (now - ack.at < 500) start = Math.min(start, ack.known[slot] + 1);
            }
            start = Math.max(oldest, Number.isFinite(start) ? start : oldest);
            from.push(start);
            data.push(this._inputText(this.conf[slot], start, this.known[slot]));
        }
        return { type: 'rbFrame', m: this.matchId, t: this.tick + this.accumulator, a: from, d: data, c: this.check || undefined };
    }

    receiveFramePacket(msg, rttMs, now) {
        if (!Array.isArray(msg.a) || !Array.isArray(msg.d) || msg.a.length !== this.slots) return;
        this.observeHostTick(msg.t, rttMs, now);
        for (let slot = 0; slot < this.slots; slot++) {
            const gap = msg.d[slot].length > 0 && msg.a[slot] > this.known[slot] + 1;
            if (gap || !this.receiveInputs(slot, msg.a[slot], msg.d[slot])) this.needsSync = true;
        }
        if (msg.c && (!this.check || msg.c.k > this.check.k)) this.check = { k: msg.c.k, h: msg.c.h };
    }

    // === 어긋남 검사와 복구 ===
    _hash(st) {
        let text = [st.ball.x, st.ball.y, st.ball.vx, st.ball.vy, st.ball.lastHitSlimeId,
            st.scores0, st.scores1, st.phase, st.servingTeam, st.freezeTimer, st.setsWon0, st.setsWon1].join();
        for (let i = 0; i < st.slimeCount; i++) {
            const s = st.slimes[i];
            text += ';' + s.x + ',' + s.y + ',' + s.vx + ',' + s.vy;
        }
        let h = 0x811c9dc5;
        for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
        return h >>> 0;
    }

    // 방장: 확정된 틱의 상태 검사값 생성 / 손님: 비교 후 다르면 복구 요청
    verify() {
        const settled = Math.min(this.tick - 1, Math.min(...this.known) + 1);
        const hashAt = t => this._hash(this.physics._statePool[this._stateIndex(t)]);
        if (this.authority) {
            while (this.nextCheck <= settled) {
                this.check = { k: this.nextCheck, h: hashAt(this.nextCheck) };
                this.nextCheck += RollbackSession.CHECK_EVERY;
            }
        } else if (this.check && !this.check.done && this.check.k <= settled) {
            if (this.check.k >= this.oldestState && hashAt(this.check.k) !== this.check.h) this.needsSync = true;
            this.check.done = true;
        }
    }

    // 확정된 마지막 상태와 그 뒤의 입력
    exportSync(others = false) {
        const known = others ? this._othersKnown() : Math.min(...this.known);
        const t = Math.max(this.oldestState, Math.min(this.tick, known + 1));
        const physics = this.physics;
        let state = physics.saveFullState();
        if (t < this.tick) {
            const current = state;
            physics.loadStatePooled(physics._statePool[this._stateIndex(t)]);
            state = physics.saveFullState();
            physics.loadFullState(current);
        }
        return {
            t, state,
            d: this.known.map((last, slot) => this._inputText(this.conf[slot], t, last)),
        };
    }

    importSync({ t, state, d }) {
        if (!Number.isSafeInteger(t) || !state || !Array.isArray(d) || d.length !== this.slots) return false;
        const clock = this.clockOffset;
        this.physics.loadFullState(state);
        this._resetTo(t);
        this.clockOffset = clock;
        this.nextConfirmed = Math.max(this.nextConfirmed, t);
        d.forEach((text, slot) => this.receiveInputs(slot, t, text));
        this.needsSync = false;
        return true;
    }
}
