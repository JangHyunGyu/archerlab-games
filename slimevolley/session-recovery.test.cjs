const assert = require('node:assert/strict');
const { test } = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = file => fs.readFileSync(path.join(__dirname, file), 'utf8');
const tick = () => new Promise(resolve => setImmediate(resolve));

function fixture() {
  const handlers = new Map();
  const calls = [];
  const log = name => (...args) => { calls.push([name, ...args]); };
  const timers = [];
  const context = {
    window: { addEventListener() {} },
    document: { addEventListener() {}, getElementById: () => null },
    navigator: {}, console: { warn() {}, error() {}, log() {} },
    performance: { now: () => 0 },
    setInterval: fn => { timers.push(fn); return timers.length; }, clearInterval() {},
    setTimeout: fn => { context.pendingTimeout = fn; return 1; }, clearTimeout() {},
    CONFIG: { COURT_WIDTH: 800 }, BotAI: class {},
    RollbackSession: class { resolve() {} exportSync() { return { t: 0, state: {} }; } },
    PeerJSManager: { makeHostPeerId: (room, id) => `${room}-${id}` },
  };
  const source = read('js/main.js');
  vm.runInNewContext(`${source.slice(0, source.indexOf("window.addEventListener('DOMContentLoaded'"))}
globalThis.Game = SlimeVolleyGame; globalThis.svt = (_key, text) => text; globalThis.svtf = (_key, text) => text;`, context);
  const game = Object.create(context.Game.prototype);
  const network = {
    playerId: 'P2', isHost: false, connected: true, roomId: 'room', p2pReady: false,
    peerjs: { peer: {}, isPeerConnected: () => false },
    on(name, fn) { handlers.set(name, [...(handlers.get(name) || []), fn]); },
    off(name, fn) { handlers.set(name, (handlers.get(name) || []).filter(item => item !== fn)); },
    migrateP2P: async id => { calls.push(['migrateP2P', id]); },
    initP2P: async () => {}, endGame: log('endGame'), leaveRoom: log('leaveRoom'), disconnect: log('disconnect'),
  };
  const slimes = [{ id: 0, nickname: 'Host', isBot: false }, { id: 1, nickname: 'Me', isBot: false }];
  Object.assign(game, {
    network, mode: null, running: false, keys: {}, botMap: new Map(),
    physics: { slimes, servingTeam: 0, ball: {}, reset() {}, configure() {}, initSlimes() {}, getState: () => ({}), loadFullState() {} },
    renderer: { initialized: true, clearSlimes() {}, clearBall() {}, clearMessages() {}, setNetworkPing() {}, showMessage() {}, showNotice() {}, render: log('render'), app: { ticker: { add() {}, remove() {} } } },
    sound: { stopAll() {}, playCountdown() {} },
    lobby: {
      currentScreen: 'room-screen', updatePlayerList() {}, showError: log('showError'), setHost: log('setHost'), showRoomScreen: log('showRoomScreen'),
      showScreen(name) { this.currentScreen = name; calls.push(['showScreen', name]); },
    },
  });
  game.setupNetworkHandlers();
  const emit = (name, msg) => Promise.all((handlers.get(name) || []).map(fn => fn(msg)));
  const named = name => calls.filter(([call]) => call === name);
  return { game, network, context, handlers, timers, calls, named, emit };
}
const me = { id: 'P2', isHost: true };
const hostLeft = { playerId: 'P1', slotIndex: 0, newHostId: 'P2', players: [me] };
const start = { myTeam: 1, mySlotIndex: 1, teamSizes: [1, 1], players: [{ id: 'P1', isHost: true, slotIndex: 0 }, { id: 'P2', slotIndex: 1 }] };

test('slimevolley: a guest on the result screen takes over when the host leaves', async () => {
  const f = fixture();
  f.game.mode = 'multiplayer';
  f.game.lobby.currentScreen = 'game-over';
  await f.emit('playerLeft', hostLeft);
  assert.equal(f.network.isHost, true);
  assert.deepEqual(f.named('setHost'), [['setHost', true]]);
  assert.deepEqual(f.named('migrateP2P'), [['migrateP2P', 'P2']]);
});

