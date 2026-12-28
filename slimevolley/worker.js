// Archerlab Game Relay Server - Cloudflare Worker + Durable Objects
// 범용 WebSocket 방 관리/릴레이 서버 (모든 게임 공용)

const CORS_HEADERS = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Upgrade',
};

// 빈 방에 다시 들어온 사람에게 방장을 돌려주는 게임. 입장자를 항상 손님으로
// 처리하는 클라이언트(slimevolley)는 제외
const REHOST_GAMES = new Set(['workchat']);
const CHAT_MAX_LENGTH = 500;
const CHAT_MSG_ID_MAX_LENGTH = 32;

const ALLOWED_GAMES = new Set([
    'slimevolley', 'workchat', 'gomoku', 'chess', 'yacht', 'uno', 'draw', 'quiz', 'word', 'cat-tower', 'blockpang', 'jelly-pang-2048',
]);
const ALLOWED_ACTIONS = new Set(['create', 'join']);
const MAX_ROOM_PLAYERS = 8;
const MAX_WS_MSG_BYTES = 16384;

function isValidGameId(game) {
    return typeof game === 'string' && /^[a-z0-9_-]{2,40}$/i.test(game);
}

function sanitizeMetadata(raw) {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
    const out = {};
    let count = 0;
    for (const [k, v] of Object.entries(raw)) {
        if (count >= 16) break;
        if (!/^[a-zA-Z0-9_-]{1,32}$/.test(k)) continue;
        if (typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v))) {
            out[k] = v;
            count += 1;
        } else if (typeof v === 'string') {
            out[k] = v.slice(0, 120);
            count += 1;
        }
    }
    return out;
}

function generateRoomId() {
    const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
    const bytes = new Uint8Array(8);
    crypto.getRandomValues(bytes);
    let id = '';
    for (let i = 0; i < 8; i++) {
        id += chars[bytes[i] % chars.length];
    }
    return id;
}

// --- Worker Entry ---
export default {
    async fetch(request, env, ctx) {
        if (request.method === 'OPTIONS') {
            return new Response(null, { status: 204, headers: CORS_HEADERS });
        }

        const url = new URL(request.url);
        const path = url.pathname;
        try {

        // Health check + 디버그 정보
        if (path === '/' || path === '/health') {
            return new Response(JSON.stringify({
                service: 'archerlab-game-relay',
                version: '2.1.0',
                status: 'ok',
                edgeColo: request.cf?.colo || 'unknown',
                continent: request.cf?.continent || 'unknown',
                country: request.cf?.country || 'unknown',
            }), {
                headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
            });
        }

        // 방 목록 API
        if (path === '/api/rooms') {
            const game = url.searchParams.get('game');
            if (!isValidGameId(game)) {
                return new Response(JSON.stringify({ error: 'invalid game parameter' }), {
                    status: 400,
                    headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
                });
            }
            const lobbyId = env.GAME_LOBBY.idFromName(`lobby_v2:${game}`);
            const continent = request.cf?.continent;
            const hintMap = { AS: 'apac', OC: 'apac', NA: 'wnam', SA: 'sam', EU: 'weur', AF: 'weur' };
            const lobby = env.GAME_LOBBY.get(lobbyId, { locationHint: hintMap[continent] || 'apac' });
            const res = await lobby.fetch(new Request(`http://internal/list?game=${encodeURIComponent(game)}`));
            const data = await res.json();
            return new Response(JSON.stringify(data), {
                headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
            });
        }

        // WebSocket endpoint
        if (path === '/ws') {
            const upgradeHeader = request.headers.get('Upgrade');
            if (!upgradeHeader || upgradeHeader.toLowerCase() !== 'websocket') {
                return new Response('Expected WebSocket', { status: 426 });
            }

            const game = url.searchParams.get('game');
            if (!isValidGameId(game)) {
                return new Response(JSON.stringify({ error: 'invalid game parameter' }), {
                    status: 400,
                    headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
                });
            }

            const action = url.searchParams.get('action') || 'join';
            if (!ALLOWED_ACTIONS.has(action)) {
                return new Response(JSON.stringify({ error: 'invalid action' }), {
                    status: 400,
                    headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
                });
            }
            const name = String(url.searchParams.get('name') || 'Player').slice(0, 24);
            const password = String(url.searchParams.get('password') || '').slice(0, 64);
            let roomId = url.searchParams.get('room');

            if (action === 'create') {
                roomId = generateRoomId();
            } else if (!roomId || !/^[a-z0-9_-]{3,32}$/i.test(roomId)) {
                return new Response(JSON.stringify({ error: 'invalid room id' }), {
                    status: 400,
                    headers: { 'Content-Type': 'application/json', ...CORS_HEADERS },
                });
            }

            const doId = env.GAME_ROOM.idFromName(`${game}:${roomId}`);
            // 접속자 대륙 기반 DO 리전 힌트 (첫 생성 시에만 적용)
            const continent = request.cf?.continent;
            const hintMap = { AS: 'apac', OC: 'apac', NA: 'wnam', SA: 'sam', EU: 'weur', AF: 'weur' };
            const hint = hintMap[continent] || 'apac';
            const room = env.GAME_ROOM.get(doId, { locationHint: hint });

            const newUrl = new URL(request.url);
            newUrl.searchParams.set('game', game);
            newUrl.searchParams.set('room', roomId);
            newUrl.searchParams.set('action', action || 'join');
            newUrl.searchParams.set('name', name);
            newUrl.searchParams.set('password', password);

            return room.fetch(new Request(newUrl.toString(), request));
        }

        return new Response('Not Found', { status: 404 });
        } catch (e) {
            const logPromise = logErrorToD1(env, 'slimevolley-server', e.message || String(e), e.stack || '', url?.pathname || '', 'slimevolley.worker.fetch');
            if (ctx?.waitUntil) ctx.waitUntil(logPromise);
            else await logPromise;
            return new Response(JSON.stringify({ error: 'Internal Server Error' }), { status: 500, headers: { 'Content-Type': 'application/json', ...CORS_HEADERS } });
        }
    },
};

