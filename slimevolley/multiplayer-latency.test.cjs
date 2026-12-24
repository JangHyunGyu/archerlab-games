const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { pathToFileURL } = require('node:url');

function createRuntime() {
    const noop = () => {};
    const context = {
        console,
        Math,
        Number,
        Object,
        Array,
        Map,
        Set,
        JSON,
        Date,
        Promise,
        Reflect,
        TextDecoder,
        performance: { now: () => context.__now },
        __now: 1000,
        setTimeout,
        clearTimeout,
        setInterval,
        clearInterval,
        window: {
            addEventListener: noop,
            removeEventListener: noop,
            SlimeVolleyI18n: null,
        },
        document: {
            hidden: false,
            addEventListener: noop,
            removeEventListener: noop,
            getElementById: () => null,
            querySelector: () => null,
            querySelectorAll: () => [],
        },
        navigator: { userAgent: '' },
        WebSocket: class MockWebSocket {
            constructor() {
                this.readyState = 1;
                this.sent = [];
            }
            send(payload) {
                this.sent.push(payload);
            }
            close() {
                this.readyState = 3;
            }
        },
        Peer: class MockPeer {},
    };
    context.WebSocket.OPEN = 1;
    context.globalThis = context;
    vm.createContext(context);

    const files = [
        'js/config.js',
        'js/physics.js',
        'js/bot.js',
        'js/webrtc.js',
        'js/network.js',
        'js/main.js',
    ];
    for (const rel of files) {
        const src = fs.readFileSync(path.join(__dirname, rel), 'utf8');
        vm.runInContext(src, context, { filename: rel });
    }
    vm.runInContext(
        'Object.assign(globalThis, { CONFIG, PhysicsEngine, BotAI, PeerJSManager, NetworkClient, SlimeVolleyGame });',
        context
    );

    vm.runInContext(`
        class SoundManager {
            playHit() {}
            playJump() {}
            playWallBounce() {}
            playNetBounce() {}
            playFloorBounce() {}
            playScore() {}
            playGameOver() {}
            playCountdown() {}
        }
        this.SoundManager = SoundManager;
    `, context);

    return context;
}

test('slimevolley physics: exposes net/wall/floor bounce flags and steps ball independently', () => {
    const rt = createRuntime();
    const physics = vm.runInContext('new PhysicsEngine()', rt);
    const CONFIG = vm.runInContext('CONFIG', rt);

    physics.configure({ sets: 3, scorePerSet: 25, deuce: true });
    physics.initSlimes([1, 1]);
    physics.phase = 'playing';

    assert.equal(physics.getState().totalSets, 3);

    // Wall bounce flag
    physics.ball.x = CONFIG.BALL_RADIUS + 1;
    physics.ball.y = 140;
    physics.ball.vx = -6;
    physics.ball.vy = 0;
    const wallRes = physics.update();
    assert.equal(wallRes.type, 'bounce');
    assert.equal(wallRes.wallBounce, true);
    assert.equal(wallRes.netBounce, false);
    assert.ok(physics.ball.vx > 0);

    // Net bounce flag
    physics.ball.x = CONFIG.NET_X - CONFIG.NET_WIDTH / 2 - CONFIG.BALL_RADIUS + 2;
    physics.ball.y = CONFIG.GROUND_Y - CONFIG.NET_HEIGHT + 40;
    physics.ball.vx = 5;
    physics.ball.vy = 0;
    const netRes = physics.update();
    assert.equal(netRes.type, 'bounce');
    assert.equal(netRes.netBounce, true);
    assert.ok(physics.ball.vx < 0);

    // 예측 틱은 점수·MVP 기록을 건드리지 않고 바닥에 닿은 공을 멈춤
    const initialScores = [...physics.scores];
    Object.assign(physics.ball, { x: 200, y: CONFIG.GROUND_Y - CONFIG.BALL_RADIUS - 3, vx: 3, vy: 5 });
    physics.slimes[0].x = 60;
    const idle = { left: false, right: false, jump: false };
    for (let i = 0; i < 4; i++) physics.predictStep(1, idle);
    assert.equal(physics.ball.y, CONFIG.GROUND_Y - CONFIG.BALL_RADIUS);
    assert.equal(physics.ball.vy, 0);
    assert.equal(physics.phase, 'playing');
    assert.deepEqual(Array.from(physics.scores), initialScores);

    Object.assign(physics.ball, { x: physics.slimes[1].x, y: 370, vx: 0, vy: 4 });
    let hitId = -1;
    for (let i = 0; i < 6 && hitId < 0; i++) hitId = physics.predictStep(1, idle).hitSlimeId;
    assert.equal(hitId, 1);
    assert.equal(physics.slimes[1].hitCount, 0);
});

