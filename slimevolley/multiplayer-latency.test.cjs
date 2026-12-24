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
        'js/rollback.js',
        'js/main.js',
    ];
    for (const rel of files) {
        const src = fs.readFileSync(path.join(__dirname, rel), 'utf8');
        vm.runInContext(src, context, { filename: rel });
    }
    vm.runInContext(
        'Object.assign(globalThis, { CONFIG, PhysicsEngine, BotAI, PeerJSManager, NetworkClient, RollbackSession, SlimeVolleyGame });',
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

test('slimevolley network: deduplicates events, tracks EMA RTT', () => {
    const rt = createRuntime();
    const client = new rt.NetworkClient('slimevolley');

    // Event deduplication
    let receivedEvents = 0;
    client.on('gameEvent', () => { receivedEvents++; });
    client.handleMessage({ type: 'gameEvent', eventId: 9, event: 'hit' });
    client.handleMessage({ type: 'gameEvent', eventId: 9, event: 'hit' });
    client.handleMessage({ type: 'gameEvent', eventId: 10, event: 'wallBounce' });
    assert.equal(receivedEvents, 2);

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

function seededRandom(seed) {
    return () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
}

// 방장 중심으로 연결한 경기. 가상 시계, 지연·지터·손실 회선 사용
function createMatch({ teams = [1, 1], bots = [], oneWayMs = 40, jitterMs = 0, loss = 0, seed = 5, scorePerSet = 25 } = {}) {
    const random = seededRandom(seed);
    const count = teams[0] + teams[1];
    const queue = [];
    let now = 1000;
    const peers = [];
    for (let id = 0; id < count; id++) {
        if (bots.includes(id)) continue;
        const rt = createRuntime();
        const game = new rt.SlimeVolleyGame();
        const view = { hits: [], over: null, scores: [] };
        game.mode = 'multiplayer';
        game.mySlimeId = id;
        game.myTeam = id < teams[0] ? 0 : 1;
        game.network.isHost = id === 0;
        game.network.smoothedRtt = oneWayMs * 2 + jitterMs;
        game.network.endGame = () => {};
        game.lobby = { showGameOver() {} };
        game.sound = new Proxy({}, { get: (_o, key) => (key === 'playScore' ? team => view.scores.push(team) : () => {}) });
        game.renderer = new Proxy({
            app: { ticker: { add: (fn) => { view.tick = fn; }, remove() {} } },
            render: (state) => { view.state = JSON.parse(JSON.stringify(state)); },
            triggerSlimeBounce: (slime) => view.hits.push(slime),
            spawnCelebrationBurst: (team) => { view.over = team; },
        }, { get: (obj, key) => (key in obj ? obj[key] : () => {}) });
        game.physics.configure({ sets: 1, scorePerSet, deuce: false });
        game.physics.initSlimes(teams);
        for (const bot of bots) {
            game.physics.slimes[bot].isBot = true;
            game.botMap.set(bot, new rt.BotAI('hard', 100 + bot));
        }
        game._gameSeed = 77;
        game._hostId = 'P1';
        game._createRollback();
        game.startGameLoop();
        peers.push({ id, rt, game, view, paused: false, extraMs: 0 });
    }
    const host = peers[0];
    const guests = peers.slice(1);
    const send = (from, targets, reliable) => (data) => {
        const raw = JSON.stringify(data);
        for (const to of targets) {
            if (!reliable && random() < loss) continue;
            queue.push({ at: now + oneWayMs + from.extraMs + to.extraMs + random() * jitterMs, to, raw });
        }
    };
    for (const peer of peers) {
        const targets = peer === host ? guests : [host];
        peer.game.network.peerjs.broadcastRealtime = send(peer, targets, false);
        peer.game.network.peerjs.broadcast = send(peer, targets, true);
    }
    const frame = 1000 / 60;
    const step = () => {
        now += frame;
        for (const peer of peers) peer.rt.__now = now;
        queue.sort((a, b) => a.at - b.at);
        while (queue.length && queue[0].at <= now) {
            const packet = queue.shift();
            packet.to.game.network.handleMessage(JSON.parse(packet.raw));
        }
        for (const peer of peers) if (!peer.paused) peer.view.tick({ deltaMS: frame });
    };
    // 사람 조작: 공을 따라가다 가까우면 점프, 주기적으로 방향 전환
    const play = (i) => {
        for (const { id, game } of peers) {
            const me = game.physics.slimes[id];
            const ball = game.physics.ball;
            const wander = (i + id * 13) % 50 < 8;
            const right = wander ? (i + id) % 4 < 2 : ball.x + 8 > me.x + 4;
            const left = wander ? !right : ball.x + 8 < me.x - 4;
            game.keys = { ArrowLeft: left, ArrowRight: right, ArrowUp: Math.abs(ball.x - me.x) < 50 && ball.y > 250 };
        }
    };
    return { peers, host, guests, step, play };
}

// 두 기기가 모두 확정한 같은 틱의 상태 비교
function assertSameState(a, b, label) {
    const [x, y] = [a.game.rollback, b.game.rollback];
    const settled = s => Math.min(s.tick - 1, Math.min(...s.known) + 1);
    const tick = Math.min(settled(x), settled(y));
    assert.ok(tick > 60 && tick >= x.oldestState && tick >= y.oldestState, `${label}: comparable tick ${tick}`);
    const hash = s => s._hash(s.physics._statePool[s._stateIndex(tick)]);
    assert.equal(hash(x), hash(y), `${label}: state differs at tick ${tick}`);
}

test('slimevolley rollback: every peer computes the identical match under jitter and loss', () => {
    const cases = [
        { teams: [1, 1], oneWayMs: 15, jitterMs: 5 },
        { teams: [1, 1], oneWayMs: 80, jitterMs: 30, loss: 0.05 },
        { teams: [1, 1], oneWayMs: 130, jitterMs: 40, loss: 0.05 },
        { teams: [2, 2], bots: [3], oneWayMs: 50, jitterMs: 20, loss: 0.03 },
        { teams: [4, 4], oneWayMs: 40, jitterMs: 20, loss: 0.03 },
    ];
    let totalScores = 0;
    for (const config of cases) {
        const label = JSON.stringify(config);
        const match = createMatch(config);
        let syncs = 0;
        for (const guest of match.guests) {
            const original = guest.game.rollback.importSync;
            guest.game.rollback.importSync = function (...args) { syncs++; return original.apply(this, args); };
        }
        for (let i = 0; i < 1200; i++) {
            match.play(i);
            match.step();
            if (i % 100 === 99) match.guests.forEach(g => assertSameState(match.host, g, `${label} frame ${i}`));
        }
        assert.equal(syncs, 0, `${label}: recovery must not be needed in normal play`);
        for (const guest of match.guests) {
            const shared = Math.min(guest.view.scores.length, match.host.view.scores.length);
            totalScores += shared;
            assert.ok(Math.abs(guest.view.scores.length - match.host.view.scores.length) <= 1, label);
            assert.deepEqual(guest.view.scores.slice(0, shared), match.host.view.scores.slice(0, shared), label);
        }
    }
    assert.ok(totalScores > 0, 'at least one rally must finish');
});

test('slimevolley rollback: both screens show the same moment and never teleport', () => {
    for (const [oneWayMs, jitterMs, syncLimit] of [[15, 5, 24], [40, 5, 24], [80, 30, 120], [130, 40, 160]]) {
        const match = createMatch({ oneWayMs, jitterMs, loss: oneWayMs > 50 ? 0.05 : 0 });
        const apart = [];
        let prev = null;
        let maxOpponent = 0;
        let maxBall = 0;
        for (let i = 0; i < 2400; i++) {
            match.play(i);
            match.step();
            const a = match.host.view.state;
            const b = match.guests[0].view.state;
            const rally = a.phase === 'playing' && b.phase === 'playing';
            if (i > 120 && rally) apart.push(Math.hypot(a.ball.x - b.ball.x, a.ball.y - b.ball.y));
            if (i > 120 && prev && prev.phase === 'playing' && b.phase === 'playing') {
                maxOpponent = Math.max(maxOpponent, Math.hypot(b.slimes[0].x - prev.slimes[0].x, b.slimes[0].y - prev.slimes[0].y));
                maxBall = Math.max(maxBall, Math.hypot(b.ball.x - prev.ball.x, b.ball.y - prev.ball.y));
            }
            prev = b;
        }
        apart.sort((x, y) => x - y);
        const report = `${oneWayMs}ms: median ${apart[apart.length >> 1].toFixed(2)} p95 ${apart[Math.floor(apart.length * 0.95)].toFixed(2)} opponent ${maxOpponent.toFixed(1)} ball ${maxBall.toFixed(1)}`;
        if (process.env.REPORT) console.log(report);
        assert.ok(apart[Math.floor(apart.length * 0.95)] < syncLimit, report);
        assert.ok(maxOpponent < 32, report);
        assert.ok(maxBall < 50, report);
    }
});

test('slimevolley rollback: scores, hits and game over are reported once on both sides', () => {
    const match = createMatch({ oneWayMs: 70, jitterMs: 20, loss: 0.03, scorePerSet: 3 });
    for (let i = 0; i < 6000 && match.guests[0].view.over === null; i++) {
        match.play(i);
        match.step();
    }
    const { host, guests: [guest] } = match;
    assert.notEqual(host.view.over, null);
    assert.equal(guest.view.over, host.view.over);
    assert.deepEqual(guest.view.state.scores, host.view.state.scores);
    assert.equal(Math.max(...host.view.state.scores), 3);
});

test('slimevolley rollback: a frozen guest does not stop the match and recovers on return', () => {
    const match = createMatch({ teams: [2, 1], oneWayMs: 40, jitterMs: 10 });
    const run = (frames, from = 0) => { for (let i = from; i < from + frames; i++) { match.play(i); match.step(); } };
    run(200);
    const before = match.host.game.rollback.tick;
    match.guests[0].paused = true;
    run(900, 200);
    assert.ok(match.host.game.rollback.tick - before > 1700, 'host keeps running');
    assertSameState(match.host, match.guests[1], 'other guest');
    match.guests[0].paused = false;
    run(200, 1100);
    assertSameState(match.host, match.guests[0], 'returned guest');
    assert.ok(Math.abs(match.host.game.rollback.tick - match.guests[0].game.rollback.tick) < 12);
});

test('slimevolley rollback: a diverged guest is detected and repaired', () => {
    const match = createMatch({ oneWayMs: 40, jitterMs: 10 });
    for (let i = 0; i < 200; i++) { match.play(i); match.step(); }
    match.guests[0].game.physics.scores[0] += 5;
    for (let i = 200; i < 500; i++) { match.play(i); match.step(); }
    assertSameState(match.host, match.guests[0], 'repaired');
});

test('slimevolley rollback: a slow player only affects their own inputs', () => {
    const match = createMatch({ teams: [2, 1], oneWayMs: 20, jitterMs: 10 });
    match.guests[0].extraMs = 400;
    match.guests[0].game.network.smoothedRtt = 850;
    for (let i = 0; i < 900; i++) { match.play(i); match.step(); }
    assertSameState(match.host, match.guests[1], 'fast guest');
    assert.ok(match.host.game.rollback.tick > 1700);
    assertSameState(match.host, match.guests[0], 'slow guest');
});

test('slimevolley rollback: input lands after the same fixed delay for host and guest', () => {
    const match = createMatch({ oneWayMs: 20 });
    for (let i = 0; i < 90; i++) match.step();
    for (const peer of match.peers) {
        const startX = peer.game.physics.slimes[peer.id].x;
        const pressedAt = peer.game.rollback.tick;
        peer.game.keys = { ArrowLeft: true };
        while (peer.game.physics.slimes[peer.id].x === startX) match.step();
        const delay = peer.game.rollback.tick - pressedAt;
        assert.ok(delay >= 7 && delay <= 10, `peer ${peer.id} moved after ${delay} ticks`);
        peer.game.keys = {};
    }
});

test('slimevolley rollback: a new host resumes the confirmed match and others rejoin it', () => {
    const match = createMatch({ teams: [2, 1], oneWayMs: 40, jitterMs: 10 });
    for (let i = 0; i < 400; i++) { match.play(i); match.step(); }
    const [next, other] = match.guests;
    const session = next.game.rollback;
    const { t, state } = session.exportSync(true);
    for (const peer of [next, other]) {
        peer.game.physics.slimes[0].isBot = true;
        peer.game.botMap.set(0, new peer.rt.BotAI('normal', 1));
        peer.game._hostId = 'P2';
    }
    next.game.network.isHost = true;
    next.game.physics.loadFullState(state);
    next.game._createRollback(t);
    other.game._createRollback(other.game.rollback.tick);
    other.game.rollback.needsSync = true;
    match.host.paused = true;
    const queue = [];
    const wire = to => data => queue.push([to, JSON.stringify(data)]);
    for (const [from, to] of [[next, other], [other, next]]) {
        from.game.network.peerjs.broadcastRealtime = wire(to);
        from.game.network.peerjs.broadcast = wire(to);
    }
    for (let i = 400; i < 800; i++) {
        match.play(i);
        const batch = queue.splice(0);
        match.step();
        for (const [to, raw] of batch) to.game.network.handleMessage(JSON.parse(raw));
    }
    assert.ok(next.game.rollback.tick - t > 700, 'match continues');
    assertSameState(next, other, 'after migration');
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