async function logErrorToD1(env, appId, message, stack, url, source) {
    const payload = {
        appId,
        message: (message || '').substring(0, 500),
        stack: (stack || '').substring(0, 4000),
        url: (url || '').substring(0, 500),
        source: (source || 'slimevolley.worker').substring(0, 500),
        errorType: 'WORKER_ERROR',
        errorClass: 'server',
    };

    try {
        if (env?.DB) {
            await env.DB.prepare(`
                INSERT INTO error_logs (
                    app_id, user_id, message, stack, url, source, error_type, error_class
                ) VALUES (?, '', ?, ?, ?, ?, ?, ?)
            `).bind(
                payload.appId,
                payload.message,
                payload.stack,
                payload.url,
                payload.source,
                payload.errorType,
                payload.errorClass
            ).run();
            return true;
        }
    } catch (_) {
        // Fall back to the central ingestion endpoint.
    }

    try {
        const response = await fetch('https://chatbot-api.yama5993.workers.dev/error-logs', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
        });
        return response.ok;
    } catch (_) {
        return false;
    }
}

// --- Durable Object: GameLobby (방 목록 관리) ---
export class GameLobby {
    constructor(state, env) {
        this.state = state;
        this.env = env;
        this.rooms = null; // lazy loaded from storage
    }

    async loadRooms() {
        if (this.rooms) return;
        this.rooms = new Map(Object.entries((await this.state.storage.get('rooms')) || {}));
    }

    async saveRooms() {
        await this.state.storage.put('rooms', Object.fromEntries(this.rooms));
    }

    async fetch(request) {
        await this.loadRooms();
        const url = new URL(request.url);
        const path = url.pathname;

        if (path === '/list') {
            const now = Date.now();
            let changed = false;
            for (const [id, info] of this.rooms) {
                if (now - info.updatedAt > 5 * 60 * 1000) {
                    this.rooms.delete(id);
                    changed = true;
                }
            }
            if (changed) await this.saveRooms();
            const rooms = [];
            for (const [id, info] of this.rooms) {
                rooms.push({ ...info, roomId: id });
            }
            return new Response(JSON.stringify({ rooms }));
        }

        if (path === '/register') {
            const data = await request.json();
            this.rooms.set(data.roomId, {
                game: data.game,
                hostName: data.hostName,
                playerCount: data.playerCount || 1,
                gameStarted: false,
                metadata: data.metadata || {},
                updatedAt: Date.now(),
            });
            await this.saveRooms();
            return new Response('ok');
        }

        if (path === '/update') {
            const data = await request.json();
            const room = this.rooms.get(data.roomId);
            if (room) {
                if (data.playerCount !== undefined) room.playerCount = data.playerCount;
                if (data.gameStarted !== undefined) room.gameStarted = data.gameStarted;
                if (data.metadata) Object.assign(room.metadata, data.metadata);
                room.updatedAt = Date.now();
                await this.saveRooms();
            }
            return new Response('ok');
        }

        if (path === '/unregister') {
            const data = await request.json();
            this.rooms.delete(data.roomId);
            await this.saveRooms();
            return new Response('ok');
        }

        return new Response('Not Found', { status: 404 });
    }
}