test('slimevolley bot: distributes multiple bots across defensive zones instead of clumping', () => {
    const rt = createRuntime();
    const physics = vm.runInContext('new PhysicsEngine()', rt);
    const bots = vm.runInContext('[new BotAI("hard"), new BotAI("hard")]', rt);

    physics.initSlimes([2, 1]);
    physics.slimes[0].isBot = true;
    physics.slimes[1].isBot = true;
    physics.slimes[0].x = 122;
    physics.slimes[1].x = 290;
    physics.ball = { x: 300, y: 180, vx: -1, vy: 2, lastHitBy: 1, lastHitSlimeId: 2 };

    // Reaction delay for hard bot may skip frame 1, advance until primary decision frame
    let input0;
    let input1;
    for (let f = 0; f < 6; f++) {
        input0 = bots[0].getInput(physics.slimes[0], physics.ball, physics.slimes, physics);
        input1 = bots[1].getInput(physics.slimes[1], physics.ball, physics.slimes, physics);
    }

    // Left bot (0) should hold its defensive zone centered near 121.75 instead of chasing teammate 1's ball
    assert.equal(input0.left, false, 'secondary bot should not drift left out of its zone center');
    assert.equal(input0.right, false, 'secondary bot should hold its defensive left zone instead of chasing across the court');
    assert.equal(typeof input1.left, 'boolean');
    assert.equal(typeof input1.right, 'boolean');
});

test('slimevolley webrtc: uses 4KB congestion threshold and negotiated zero-retransmit DataChannel sv_rt', () => {
    const rt = createRuntime();
    const { PeerJSManager } = rt;
    assert.equal(PeerJSManager.MAX_REALTIME_BUFFERED_BYTES, 4096);

    const mgr = new PeerJSManager();
    const createdChannels = [];
    const fallbackSent = [];
    const fastSent = [];
    const handlers = {};

    const mockDc = {
        label: 'sv_rt',
        readyState: 'open',
        bufferedAmount: 0,
        binaryType: '',
        send: (payload) => fastSent.push(payload),
        close: () => { mockDc.readyState = 'closed'; },
    };

    const mockConn = {
        peer: 'peer-2',
        open: true,
        dataChannel: { bufferedAmount: 0 },
        peerConnection: {
            createDataChannel(label, opts) {
                createdChannels.push({ label, opts });
                return mockDc;
            },
        },
        on(ev, fn) {
            handlers[ev] = fn;
        },
        send(payload) {
            fallbackSent.push(payload);
        },
        close() {
            mockConn.open = false;
        },
    };

    mgr._setupConnection(mockConn);
    handlers.open();

    assert.equal(createdChannels.length, 1);
    assert.equal(createdChannels[0].label, 'sv_rt');
    assert.deepEqual(
        { ...createdChannels[0].opts },
        { negotiated: true, id: 100, ordered: false, maxRetransmits: 0 }
    );

    // Uses fast channel while uncongested
    assert.equal(mgr.broadcastRealtime({ type: 'gameState', seq: 1 }), true);
    assert.equal(fastSent.length, 1);
    assert.equal(fallbackSent.length, 0);

    // Drops stale snapshot on fast-channel congestion unless forceFallbackOnCongestion=true
    mockDc.bufferedAmount = 5000;
    assert.equal(mgr.broadcastRealtime({ type: 'gameState', seq: 2 }, false), false);
    assert.equal(fallbackSent.length, 0);

    // Critical input edge falls back to main DataChannel when forced
    assert.equal(mgr.broadcastRealtime({ type: 'input', seq: 3 }, true), true);
    assert.equal(fallbackSent.length, 1);

    // Ping uses fast channel first and measures RTT on pong
    let measuredRtt = null;
    mgr._onPingResult = (peerId, rtt) => { measuredRtt = rtt; };
    fastSent.length = 0;
    mockDc.bufferedAmount = 0;
    rt.__now = 1200;
    assert.equal(mgr.pingPeer('peer-2'), true);
    const pingPacket = JSON.parse(fastSent[0]);
    assert.equal(pingPacket._p, 1);
    rt.__now = 1232;
    mockDc.onmessage({ data: JSON.stringify({ _p: 2, _t: pingPacket._t }) });
    assert.equal(measuredRtt, 32);

    mgr.destroy();
    assert.equal(mgr.fastChannels.size, 0);
    assert.equal(mgr.connections.size, 0);
    assert.equal(mockDc.readyState, 'closed');
});