test('slimevolley: a leave during the countdown moves the host role and adds a bot', async () => {
  const f = fixture();
  f.game.mode = 'multiplayer';
  f.game.lobby.currentScreen = 'game-screen';
  await f.emit('playerLeft', hostLeft);
  assert.equal(f.network.isHost, true);
  assert.equal(f.game.physics.slimes[0].isBot, true);
  assert.equal(f.game.botMap.has(0), true);
});

test('slimevolley: a failed reconnect to the new host keeps playing with bots', async () => {
  const f = fixture();
  Object.assign(f.game, { mode: 'multiplayer', running: true, mySlimeId: 1, rollback: { resolve() {}, exportSync: () => ({ t: 7, state: {} }) } });
  f.game.lobby.currentScreen = 'game-screen';
  f.game.physics.slimes.push({ id: 2, nickname: 'Third', isBot: false });
  let options;
  f.context.RollbackSession = class { constructor(value) { options = value; } };
  f.network.migrateP2P = async () => { throw new Error('PeerJS connect timeout'); };
  await f.emit('playerLeft', { ...hostLeft, newHostId: 'P3' });
  assert.equal(options.authority, true);
  assert.equal(options.startTick, 7);
  assert.equal(f.game._migrating, false);
  assert.deepEqual(f.game.physics.slimes.map(s => s.isBot), [true, false, true]);
  assert.deepEqual([...f.game.botMap.keys()], [0, 2]);
  // 릴레이의 실제 방장은 따로 있으므로 방장 권한이나 종료 통보를 보내지 않음
  assert.equal(f.network.isHost, false);
  f.game.handlePhysicsResult = result => { f.calls.push(['result', result.type]); };
  f.game._handleConfirmedResult({ type: 'gameOver', winner: 1 });
  assert.equal(f.named('endGame').length, 0);
  assert.deepEqual(f.named('result'), [['result', 'gameOver']]);
  f.game.backToLobby({ keepConnection: true });
  assert.equal(f.game._playingAlone, false);
});

test('slimevolley: a leave while waiting for P2P starts the match with a bot', async () => {
  const f = fixture();
  const starting = f.emit('gameStart', start);
  await tick();
  assert.equal(f.timers.length, 0);
  await f.emit('playerLeft', hostLeft);
  await starting;
  assert.equal(f.timers.length, 1);
  assert.equal(f.named('showError').length, 0);
  assert.equal(f.handlers.get('playerLeft').length, 1);
});

for (const isHost of [true, false]) test(`slimevolley: a P2P timeout ${isHost ? 'reopens the room' : 'leaves room state to the host'}`, async () => {
  const f = fixture();
  f.network.isHost = isHost;
  f.network.playerId = isHost ? 'P1' : 'P2';
  const starting = f.emit('gameStart', start);
  await tick();
  f.context.pendingTimeout();
  await starting;
  assert.equal(f.named('endGame').length, isHost ? 1 : 0);
  assert.equal(f.game.lobby.currentScreen, 'room-screen');
});

test('slimevolley: leaving a waiting room disconnects unless the caller keeps the connection', () => {
  const f = fixture();
  f.game.backToLobby({ keepConnection: true });
  assert.equal(f.named('leaveRoom').length, 0);
  f.game.backToLobby();
  assert.equal(f.named('leaveRoom').length, 1);
  assert.equal(f.named('disconnect').length, 1);
});

test('slimevolley: a hostless room is never shown', async () => {
  const f = fixture();
  await f.emit('joined', { roomId: 'room', players: [{ id: 'P2', isHost: false }] });
  assert.equal(f.named('showRoomScreen').length, 0);
});

