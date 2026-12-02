import { after, before, describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { io } from 'socket.io-client';

const PORT = 3100 + Math.floor(Math.random() * 800);
const BASE = `http://localhost:${PORT}`;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

let child;
let staticDir;
let roomCounter = 0;
const sockets = [];

before(async () => {
  staticDir = mkdtempSync(join(tmpdir(), 'zoomie-static-'));
  writeFileSync(join(staticDir, 'index.html'), '<div id="root"></div>');
  child = spawn(process.execPath, [fileURLToPath(new URL('../src/index.js', import.meta.url))], {
    env: { ...process.env, PORT: String(PORT), STATIC_DIR: staticDir },
    stdio: 'ignore',
  });
  for (let i = 0; i < 50; i++) {
    try {
      if ((await fetch(`${BASE}/health`)).ok) return;
    } catch {
      /* not up yet */
    }
    await wait(100);
  }
  throw new Error('server did not start');
});

after(() => {
  sockets.forEach((s) => s.disconnect());
  child?.kill();
  if (staticDir) rmSync(staticDir, { recursive: true, force: true });
});

const newRoom = () => `test-room-${++roomCounter}-${PORT}`;

/** Connects, joins and records every event the server sends us. */
async function client(roomId, name = 'User', extra = {}) {
  const s = io(BASE, { transports: ['websocket'], reconnection: false });
  sockets.push(s);
  await new Promise((r) => s.once('connect', r));
  const events = [];
  s.onAny((ev, data) => events.push([ev, data]));
  // By default behave like the creator (create: true); tests override this for guests.
  const res = await new Promise((r) => s.emit('join', { roomId, name, create: true, ...extra }, r));
  const id = s.id; // socket.id is cleared after disconnect, so keep it
  return { s, id, res, events, got: (ev) => events.filter(([e]) => e === ev).map(([, d]) => d) };
}

describe('room capacity', () => {
  test('allows 6 participants and rejects the 7th with ROOM_FULL', async () => {
    const room = newRoom();
    const results = [];
    const members = [];
    for (let i = 1; i <= 7; i++) {
      const c = await client(room, `u${i}`);
      members.push(c);
      results.push(c.res.ok ? 'ok' : c.res.error);
    }
    assert.deepEqual(results, ['ok', 'ok', 'ok', 'ok', 'ok', 'ok', 'ROOM_FULL']);

    members[0].s.disconnect();
    await wait(200);
    assert.equal((await client(room, 'late')).res.ok, true, 'a freed spot can be taken');
  });

  test('simultaneous joins never exceed the cap', async () => {
    const room = newRoom();
    const all = await Promise.all(Array.from({ length: 10 }, (_, i) => client(room, `p${i}`)));
    assert.equal(all.filter((c) => c.res.ok).length, 6);
    assert.equal(all.filter((c) => c.res.error === 'ROOM_FULL').length, 4);
  });

  test('rejects invalid room ids', async () => {
    const c = await client('bad id!', 'x');
    assert.deepEqual([c.res.ok, c.res.error], [false, 'INVALID_ROOM']);
  });
});

describe('meeting name and password', () => {
  const guest = (room, password) => client(room, 'Guest', { create: false, password });

  test('a protected room needs the right password; the ack never leaks it', async () => {
    const room = newRoom();
    const host = await client(room, 'Host', { title: 'Weekly sync', password: 's3cret' });
    assert.equal(host.res.title, 'Weekly sync');
    assert.equal(host.res.hasPassword, true);
    assert.doesNotMatch(JSON.stringify(host.res), /s3cret/);

    assert.equal((await guest(room, undefined)).res.error, 'PASSWORD_REQUIRED');
    assert.equal((await guest(room, 'nope')).res.error, 'WRONG_PASSWORD');

    const ok = await guest(room, 's3cret');
    assert.equal(ok.res.ok, true);
    assert.equal(ok.res.title, 'Weekly sync');
    assert.equal(ok.res.peers.length, 1);
  });

  test('a room without a password lets guests in', async () => {
    const room = newRoom();
    const host = await client(room, 'Host', { title: 'Open house' });
    assert.equal(host.res.hasPassword, false);
    assert.equal((await guest(room, undefined)).res.ok, true);
  });

  test('joining a meeting that is not running is refused unless creating', async () => {
    const room = newRoom();
    assert.equal((await guest(room, 'x')).res.error, 'ROOM_NOT_FOUND');
    const host = await client(room, 'Host');
    host.s.disconnect();
    await wait(200);
    assert.equal((await guest(room, undefined)).res.error, 'ROOM_NOT_FOUND', 'empty rooms are deleted');
  });

  test('a second "create" cannot overwrite the password of a running room', async () => {
    const room = newRoom();
    await client(room, 'Host', { password: 'first' });
    const hijack = await client(room, 'Intruder', { password: 'second', title: 'Hijacked' });
    assert.equal(hijack.res.error, 'WRONG_PASSWORD');
    const ok = await guest(room, 'first');
    assert.notEqual(ok.res.title, 'Hijacked');
  });

  test('five wrong passwords lock the room for that client, even for the right password', async () => {
    const room = newRoom();
    await client(room, 'Host', { password: 'right' });
    const results = [];
    for (let i = 0; i < 5; i++) results.push((await guest(room, `wrong${i}`)).res.error);
    assert.deepEqual(results, Array(5).fill('WRONG_PASSWORD'));
    assert.equal((await guest(room, 'right')).res.error, 'LOCKED');

    // other rooms are not affected
    const other = newRoom();
    await client(other, 'Host2', { password: 'pw' });
    assert.equal((await guest(other, 'pw')).res.ok, true);
  });

  test('titles and passwords are length-limited', async () => {
    const room = newRoom();
    const host = await client(room, 'Host', { title: 'T'.repeat(500), password: 'p'.repeat(200) });
    assert.equal(host.res.title.length, 80);
    assert.equal((await guest(room, 'p'.repeat(64))).res.ok, true, 'only the first 64 chars matter');
  });
});

describe('signaling', () => {
  test('relays signals only between peers in the same room', async () => {
    const a = await client(newRoom(), 'A');
    const b = await client(newRoom(), 'B'); // a different room than A
    const roomX = newRoom();
    const c = await client(roomX, 'C');
    const d = await client(roomX, 'D');

    a.s.emit('signal', { to: b.id, data: { description: 'cross-room' } });
    c.s.emit('signal', { to: d.id, data: { description: 'same-room' } });
    await wait(200);

    assert.equal(b.got('signal').length, 0);
    assert.deepEqual(d.got('signal'), [{ from: c.id, data: { description: 'same-room' } }]);
  });

  test('new joiners receive existing peers and chat history; others get peer-joined / peer-left', async () => {
    const room = newRoom();
    const a = await client(room, 'Alice');
    a.s.emit('chat', { text: 'hello' });
    await wait(100);
    const b = await client(room, 'Bob');
    assert.deepEqual(b.res.peers.map((p) => p.name), ['Alice']);
    assert.equal(b.res.chat[0].text, 'hello');
    assert.equal(a.got('peer-joined')[0].name, 'Bob');

    b.s.disconnect();
    await wait(200);
    assert.equal(a.got('peer-left')[0], b.id);
  });

  test('chat is trimmed, capped and empty messages are dropped', async () => {
    const a = await client(newRoom(), 'A');
    a.s.emit('chat', { text: '   ' });
    a.s.emit('chat', { text: 'x'.repeat(5000) });
    await wait(150);
    const msgs = a.got('chat');
    assert.equal(msgs.length, 1);
    assert.equal(msgs[0].text.length, 2000);
  });
});

describe('hand raise and reactions', () => {
  test('hand state is broadcast; unknown emojis are ignored', async () => {
    const room = newRoom();
    const a = await client(room, 'A');
    const b = await client(room, 'B');
    a.s.emit('hand', { raised: true });
    a.s.emit('reaction', { emoji: '🎉' });
    a.s.emit('reaction', { emoji: 'not-an-emoji' });
    await wait(200);
    assert.deepEqual(b.got('peer-hand'), [{ id: a.id, raised: true }]);
    assert.equal(b.got('reaction').length, 1);
    assert.equal(b.got('reaction')[0].emoji, '🎉');
  });
});

describe('host controls', () => {
  test('first joiner is host; only the host can mute or remove', async () => {
    const room = newRoom();
    const host = await client(room, 'Host');
    const b = await client(room, 'B');
    const c = await client(room, 'C');
    assert.equal(b.res.hostId, host.id);

    // non-host attempts are ignored
    b.s.emit('host-mute', { to: c.id });
    b.s.emit('host-mute-all');
    b.s.emit('host-kick', { to: c.id });
    await wait(200);
    assert.equal(c.got('force-mute').length, 0);
    assert.equal(c.s.connected, true);

    // host actions work
    host.s.emit('host-mute', { to: b.id });
    await wait(150);
    assert.equal(b.got('force-mute').length, 1);

    host.s.emit('host-mute-all');
    await wait(150);
    assert.equal(c.got('force-mute').length, 1);
    assert.equal(host.got('force-mute').length, 0, 'host is not muted by mute-all');

    host.s.emit('host-kick', { to: c.id });
    await wait(300);
    assert.equal(c.got('kicked').length, 1);
    assert.equal(c.s.connected, false);
    assert.equal(b.got('peer-left').includes(c.id), true);
  });

  test('host role passes to the next participant when the host leaves', async () => {
    const room = newRoom();
    const host = await client(room, 'Host');
    const b = await client(room, 'B');
    await client(room, 'C');
    host.s.disconnect();
    await wait(250);
    assert.deepEqual(b.got('host'), [b.id]);
  });
});

describe('static hosting', () => {
  test('serves the SPA, falls back to index.html, and blocks path traversal', async () => {
    const home = await fetch(`${BASE}/`);
    assert.equal(home.status, 200);
    assert.match(await home.text(), /id="root"/);

    const deep = await fetch(`${BASE}/some/client/route`);
    assert.equal(deep.status, 200);

    const traversal = await fetch(`${BASE}/..%2f..%2fpackage.json`);
    assert.equal(traversal.status, 403, 'paths escaping the static root are refused');
    assert.doesNotMatch(await traversal.text(), /zoomie-server/, 'no file outside the root is ever served');
  });

  test('health endpoint reports capacity', async () => {
    const body = await (await fetch(`${BASE}/health`)).json();
    assert.equal(body.ok, true);
    assert.equal(body.max, 6);
  });
});
