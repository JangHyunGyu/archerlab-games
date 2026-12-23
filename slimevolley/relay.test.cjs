// 릴레이는 slimevolley와 chat이 함께 사용. 두 클라이언트의 기존 동작과 추가 동작 확인
const assert = require('node:assert/strict');
const { test } = require('node:test');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

class Socket {
  constructor() { this.sent = []; this.listeners = {}; }
  accept() {}
  send(raw) { this.sent.push(JSON.parse(raw)); }
  close() { this.closed = true; }
  addEventListener(name, fn) { this.listeners[name] = fn; }
  say(message) { this.listeners.message({ data: JSON.stringify(message) }); }
  of(type) { return this.sent.filter(message => message.type === type); }
}

async function makeRoom(game, roomId = 'room1') {
  const { GameRoom } = await import(pathToFileURL(path.join(__dirname, 'worker.js')).href);
  const lobby = [];
  const room = new GameRoom({}, {
    GAME_LOBBY: {
      idFromName: () => 'lobby',
      get: () => ({ fetch: async request => { lobby.push([new URL(request.url).pathname, await request.json()]); return new Response('ok'); } }),
    },
  });
  const RealResponse = globalThis.Response;
  const connect = async (action, name, password = '') => {
    const server = new Socket();
    globalThis.WebSocketPair = class { constructor() { this[0] = {}; this[1] = server; } };
    // Node Response는 101 상태를 허용하지 않아 연결 중에만 대체
    globalThis.Response = class { constructor(body, init) { return init?.status === 101 ? init : new RealResponse(body, init); } };
    try {
      const query = new URLSearchParams({ action, name, password, room: roomId, game });
      await room.fetch(new Request(`http://internal/ws?${query}`));
    } finally {
      globalThis.Response = RealResponse;
      delete globalThis.WebSocketPair;
    }
    server.id = server.sent[0]?.playerId;
    return server;
  };
  return { room, lobby, connect };
}

test('relay: chat keeps its base fields, allows 500 characters and passes only short string msgIds', async () => {
  const { connect } = await makeRoom('workchat');
  const host = await connect('create', 'Alice');
  const guest = await connect('join', 'Bobby');
  guest.say({ type: 'chat', message: 'a'.repeat(600), msgId: 'm1' });
  assert.deepEqual(host.of('chat')[0], { type: 'chat', playerId: guest.id, name: 'Bobby', message: 'a'.repeat(500), msgId: 'm1' });
  assert.equal(guest.of('chat').length, 1);
  for (const msgId of [undefined, '', 7, {}, 'x'.repeat(33)]) guest.say({ type: 'chat', message: 'b', msgId });
  assert.ok(host.of('chat').slice(1).every(message => !('msgId' in message)));
});

test('relay: guest reactions and typing reach everyone else with the real sender id', async () => {
  const { connect } = await makeRoom('workchat');
  const host = await connect('create', 'Alice');
  const guest = await connect('join', 'Bobby');
  const third = await connect('join', 'Carol');
  for (const type of ['reaction', 'typing']) {
    guest.say({ type, playerId: 'forged', name: 'Bobby' });
    for (const socket of [host, third]) assert.equal(socket.of(type)[0].playerId, guest.id);
    assert.equal(guest.of(type).length, 0);
  }
});

test('relay: only the current host can hand over the role, and only to a person in the room', async () => {
  const { room, connect } = await makeRoom('workchat');
  const host = await connect('create', 'Alice');
  const guest = await connect('join', 'Bobby');
  host.say({ type: 'addBot', team: 0 });
  const bot = room.players.find(player => player.isBot);
  guest.say({ type: 'hostTransfer', targetId: guest.id });
  for (const targetId of [bot.id, 'P99', host.id]) host.say({ type: 'hostTransfer', targetId });
  assert.equal(room.hostId, host.id);

  host.say({ type: 'hostTransfer', targetId: guest.id });
  assert.equal(room.hostId, guest.id);
  assert.deepEqual(guest.of('hostTransfer'), [{ type: 'hostTransfer', targetId: guest.id }]);
  assert.deepEqual(host.of('roomState').at(-1).players.filter(player => player.isHost).map(player => player.id), [guest.id]);
  guest.say({ type: 'kick', targetId: host.id });
  assert.equal(host.of('kicked').length, 1);
});

test('relay: returning to an emptied chat room restores the host and the room list entry', async () => {
  const { room, lobby, connect } = await makeRoom('workchat');
  const host = await connect('create', 'Alice', '1234');
  host.say({ type: 'setMetadata', metadata: { roomName: '비밀이야기' } });
  host.listeners.close();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(lobby.at(-1)[0], '/unregister');

  assert.deepEqual((await connect('join', 'Eve', '0000')).of('error').length, 1);
  const back = await connect('join', 'Alice', '1234');
  assert.equal(back.sent[0].type, 'joined');
  assert.equal(back.sent[0].players[0].isHost, true);
  assert.equal(room.hostId, back.id);
  const [action, entry] = lobby.at(-1);
  assert.equal(action, '/register');
  assert.deepEqual(entry.metadata, { roomName: '비밀이야기', password: true });
  assert.equal((await connect('join', 'Bobby', '1234')).sent[0].players.filter(player => player.isHost).length, 1);
});

test('relay: the shared chat lobby never gets a host and is never listed', async () => {
  const { room, lobby, connect } = await makeRoom('workchat-lobby', 'global');
  for (let i = 0; i < 2; i++) {
    const visitor = await connect('join', 'Alice');
    assert.equal(visitor.sent[0].type, 'joined');
    assert.equal(visitor.sent[0].players[0].isHost, false);
    visitor.listeners.close();
  }
  assert.equal(room.hostId, null);
  assert.equal(lobby.some(([action]) => action === '/register'), false);
});

test('relay: slimevolley joins stay guests even in an emptied room', async () => {
  const { connect } = await makeRoom('slimevolley');
  const host = await connect('create', 'Alice');
  host.say({ type: 'addBot', team: 1 });
  host.listeners.close();
  const guest = await connect('join', 'Bobby');
  assert.equal(guest.sent[0].type, 'joined');
  assert.equal(guest.sent[0].players.some(player => player.isHost), false);
});

test('relay: targeted signals reach only their target', async () => {
  const { connect } = await makeRoom('workchat-lobby', 'global');
  const [a, b, c] = [await connect('join', 'A'), await connect('join', 'B'), await connect('join', 'C')];
  a.say({ type: 'rtcSignal', targetId: b.id, signal: { kind: 'roomInvite' } });
  assert.deepEqual(b.of('rtcSignal'), [{ type: 'rtcSignal', fromId: a.id, signal: { kind: 'roomInvite' } }]);
  assert.equal(c.of('rtcSignal').length, 0);
});