// --- Durable Object: GameRoom (범용) ---
export class GameRoom {
    constructor(state, env) {
        this.state = state;
        this.env = env;
        this.sessions = new Map();
        this.game = null;
        this.roomId = null;
        this.hostId = null;
        this.players = [];
        this.gameStarted = false;
        this.nextPlayerId = 1;
        this.metadata = {};
        this.password = null; // 비밀방 비밀번호 (null = 공개방)
        this.lastLobbyHeartbeat = 0; // 로비 하트비트 타임스탬프
    }

    async fetch(request) {
        const url = new URL(request.url);
        const action = url.searchParams.get('action');
        const name = url.searchParams.get('name');
        const roomId = url.searchParams.get('room');
        const game = url.searchParams.get('game');
        const password = url.searchParams.get('password') || '';

        if (!this.roomId) {
            this.roomId = roomId;
            this.game = game;
        }

        // 방 생성 시 비밀번호 설정
        if (action === 'create' && password) {
            this.password = password;
        }

        // 입장 시 비밀번호 및 인원 검증
        if (action !== 'create') {
            if (this.gameStarted) {
                return new Response(JSON.stringify({ error: 'Game already in progress' }), {
                    status: 403,
                    headers: { 'Content-Type': 'application/json' },
                });
            }
            if (this.players.filter(p => !p.isBot).length >= MAX_ROOM_PLAYERS) {
                return new Response(JSON.stringify({ error: 'Room is full' }), {
                    status: 403,
                    headers: { 'Content-Type': 'application/json' },
                });
            }
            if (this.password && password !== this.password) {
                // 비밀번호 틀림 - WebSocket 대신 에러 응답
                // WebSocket은 HTTP 에러로 거부할 수 없으므로 연결 후 에러 메시지 전송
                const pair = new WebSocketPair();
                const [client, server] = Object.values(pair);
                server.accept();
                server.send(JSON.stringify({ type: 'error', message: 'Wrong password' }));
                server.close(4001, 'Wrong password');
                return new Response(null, { status: 101, webSocket: client });
            }
        }

        const pair = new WebSocketPair();
        const [client, server] = Object.values(pair);

        const playerId = 'P' + (this.nextPlayerId++);
        const isCreator = action === 'create';
        // 만들어진 적 있는 방(hostId 존재)이 비었을 때만 승계. 로비처럼 만든 적 없는 방은 방장 없음 유지
        const isRehost = !isCreator
            && this.hostId !== null
            && REHOST_GAMES.has(this.game)
            && !this.players.some(p => !p.isBot);
        const isHost = isCreator || isRehost;

        if (isHost) {
            this.hostId = playerId;
        }

        const teamACnt = this.players.filter(p => p.team === 0).length;
        const teamBCnt = this.players.filter(p => p.team === 1).length;
        const team = teamACnt <= teamBCnt ? 0 : 1;

        const playerData = {
            id: playerId,
            name: name.slice(0, 12),
            team,
            ready: isHost,
            isBot: false,
            isHost,
            slotIndex: this.nextPlayerId - 1,
        };

        this.sessions.set(server, playerData);
        this.players.push(playerData);

        server.accept();

        this.sendTo(server, {
            type: isCreator ? 'roomCreated' : 'joined',
            game: this.game,
            roomId: this.roomId,
            playerId,
            players: this.getPlayerList(),
            metadata: this.metadata,
        });

        if (!isCreator) {
            this.broadcast({
                type: 'playerJoined',
                player: this.sanitizePlayer(playerData),
                players: this.getPlayerList(),
            }, server);
        }

        // 로비에 방 정보 업데이트
        this.lastLobbyHeartbeat = Date.now();
        if (isHost) {
            await this.notifyLobby('register', {
                roomId: this.roomId,
                game: this.game,
                hostName: playerData.name,
                playerCount: this.players.filter(p => !p.isBot).length,
                metadata: { ...this.metadata, password: !!this.password },
            });
        } else {
            await this.notifyLobby('update', {
                roomId: this.roomId,
                playerCount: this.players.filter(p => !p.isBot).length,
            });
        }

        let msgCount = 0;
        let msgWindowStart = Date.now();
        server.addEventListener('message', (event) => {
            try {
                const rawData = typeof event.data === 'string' ? event.data : '';
                if (!rawData || rawData.length > MAX_WS_MSG_BYTES) return;
                const now = Date.now();
                if (now - msgWindowStart > 1000) {
                    msgWindowStart = now;
                    msgCount = 0;
                }
                msgCount += 1;
                if (msgCount > 120) return;
                const msg = JSON.parse(rawData);
                if (!msg || typeof msg !== 'object') return;
                this.handleMessage(server, playerData, msg);
            } catch (e) {
                if (e instanceof SyntaxError) return;
                console.error('Message error:', e);
                this.queueError('slimevolley.room.message', e);
            }
        });

        server.addEventListener('close', () => {
            try {
                this.handleDisconnect(server, playerData);
            } catch (e) {
                this.queueError('slimevolley.room.close', e);
            }
        });

        server.addEventListener('error', () => {
            try {
                this.handleDisconnect(server, playerData);
            } catch (e) {
                this.queueError('slimevolley.room.socket-error', e);
            }
        });

        return new Response(null, { status: 101, webSocket: client });
    }