test('slimevolley: practice waits behind the rotate overlay, multiplayer does not', () => {
  const f = fixture();
  let frame;
  f.game.renderer.app.ticker.add = fn => { frame = fn; };
  let updates = 0;
  f.game.update = () => { updates++; };
  f.game._saveInterpState = () => {};
  f.game._rotateQuery = { matches: true };
  f.game.mode = 'practice';
  f.game.startCountdown();
  for (let i = 0; i < 6; i++) f.timers[0]();
  assert.equal(f.game.running, false);
  f.game._rotateQuery.matches = false;
  for (let i = 0; i < 4; i++) f.timers[0]();
  assert.equal(f.game.running, true);
  f.game._rotateQuery.matches = true;
  frame({ deltaMS: 16 });
  assert.equal(updates, 0);
  f.game.mode = 'multiplayer';
  let rollbackFrames = 0;
  f.game.rollback = {};
  f.game._runRollbackFrame = () => { rollbackFrames++; };
  frame({ deltaMS: 16 });
  assert.equal(rollbackFrames, 1);
  const css = read('css/style.css').replace(/\s+/g, ' ');
  const query = read('js/main.js').match(/matchMedia\('([^']+)'\)/)[1];
  assert.ok(css.includes(`@media ${query} { body[data-screen="game-screen"] #rotate-overlay`));
});

test('slimevolley: joining a room without a host leaves it and keeps the lobby', async () => {
  const context = { window: {}, document: {}, localStorage: {} };
  vm.runInNewContext(`${read('js/lobby.js')}\nglobalThis.Lobby = LobbyManager;`, context);
  const lobby = Object.create(context.Lobby.prototype);
  const calls = [];
  let players = [{ id: 'BOT1', isHost: false }, { id: 'P2', isHost: false }];
  lobby.game = { network: { disconnect: () => calls.push('disconnect'), leaveRoom: () => calls.push('leaveRoom'), joinRoom: async () => ({ players }) } };
  lobby.showError = () => calls.push('error');
  lobby.stopRoomListRefresh = () => calls.push('stopPolling');
  await lobby.doJoinRoom('room');
  assert.deepEqual(calls, ['disconnect', 'leaveRoom', 'disconnect', 'error']);
  calls.length = 0;
  players = [{ id: 'P1', isHost: true }];
  await lobby.doJoinRoom('room');
  assert.deepEqual(calls, ['disconnect', 'stopPolling']);
});

test('slimevolley: room list polling stops on header back, and rooms work from the keyboard', () => {
  const lobby = read('js/lobby.js');
  assert.match(lobby, /this\.stopRoomListRefresh\(\);\s*this\.showScreen\('main-menu'\);\s*\}\);\s*\/\/ Main menu/);
  assert.match(lobby, /item\.tabIndex = 0;/);
  assert.match(lobby, /e\.key !== 'Enter' && e\.key !== ' '/);
  assert.match(lobby, /item\.focus\(\{ preventScroll: true \}\)/);
});

test('slimevolley: header back from game-over disconnects the multiplayer room before returning home', () => {
  const listeners = new Map();
  const calls = [];
  const makeEl = id => ({
    id, value: '', style: {}, dataset: {}, classList: { add() {}, remove() {} },
    addEventListener(type, fn) { listeners.set(`${id}:${type}`, fn); },
    focus() {},
  });
  const context = {
    window: { addEventListener() {} },
    document: {
      body: { dataset: {} },
      getElementById: id => makeEl(id),
      querySelectorAll: () => [],
    },
    localStorage: { getItem: () => '', setItem() {} },
  };
  vm.runInNewContext(`${read('js/lobby.js')}\nglobalThis.Lobby = LobbyManager;`, context);
  const game = {
    sound: { playUI: () => {} },
    backToLobby: opts => calls.push(['backToLobby', opts]),
  };
  const lobby = new context.Lobby(game);
  lobby.currentScreen = 'game-over';
  lobby.showScreen = name => { lobby.currentScreen = name; calls.push(['showScreen', name]); };
  listeners.get('header-back:click')({ preventDefault() {} });
  assert.deepEqual(calls, [['backToLobby', undefined], ['showScreen', 'main-menu']]);
});