test('slimevolley network: quantizes snapshots, deduplicates events, tracks EMA RTT', () => {
    const rt = createRuntime();
    const client = new rt.NetworkClient('slimevolley');
    const sentRealtime = [];
    client.peerjs.connections.set('p1', { open: true });
    client.peerjs.broadcastRealtime = (packet, force) => {
        sentRealtime.push({ packet, force });
        return true;
    };

    client.sendGameState(
        {
            ball: { x: 123.4567, y: 234.5678, vx: 3.14159, vy: -2.71828, lastHitSlimeId: 1 },
            slimes: [{ x: 100.129, y: 449.999, vx: 1.555, vy: -0.444 }],
            scores: [5, 3],
            phase: 'playing',
            servingTeam: 0,
            setsWon: [1, 0],
            currentSet: 1,
        },
        { 1: 42 }
    );

    assert.equal(sentRealtime.length, 1);
    const snap = sentRealtime[0].packet;
    assert.equal(snap.type, 'gameState');
    assert.equal(snap.ball, undefined);
    assert.equal(snap.state.ball.x, 123.46);
    assert.equal(snap.state.ball.vx, 3.14);
    assert.equal(snap.state.slimes[0].x, 100.13);
    assert.deepEqual({ ...snap.ack }, { 1: 42 });

    // Event deduplication
    let receivedEvents = 0;
    client.on('gameEvent', () => { receivedEvents++; });
    client.handleMessage({ type: 'gameEvent', eventId: 9, event: 'hit' });
    client.handleMessage({ type: 'gameEvent', eventId: 9, event: 'hit' });
    client.handleMessage({ type: 'gameEvent', eventId: 10, event: 'wallBounce' });
    assert.equal(receivedEvents, 2);

    // Out-of-order state snapshots dropped
    let receivedStates = 0;
    client.on('gameState', () => { receivedStates++; });
    client.handleMessage({ type: 'gameState', seq: 5, state: {} });
    client.handleMessage({ type: 'gameState', seq: 4, state: {} });
    client.handleMessage({ type: 'gameState', seq: 6, state: {} });
    assert.equal(receivedStates, 2);

    // Smoothed RTT EMA (0.75/0.25) & localPing emission
    let latestLocalPing = null;
    client.on('localPing', (p) => { latestLocalPing = p; });
    client.peerjs._onPingResult('p1', 40);
    assert.equal(client.smoothedRtt, 40);
    assert.equal(latestLocalPing, 40);
    client.peerjs._onPingResult('p1', 80);
    assert.equal(client.smoothedRtt, 50);
    assert.equal(latestLocalPing, 50);
});

