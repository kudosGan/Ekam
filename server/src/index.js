import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Server } from 'socket.io';
import {
  MAX_PARTICIPANTS,
  addParticipant,
  cleanName,
  cleanPassword,
  cleanText,
  cleanTitle,
  checkAccess,
  clearFailures,
  getRoom,
  isLocked,
  isValidRoomId,
  pushHistory,
  recordFailure,
  removeParticipant,
  stats,
} from './rooms.js';
import { createStaticHandler } from './static.js';
import { PRO_BUFFER_BYTES, proOnLeave, registerPro, syncPro } from './proplan/index.js';

const PORT = Number(process.env.PORT) || 3001;
// Comma separated list of allowed origins; unset = reflect any origin (dev only).
const origin = process.env.CLIENT_ORIGIN ? process.env.CLIENT_ORIGIN.split(',').map((s) => s.trim()) : true;
// Serve the built client from this folder (defaults to ../../client/dist when it exists).
const STATIC_DIR = process.env.STATIC_DIR || fileURLToPath(new URL('../../client/dist', import.meta.url));
const serveStatic = createStaticHandler(STATIC_DIR);

// Behind a reverse proxy (Render, Caddy) the real client IP is in X-Forwarded-For. Only trust it when told to,
// otherwise clients could spoof it to dodge the password lockout.
const TRUST_PROXY = process.env.TRUST_PROXY === '1';
function clientIp(socket) {
  if (TRUST_PROXY) {
    const fwd = socket.handshake.headers['x-forwarded-for'];
    const first = (Array.isArray(fwd) ? fwd[0] : fwd)?.split(',')[0].trim();
    if (first) return first;
  }
  return socket.handshake.address;
}

// Pro plan: recording notices are only relayed when switched on (npm run dev:pro, or PRO_PLAN=1).
const PRO_PLAN = process.env.PRO_PLAN === '1';

const REACTIONS = new Set(['👍', '👏', '❤️', '😂', '🎉', '😮', 'art:dog', 'art:love', 'art:listen', 'art:wink', 'art:cat', 'art:squirrel']);

const httpServer = createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
    res.end(JSON.stringify({ ok: true, max: MAX_PARTICIPANTS, ...stats() }));
    return;
  }
  if (serveStatic && (req.method === 'GET' || req.method === 'HEAD')) return serveStatic(req, res);
  res.writeHead(404);
  res.end();
});

const io = new Server(httpServer, {
  cors: { origin, methods: ['GET', 'POST'] },
  ...(PRO_PLAN ? { maxHttpBufferSize: PRO_BUFFER_BYTES } : {}), // Pro file sharing sends files over the socket
});