    async notifyLobby(action, data) {
        try {
            const lobbyId = this.env.GAME_LOBBY.idFromName(`lobby_v2:${this.game}`);
            const lobby = this.env.GAME_LOBBY.get(lobbyId);
            await lobby.fetch(new Request(`http://internal/${action}`, {
                method: 'POST',
                body: JSON.stringify(data),
            }));
        } catch (e) {
            console.error('Lobby notify error:', e);
            this.queueError('slimevolley.room.notify-lobby', e);
        }
    }

    queueError(source, error) {
        const promise = logErrorToD1(
            this.env,
            'slimevolley-server',
            error?.message || String(error),
            error?.stack || '',
            this.roomId || '',
            source
        );
        if (this.state?.waitUntil) this.state.waitUntil(promise);
        else promise.catch(() => {});
    }

    handleMessage(ws, player, msg) {
        switch (msg.type) {
            case 'setTeam':
                if (msg.team === 0 || msg.team === 1) {
                    const targetTeamCount = this.players.filter(
                        p => p.team === msg.team && p.id !== player.id
                    ).length;
                    if (targetTeamCount < 4) {
                        player.team = msg.team;
                        this.broadcastRoomState();
                    } else {
                        this.sendTo(ws, {
                            type: 'error',
                            message: 'Team is full (max 4 players per team).',
                        });
                    }
                }
                break;

            case 'setReady':
                player.ready = !!msg.ready;
                this.broadcast({
                    type: 'playerReady',
                    playerId: player.id,
                    ready: player.ready,
                    players: this.getPlayerList(),
                });
                break;

            case 'startGame':
                if (player.id === this.hostId && this.canStart()) {
                    this.startGame(msg);
                }
                break;

            case 'gameEnded':
                if (player.id === this.hostId && this.gameStarted) {
                    this.gameStarted = false;
                    for (const p of this.players) {
                        if (!p.isHost && !p.isBot) {
                            p.ready = false;
                        }
                    }
                    this.broadcastRoomState();
                    this.notifyLobby('update', {
                        roomId: this.roomId,
                        gameStarted: false,
                    });
                }
                break;

            case 'frameInput':
                // Rollback netcode: broadcast frame input to all other players
                this.broadcast({ ...msg, slotIndex: player.slotIndex }, ws);
                break;

            case 'input':
                // Lockstep: 모든 플레이어에게 입력 브로드캐스트
                this.broadcast({ ...msg, slotIndex: player.slotIndex }, ws);
                break;

            case 'gameState':
                if (player.id === this.hostId) {
                    this.broadcast(msg, ws);
                }
                break;

            case 'gameEvent':
                if (player.id === this.hostId) {
                    this.broadcast(msg, ws);
                }
                break;

            case 'setMetadata':
                if (player.id === this.hostId && msg.metadata) {
                    Object.assign(this.metadata, sanitizeMetadata(msg.metadata));
                    this.broadcastRoomState();
                    this.notifyLobby('update', {
                        roomId: this.roomId,
                        metadata: this.metadata,
                    });
                }
                break;

            case 'addBot':
                if (player.id === this.hostId) {
                    this.addBot(msg.team, msg.name);
                }
                break;

            case 'removeBot':
                if (player.id === this.hostId) {
                    this.removeBot(msg.botId, msg.team);
                }
                break;

            case 'kick':
                if (player.id === this.hostId && msg.targetId) {
                    for (const [targetWs, targetData] of this.sessions) {
                        if (targetData.id === msg.targetId && !targetData.isHost) {
                            this.sendTo(targetWs, { type: 'kicked' });
                            this.handleDisconnect(targetWs, targetData);
                            targetWs.close(1000, 'kicked');
                            break;
                        }
                    }
                }
                break;

            case 'hostTransfer':
                if (player.id === this.hostId && msg.targetId && msg.targetId !== player.id) {
                    this.transferHost(ws, player, msg.targetId);
                }
                break;

            case 'reaction':
            case 'typing':
                this.broadcast({ ...msg, playerId: player.id }, ws);
                break;

            case 'leaveRoom':
                this.handleDisconnect(ws, player);
                ws.close(1000, 'left');
                break;

            case 'ping':
                this.sendTo(ws, { type: 'pong', t: msg.t });
                // 로비 하트비트: 2분마다 로비에 방 정보 갱신 (5분 만료 방지)
                const now = Date.now();
                if (now - this.lastLobbyHeartbeat > 2 * 60 * 1000) {
                    this.lastLobbyHeartbeat = now;
                    this.notifyLobby('update', {
                        roomId: this.roomId,
                        playerCount: this.players.filter(p => !p.isBot).length,
                    });
                }
                break;

            case 'reportPing':
                player.ping = Math.min(Math.max(Math.round(msg.ping || 0), 0), 9999);
                this.broadcastPings();
                break;

            case 'rtcSignal':
                // WebRTC signaling relay: forward to specific target peer
                if (msg.targetId) {
                    for (const [targetWs, targetData] of this.sessions) {
                        if (targetData.id === msg.targetId) {
                            this.sendTo(targetWs, {
                                type: 'rtcSignal',
                                fromId: player.id,
                                signal: msg.signal,
                            });
                            break;
                        }
                    }
                }
                break;

            case 'chat': {
                const chat = {
                    type: 'chat',
                    playerId: player.id,
                    name: player.name,
                    message: String(msg.message || '').slice(0, CHAT_MAX_LENGTH),
                };
                if (typeof msg.msgId === 'string' && msg.msgId && msg.msgId.length <= CHAT_MSG_ID_MAX_LENGTH) {
                    chat.msgId = msg.msgId;
                }
                this.broadcast(chat);
                break;
            }

            default:
                if (player.id !== this.hostId) {
                    const hostWs = this.getHostWs();
                    if (hostWs) {
                        this.sendTo(hostWs, { ...msg, _from: player.id });
                    }
                } else {
                    this.broadcast(msg, ws);
                }
                break;
        }
    }