// 가상 시계와 지연 회선으로 연결한 호스트·손님 경기
function createMatch(oneWayMs, { jitterMs = 0, loss = 0, random = () => 1 } = {}) {
    const make = (isHost) => {
        const rt = createRuntime();
        const game = new rt.SlimeVolleyGame();
        game.mode = 'multiplayer';
        game.mySlimeId = isHost ? 0 : 1;
        game.myTeam = game.mySlimeId;
        game.lobby = { showGameOver() {} };
        game.network.isHost = isHost;
        game.network.mySlotIndex = game.mySlimeId;
        game.network.smoothedRtt = oneWayMs * 2;
        game.physics.configure({ sets: 1, scorePerSet: 3, deuce: false });
        game.physics.initSlimes([1, 1]);
        const view = { hits: [] };
        game.renderer = new Proxy({
            app: { ticker: { add: (fn) => { view.tick = fn; }, remove() {} } },
            render: (state) => { view.state = JSON.parse(JSON.stringify(state)); },
            triggerSlimeBounce: (id) => view.hits.push({ t: rt.__now, id }),
        }, { get: (obj, key) => (key in obj ? obj[key] : () => {}) });
        return { rt, game, view };
    };
    const host = make(true);
    const guest = make(false);
    const queue = [];
    let now = 1000;
    const wire = (to, reliable) => (data) => {
        if (!reliable && random() < loss) return;
        queue.push({ at: now + oneWayMs + random() * jitterMs, to, raw: JSON.stringify(data) });
    };
    for (const [from, to] of [[host, guest], [guest, host]]) {
        from.game.network.peerjs.broadcastRealtime = wire(to, false);
        from.game.network.peerjs.broadcast = wire(to, true);
        from.game.startGameLoop();
    }
    const frame = 1000 / 60;
    const step = () => {
        now += frame;
        host.rt.__now = guest.rt.__now = now;
        queue.sort((a, b) => a.at - b.at);
        while (queue.length && queue[0].at <= now) {
            const packet = queue.shift();
            packet.to.game.network.handleMessage(JSON.parse(packet.raw));
        }
        host.view.tick({ deltaMS: frame });
        guest.view.tick({ deltaMS: frame });
    };
    return { host, guest, step };
}

test('slimevolley client latency: guest ball and own slime match the host at the moment inputs land', () => {
    const { host, guest, step } = createMatch(50);
    host.game.physics.servingTeam = 1;
    const hostFrames = [];
    const guestFrames = [];
    for (let i = 0; i < 170; i++) {
        guest.game.keys.ArrowLeft = i % 40 < 18;
        guest.game.keys.ArrowUp = i % 70 < 4;
        step();
        hostFrames.push(host.view.state);
        guestFrames.push({ ...guest.view.state, ballLead: guest.game._ballLead });
    }
    // 어느 한 시차에서 공과 내 슬라임이 동시에 일치해야 같은 시점의 화면
    let best = null;
    let bestShift = -1;
    for (let shift = 0; shift <= 12; shift++) {
        const errors = [];
        for (let i = 60; i + shift < hostFrames.length; i++) {
            const g = guestFrames[i];
            const h = hostFrames[i + shift];
            if (g.phase !== 'playing' || h.phase !== 'playing') continue;
            if (g.ballLead < 1) continue; // 상대 쪽 공은 상대와 같은 시점으로 표시
            errors.push(Math.max(
                Math.hypot(g.ball.x - h.ball.x, g.ball.y - h.ball.y),
                Math.hypot(g.slimes[1].x - h.slimes[1].x, g.slimes[1].y - h.slimes[1].y)));
        }
        if (errors.length < 30) continue;
        errors.sort((a, b) => a - b);
        const result = { median: errors[errors.length >> 1], worst: errors[errors.length - 1] };
        if (!best || result.median < best.median) { best = result; bestShift = shift; }
    }
    assert.ok(bestShift >= 3, `guest view must lead by the uplink delay, got shift ${bestShift}`);
    assert.ok(best.median < 1, `guest prediction drifted ${best.median}px from the host`);
    // 물리 1틱에 공이 움직이는 최대 거리
    assert.ok(best.worst <= host.rt.CONFIG.BALL_MAX_SPEED, `worst drift ${best.worst}px exceeds one tick`);
});