io.on('connection', (socket) => {
  /** @type {string | null} */
  let roomId = null;

  const recordingBy = (r) => [...r.recorders.values()][0] ?? null;
  const pushRecording = (r, id) => io.to(id).emit('recording-state', { by: recordingBy(r) });

  /** Room this socket is waiting to be admitted to (waiting room). */
  let waitingIn = null;

  /** Tells the host who is waiting and whether the waiting room is on. */
  const pushWaiting = (r) => {
    if (!r) return;
    const state = { enabled: r.waitingRoom, list: [...r.waiting.values()] };
    for (const id of [r.hostId, ...r.cohosts]) if (id) io.to(id).emit('waiting-state', state);
  };
  const admit = (r, id) => {
    const w = r.waiting.get(id);
    if (!w) return;
    r.waiting.delete(id);
    const token = randomUUID();
    r.tokens.add(token);
    io.to(id).emit('admitted', { token });
  };
  const stopWaiting = () => {
    if (!waitingIn) return;
    const r = getRoom(waitingIn);
    waitingIn = null;
    if (r?.waiting.delete(socket.id)) pushWaiting(r);
  };

  const leave = () => {
    stopWaiting();
    if (!roomId) return;
    const id = roomId;
    roomId = null;
    socket.leave(id);
    const newHost = removeParticipant(id, socket.id);
    socket.to(id).emit('peer-left', socket.id);
    if (newHost) io.to(id).emit('host', newHost);
    const r = getRoom(id);
    if (r) {
      io.to(id).emit('cohosts', [...r.cohosts]);
      if (r.recorders.delete(socket.id)) pushRecording(r, id);
      if (PRO_PLAN) proOnLeave(io, r, socket.id, id);
      if (r.participants.size === 0) {
        // Nobody is left to admit people: send waiters away (they can simply rejoin, which makes them host).
        for (const wid of r.waiting.keys()) io.to(wid).emit('denied', { reason: 'ended' });
        r.waiting.clear();
        r.tokens.clear();
      } else if (newHost) pushWaiting(r);
    }
  };

  const room = () => (roomId ? getRoom(roomId) : undefined);
  const isHost = () => room()?.hostId === socket.id;
  const isMod = () => isHost() || !!room()?.cohosts.has(socket.id);
  const sameRoom = (id) => !!room()?.participants.has(id);

  socket.on('join', (payload, ack) => {
    if (typeof ack !== 'function') return;
    if (roomId) return ack({ ok: false, error: 'ALREADY_JOINED' });
    if (!payload || !isValidRoomId(payload.roomId)) return ack({ ok: false, error: 'INVALID_ROOM' });

    const participant = {
      id: socket.id,
      name: cleanName(payload.name),
      audio: !!payload.audio,
      video: !!payload.video,
      screen: false,
      hand: false,
    };

    const key = `${clientIp(socket)}|${payload.roomId}`;
    if (isLocked(key)) return ack({ ok: false, error: 'LOCKED' });

    // Waiting room: strangers wait for the host. Admitted users / reconnecting members carry a token.
    const existing = getRoom(payload.roomId);
    if (existing?.waitingRoom && existing.participants.size > 0 && !(typeof payload.token === 'string' && existing.tokens.has(payload.token))) {
      const err = checkAccess(payload.roomId, cleanPassword(payload.password));
      if (err) {
        if (err === 'WRONG_PASSWORD') recordFailure(key);
        return ack({ ok: false, error: err, max: MAX_PARTICIPANTS });
      }
      clearFailures(key);
      stopWaiting();
      waitingIn = payload.roomId;
      existing.waiting.set(socket.id, { id: socket.id, name: participant.name });
      pushWaiting(existing);
      return ack({ ok: true, waiting: true });
    }

    const result = addParticipant(payload.roomId, participant, {
      create: !!payload.create,
      title: cleanTitle(payload.title),
      password: cleanPassword(payload.password),
    });
    if (!result.ok) {
      if (result.error === 'WRONG_PASSWORD') recordFailure(key);
      return ack({ ok: false, error: result.error, max: MAX_PARTICIPANTS });
    }
    clearFailures(key);

    stopWaiting();
    roomId = payload.roomId;
    const token = randomUUID();
    result.room.tokens.add(token);
    socket.join(roomId);
    if (result.room.hostId === socket.id) pushWaiting(result.room);
    socket.to(roomId).emit('peer-joined', participant);
    ack({
      ok: true,
      selfId: socket.id,
      title: result.room.title,
      hasPassword: !!result.room.pw,
      elapsedMs: Math.max(0, Date.now() - result.room.startedAt), // relative, so client clock skew doesn't matter
      hostId: result.room.hostId,
      layout: result.room.layout ?? null,
      cohosts: [...result.room.cohosts],
      recordingBy: recordingBy(result.room),
      token,
      peers: result.peers,
      chat: result.room.chat,
      transcript: result.room.transcript,
    });
    if (PRO_PLAN) syncPro(io, socket, result.room);
  });

  if (PRO_PLAN) registerPro({ io, socket, room, roomId: () => roomId, isMod });

  // Relay WebRTC offers / answers / ICE candidates to one specific peer.
  socket.on('signal', ({ to, data } = {}) => {
    if (typeof to !== 'string' || !sameRoom(to)) return; // only peers in the same room
    io.to(to).emit('signal', { from: socket.id, data });
  });

  socket.on('media-state', (state = {}) => {
    const me = room()?.participants.get(socket.id);
    if (!me) return;
    me.audio = !!state.audio;
    me.video = !!state.video;
    me.screen = !!state.screen;
    socket.to(roomId).emit('peer-media', { id: socket.id, audio: me.audio, video: me.video, screen: me.screen });
  });

  socket.on('hand', ({ raised } = {}) => {
    const me = room()?.participants.get(socket.id);
    if (!me) return;
    me.hand = !!raised;
    io.to(roomId).emit('peer-hand', { id: socket.id, raised: me.hand });
  });

  socket.on('reaction', ({ emoji } = {}) => {
    if (!room() || !REACTIONS.has(emoji)) return;
    io.to(roomId).emit('reaction', { id: socket.id, emoji, key: randomUUID() });
  });

  socket.on('chat', (payload = {}) => {
    const r = room();
    const text = cleanText(payload.text);
    if (!r || !text) return;
    const msg = { id: randomUUID(), from: socket.id, name: r.participants.get(socket.id)?.name ?? 'Guest', text, ts: Date.now() };
    pushHistory(r.chat, msg);
    io.to(roomId).emit('chat', msg);
  });

  // Speech-to-text runs in each browser; finals are relayed so everyone shares one transcript.
  socket.on('transcript', (payload = {}) => {
    const r = room();
    const text = cleanText(payload.text, 1000);
    if (!r || !text) return;
    const entry = { id: randomUUID(), from: socket.id, name: r.participants.get(socket.id)?.name ?? 'Guest', text, ts: Date.now() };
    pushHistory(r.transcript, entry);
    io.to(roomId).emit('transcript', entry);
  });

  // ---- host moderation (enforced server side) ----
  socket.on('host-mute', ({ to } = {}) => {
    if (isMod() && typeof to === 'string' && to !== socket.id && sameRoom(to) && (isHost() || to !== room().hostId)) io.to(to).emit('force-mute');
  });

  const LAYOUTS = new Set(['auto', 'uniform', 'fill', 'speaker', 'bottom', 'float', 'active', 'flexible']);
  socket.on('host-layout', ({ layout } = {}) => {
    const r = room();
    if (!r || !isHost() || !LAYOUTS.has(layout)) return;
    r.layout = layout;
    socket.to(roomId).emit('room-layout', layout);
  });

  // Only the host can appoint co-hosts or hand the host role over.
  socket.on('host-cohost', ({ id, on } = {}) => {
    const r = room();
    if (!r || !isHost() || typeof id !== 'string' || id === socket.id || !sameRoom(id)) return;
    if (on) r.cohosts.add(id);
    else r.cohosts.delete(id);
    io.to(roomId).emit('cohosts', [...r.cohosts]);
    pushWaiting(r);
  });

  socket.on('host-transfer', ({ id } = {}) => {
    const r = room();
    if (!r || !isHost() || typeof id !== 'string' || id === socket.id || !sameRoom(id)) return;
    r.cohosts.delete(id);
    r.cohosts.add(socket.id); // the previous host stays on as a co-host
    r.hostId = id;
    io.to(roomId).emit('host', id);
    io.to(roomId).emit('cohosts', [...r.cohosts]);
    pushWaiting(r);
  });

  // Pro plan: a host / co-host tells the room they started or stopped recording (the recording itself stays local).
  socket.on('recording', ({ on } = {}) => {
    const r = room();
    if (!PRO_PLAN || !r || !isMod()) return;
    const had = r.recorders.has(socket.id);
    if (on && !had) r.recorders.set(socket.id, r.participants.get(socket.id)?.name ?? 'Someone');
    else if (!on && had) r.recorders.delete(socket.id);
    else return;
    pushRecording(r, roomId);
  });

  socket.on('host-waiting-room', ({ enabled } = {}) => {
    const r = room();
    if (!r || !isMod()) return;
    r.waitingRoom = !!enabled;
    if (!r.waitingRoom) for (const wid of [...r.waiting.keys()]) admit(r, wid); // turning it off lets everyone in
    pushWaiting(r);
  });

  socket.on('host-admit', ({ id, all } = {}) => {
    const r = room();
    if (!r || !isMod()) return;
    if (all) for (const wid of [...r.waiting.keys()]) admit(r, wid);
    else if (typeof id === 'string') admit(r, id);
    pushWaiting(r);
  });

  socket.on('host-deny', ({ id } = {}) => {
    const r = room();
    if (!r || !isMod() || typeof id !== 'string' || !r.waiting.delete(id)) return;
    io.to(id).emit('denied', { reason: 'denied' });
    pushWaiting(r);
  });

  socket.on('host-ask-unmute', ({ to } = {}) => {
    if (isMod() && typeof to === 'string' && to !== socket.id && sameRoom(to)) io.to(to).emit('unmute-request');
  });

  socket.on('host-mute-all', () => {
    if (isMod()) socket.to(roomId).emit('force-mute');
  });

  socket.on('host-kick', ({ to } = {}) => {
    if (!isMod() || typeof to !== 'string' || to === socket.id || !sameRoom(to)) return;
    const r = room();
    if (to === r.hostId || (!isHost() && r.cohosts.has(to))) return; // co-hosts cannot remove the host or each other
    const target = io.sockets.sockets.get(to);
    if (!target) return;
    target.emit('kicked');
    target.disconnect(true); // triggers the target's own leave handler (peer-left, cleanup)
  });

  socket.on('leave', leave);
  socket.on('disconnect', leave);
});

httpServer.listen(PORT, () => {
  console.log(`Signaling server listening on http://localhost:${PORT} (max ${MAX_PARTICIPANTS} per room)`);
  if (serveStatic) console.log(`Serving built client from ${STATIC_DIR}`);
});

const shutdown = () => {
  io.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1000).unref();
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