    // 방장이 고른 접속자에게 권한 이전 후 전체에 알림. 대상이 없으면 변경 없음
    transferHost(ws, player, targetId) {
        const target = this.players.find(p => p.id === targetId && !p.isBot);
        if (!target) return;
        player.isHost = false;
        target.isHost = true;
        target.ready = true;
        this.hostId = target.id;
        this.broadcast({ type: 'hostTransfer', targetId: target.id }, ws);
        this.broadcastRoomState();
    }

    async handleDisconnect(ws, player) {
        // 중복 호출 방지
        if (!this.sessions.has(ws) && !this.players.find(p => p.id === player.id)) return;

        this.sessions.delete(ws);
        this.players = this.players.filter(p => p.id !== player.id);

        if (player.id === this.hostId) {
            const remaining = this.players.filter(p => !p.isBot);
            if (remaining.length > 0) {
                const newHost = remaining[0];
                this.hostId = newHost.id;
                newHost.isHost = true;
                newHost.ready = true;
            }
        }

        this.broadcast({
            type: 'playerLeft',
            playerId: player.id,
            slotIndex: player.slotIndex,
            newHostId: this.hostId,
            players: this.getPlayerList(),
        });

        const humanCount = this.players.filter(p => !p.isBot).length;
        if (humanCount === 0) {
            this.gameStarted = false;
            await this.notifyLobby('unregister', { roomId: this.roomId });
        } else {
            await this.notifyLobby('update', {
                roomId: this.roomId,
                playerCount: humanCount,
            });
        }
    }