test('slimevolley client latency: opponents and ball never teleport under jitter and loss', () => {
    for (const oneWayMs of [40, 80, 130]) {
        let seed = 11;
        const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
        const { host, guest, step } = createMatch(oneWayMs, { jitterMs: 30, loss: 0.05, random });
        let prev = null;
        let maxOpponent = 0;
        let maxBall = 0;
        let compared = 0;
        for (let i = 0; i < 1500; i++) {
            // 방장은 수시로 방향을 바꾸고 점프, 손님은 공을 따라감
            host.game.keys = { ArrowLeft: i % 34 < 15, ArrowRight: i % 34 >= 19, ArrowUp: i % 90 < 5 };
            const mine = guest.game.physics.slimes[1];
            const ballX = guest.game.physics.ball.x + 8;
            guest.game.keys = { ArrowLeft: ballX < mine.x - 4, ArrowRight: ballX > mine.x + 4 };
            step();
            const cur = guest.view.state;
            if (prev && prev.phase === 'playing' && cur.phase === 'playing') {
                compared++;
                maxOpponent = Math.max(maxOpponent,
                    Math.hypot(cur.slimes[0].x - prev.slimes[0].x, cur.slimes[0].y - prev.slimes[0].y));
                maxBall = Math.max(maxBall, Math.hypot(cur.ball.x - prev.ball.x, cur.ball.y - prev.ball.y));
            }
            prev = cur;
            if (!host.game.running) break;
        }
        assert.ok(compared > 200, `rally frames ${compared}`);
        // 정상 최고 속도는 프레임당 상대 약 18px, 공 24px(+충돌 밀림)
        assert.ok(maxOpponent < 30, `opponent moved ${maxOpponent}px in one frame at ${oneWayMs}ms`);
        assert.ok(maxBall < 50, `ball moved ${maxBall}px in one frame at ${oneWayMs}ms`);
    }
});

test('slimevolley client latency: own hits play before the host and never twice', () => {
    const { host, guest, step } = createMatch(60);
    host.game.physics.servingTeam = 1;
    host.game.physics.slimes[1].x = guest.game.physics.slimes[1].x = 480;
    for (let i = 0; i < 400 && host.view.hits.length === 0; i++) step();
    for (let i = 0; i < 12; i++) step();
    const hostHit = host.view.hits.find(h => h.id === 1);
    const guestHits = guest.view.hits.filter(h => h.id === 1);
    assert.ok(hostHit, 'the serve must land on the guest slime');
    assert.equal(guestHits.length, 1);
    assert.ok(guestHits[0].t < hostHit.t, 'local hit feedback must not wait for the host');
});

test('slimevolley client latency: consumed inputs are dropped by exact tick count with an RTT fallback', () => {
    const rt = createRuntime();
    const game = new rt.SlimeVolleyGame();
    game.mySlimeId = 1;
    const left = { left: true, right: false, jump: false };
    const fill = () => {
        game._clearPendingInputs();
        for (const [seq, t] of [[10, 2000], [11, 2008], [11, 2016], [11, 2024], [12, 2032]]) {
            rt.__now = t;
            game._pushPendingInput(seq, left);
        }
        rt.__now = 2056;
    };
    fill();
    game._dropConsumedInputs({ ack: { 1: 11 }, held: { 1: 2 } });
    assert.deepEqual(Array.from(game._pendingInputs, p => [p.seq, p.nth]), [[11, 2], [12, 0]]);
    // 같은 ack가 다시 와도 이미 제거한 틱을 중복 제거하지 않음
    game._dropConsumedInputs({ ack: { 1: 11 }, held: { 1: 2 } });
    assert.equal(game._pendingInputs.length, 2);

    // held를 보내지 않는 이전 버전 호스트: RTT 40ms -> 2016 이전 제거
    fill();
    game.network.smoothedRtt = 40;
    game._dropConsumedInputs({ ack: { 1: 11 } });
    assert.equal(game._pendingInputs.length, 2);
});

test('slimevolley client latency: prediction stops at the cap when the host goes silent', () => {
    const { guest, step } = createMatch(20);
    for (let i = 0; i < 60; i++) step();
    const { game, view } = guest;
    for (let i = 0; i < 120; i++) view.tick({ deltaMS: 1000 / 60 });
    assert.equal(game._pendingInputs.length, guest.rt.CONFIG.MAX_PREDICT_TICKS);
    assert.ok(Number.isFinite(view.state.ball.x) && Number.isFinite(view.state.ball.y));
});

test('slimevolley room options: 3, 5 and 10 point sets are selectable and end at the target', () => {
    const rt = createRuntime();
    for (const page of ['index.html', 'index-en.html']) {
        const html = fs.readFileSync(path.join(__dirname, page), 'utf8');
        const select = html.match(/<select id="create-score"[\s\S]*?<\/select>/)[0];
        assert.deepEqual([...select.matchAll(/value="(\d+)"/g)].map(m => Number(m[1])), [3, 5, 10, 15, 21, 25]);
        assert.match(select, /value="25" selected/);
    }
    for (const target of [3, 5, 10]) {
        const physics = new rt.PhysicsEngine();
        physics.configure({ sets: 1, scorePerSet: target, deuce: true });
        physics.scores = [target - 1, 0];
        assert.equal(physics.isSetWon(0), false);
        physics.scores = [target, target - 2];
        assert.equal(physics.isSetWon(0), true);
        physics.scores = [target, target - 1];
        assert.equal(physics.isSetWon(0), false, 'deuce needs a two point gap');
    }
});

test('slimevolley worker GameRoom: enforces 4-per-team cap, both-team start guard, gameEnded reset', async () => {
    const workerUrl = pathToFileURL(path.join(__dirname, 'worker.js')).href;
    const { GameRoom } = await import(workerUrl);

    const sentMessages = [];
    const lobbyCalls = [];
    const makeWs = (id) => ({
        readyState: 1,
        send(raw) {
            sentMessages.push({ to: id, msg: JSON.parse(raw) });
        },
        close() {},
    });

    const mockState = {
        storage: {
            get: async () => null,
            put: async () => {},
            delete: async () => {},
        },
    };
    const mockEnv = {
        GAME_LOBBY: {
            idFromName: () => 'lobby',
            get: () => ({
                fetch: async (_url, init) => {
                    if (init && init.body) lobbyCalls.push(JSON.parse(init.body));
                    return new Response('ok');
                },
            }),
        },
    };

    const room = new GameRoom(mockState, mockEnv);
    room.roomId = 'ROOM1';
    const hostWs = makeWs('host');
    const guestWs = makeWs('guest');

    room.players = [
        { id: 'host', name: 'Host', ws: hostWs, team: 0, isHost: true, ready: true, isBot: false, ping: 0 },
        { id: 'guest', name: 'Guest', ws: guestWs, team: 0, isHost: false, ready: true, isBot: false, ping: 0 },
    ];
    room.sessions.set(hostWs, room.players[0]);
    room.sessions.set(guestWs, room.players[1]);
    room.hostId = 'host';

    // Both players on team 0 -> cannot start
    assert.equal(room.canStart(), false);

    // Move guest to team 1 -> now canStart is true
    room.handleMessage(guestWs, room.players[1], { type: 'setTeam', team: 1 });
    assert.equal(room.players[1].team, 1);
    assert.equal(room.canStart(), true);

    // Pack team 0 to 4 players; reject 5th player moving to team 0
    room.players.push(
        { id: 'b1', name: 'B1', ws: null, team: 0, isHost: false, ready: true, isBot: true, ping: 0 },
        { id: 'b2', name: 'B2', ws: null, team: 0, isHost: false, ready: true, isBot: true, ping: 0 },
        { id: 'b3', name: 'B3', ws: null, team: 0, isHost: false, ready: true, isBot: true, ping: 0 },
    );
    sentMessages.length = 0;
    room.handleMessage(guestWs, room.players[1], { type: 'setTeam', team: 0 });
    assert.equal(room.players[1].team, 1, 'team 1 player must be blocked from joining a full 4-player team 0');
    assert.ok(sentMessages.some(s => s.to === 'guest' && s.msg.type === 'error'));

    // Start game, then host sends gameEnded -> resets gameStarted & non-host ready
    room.startGame({ sets: 1, scorePerSet: 15, deuce: true });
    assert.equal(room.gameStarted, true);
    room.handleMessage(hostWs, room.players[0], { type: 'gameEnded' });
    assert.equal(room.gameStarted, false);
    assert.equal(room.players[1].ready, false);

    // Last human disconnects -> resets gameStarted and unregisters room
    room.gameStarted = true;
    const [hostPlayer, guestPlayer] = [room.players[0], room.players[1]];
    await room.handleDisconnect(guestWs, guestPlayer);
    await room.handleDisconnect(hostWs, hostPlayer);
    assert.equal(room.gameStarted, false);
});