    startGame(msg) {
        this.gameStarted = true;

        let slotIdx = 0;
        for (const p of this.players.filter(pp => pp.team === 0)) {
            p.slotIndex = slotIdx++;
        }
        for (const p of this.players.filter(pp => pp.team === 1)) {
            p.slotIndex = slotIdx++;
        }

        const teamSizes = [
            this.players.filter(p => p.team === 0).length,
            this.players.filter(p => p.team === 1).length,
        ];

        for (const [ws, pData] of this.sessions) {
            this.sendTo(ws, {
                type: 'gameStart',
                game: this.game,
                teamSizes,
                myTeam: pData.team,
                mySlotIndex: pData.slotIndex,
                players: this.getPlayerList(),
                metadata: this.metadata,
                config: msg.config || null,
            });
        }

        this.notifyLobby('update', {
            roomId: this.roomId,
            gameStarted: true,
        });
    }

    canStart() {
        if (this.players.length < 2) return false;
        const teamACount = this.players.filter(p => p.team === 0).length;
        const teamBCount = this.players.filter(p => p.team === 1).length;
        if (teamACount === 0 || teamBCount === 0) return false;
        const nonHostHumans = this.players.filter(p => !p.isHost && !p.isBot);
        return nonHostHumans.every(p => p.ready);
    }

    addBot(team, name) {
        const targetTeam = team ?? (
            this.players.filter(p => p.team === 0).length <= this.players.filter(p => p.team === 1).length ? 0 : 1
        );
        if (this.players.filter(p => p.team === targetTeam).length >= 4) return;

        const botData = {
            id: 'BOT' + (this.nextPlayerId++),
            name: name || ('Bot ' + this.players.filter(p => p.isBot).length),
            team: targetTeam,
            ready: true,
            isBot: true,
            isHost: false,
            slotIndex: -1,
        };
        this.players.push(botData);
        this.broadcastRoomState();
    }

    removeBot(botId, team) {
        let idx;
        if (botId) {
            idx = this.players.findIndex(p => p.id === botId);
        } else {
            idx = this.players.findIndex(p => p.isBot && (team === undefined || p.team === team));
        }
        if (idx !== -1 && this.players[idx].isBot) {
            this.players.splice(idx, 1);
            this.broadcastRoomState();
        }
    }

    getHostWs() {
        for (const [ws, data] of this.sessions) {
            if (data.id === this.hostId) return ws;
        }
        return null;
    }

    broadcastRoomState() {
        this.broadcast({
            type: 'roomState',
            game: this.game,
            players: this.getPlayerList(),
            metadata: this.metadata,
        });
    }

    getPlayerList() {
        return this.players.map(p => this.sanitizePlayer(p));
    }

    broadcastPings() {
        const pings = {};
        for (const p of this.players) {
            if (!p.isBot) {
                pings[p.id] = p.ping || 0;
            }
        }
        this.broadcast({ type: 'pingUpdate', pings });
    }

    sanitizePlayer(p) {
        return {
            id: p.id,
            name: p.name,
            team: p.team,
            ready: p.ready,
            isBot: p.isBot,
            isHost: p.isHost,
            slotIndex: p.slotIndex,
            ping: p.ping || 0,
        };
    }

    sendTo(ws, data) {
        try { ws.send(JSON.stringify(data)); } catch (e) {}
    }

    broadcast(data, excludeWs) {
        const msg = JSON.stringify(data);
        for (const [ws] of this.sessions) {
            if (ws !== excludeWs) {
                try { ws.send(msg); } catch (e) {}
            }
        }
    }
}
