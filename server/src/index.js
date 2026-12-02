import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { Server } from 'socket.io';
import {
  MAX_PARTICIPANTS,
  addParticipant,
  cleanName,
  cleanText,
  getRoom,
  isValidRoomId,
  pushHistory,
  removeParticipant,
  stats,
} from './rooms.js';

const PORT = Number(process.env.PORT) || 3001;
// Comma separated list of allowed origins; unset = reflect any origin (dev only).
const origin = process.env.CLIENT_ORIGIN ? process.env.CLIENT_ORIGIN.split(',').map((s) => s.trim()) : true;

const httpServer = createServer((req, res) => {
  if (req.url === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' });
    res.end(JSON.stringify({ ok: true, max: MAX_PARTICIPANTS, ...stats() }));
    return;
  }
  res.writeHead(404);
  res.end();
});

const io = new Server(httpServer, { cors: { origin, methods: ['GET', 'POST'] } });

io.on('connection', (socket) => {
  /** @type {string | null} */
  let roomId = null;

  const leave = () => {
    if (!roomId) return;
    const id = roomId;
    roomId = null;
    socket.leave(id);
    removeParticipant(id, socket.id);
    socket.to(id).emit('peer-left', socket.id);
  };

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
    };
    const result = addParticipant(payload.roomId, participant);
    if (!result.ok) return ack({ ok: false, error: result.error, max: MAX_PARTICIPANTS });

    roomId = payload.roomId;
    socket.join(roomId);
    socket.to(roomId).emit('peer-joined', participant);
    ack({
      ok: true,
      selfId: socket.id,
      peers: result.peers,
      chat: result.room.chat,
      transcript: result.room.transcript,
    });
  });

  // Relay WebRTC offers / answers / ICE candidates to one specific peer.
  socket.on('signal', ({ to, data } = {}) => {
    if (!roomId || typeof to !== 'string') return;
    const room = getRoom(roomId);
    if (!room || !room.participants.has(to)) return; // only peers in the same room
    io.to(to).emit('signal', { from: socket.id, data });
  });

  socket.on('media-state', (state = {}) => {
    if (!roomId) return;
    const me = getRoom(roomId)?.participants.get(socket.id);
    if (!me) return;
    me.audio = !!state.audio;
    me.video = !!state.video;
    me.screen = !!state.screen;
    socket.to(roomId).emit('peer-media', { id: socket.id, audio: me.audio, video: me.video, screen: me.screen });
  });

  socket.on('chat', (payload = {}) => {
    if (!roomId) return;
    const room = getRoom(roomId);
    const text = cleanText(payload.text);
    if (!room || !text) return;
    const msg = { id: randomUUID(), from: socket.id, name: room.participants.get(socket.id)?.name ?? 'Guest', text, ts: Date.now() };
    pushHistory(room.chat, msg);
    io.to(roomId).emit('chat', msg);
  });

  // Speech-to-text runs in each browser; finals are relayed so everyone shares one transcript.
  socket.on('transcript', (payload = {}) => {
    if (!roomId) return;
    const room = getRoom(roomId);
    const text = cleanText(payload.text, 1000);
    if (!room || !text) return;
    const entry = { id: randomUUID(), from: socket.id, name: room.participants.get(socket.id)?.name ?? 'Guest', text, ts: Date.now() };
    pushHistory(room.transcript, entry);
    io.to(roomId).emit('transcript', entry);
  });

  socket.on('leave', leave);
  socket.on('disconnect', leave);
});

httpServer.listen(PORT, () => {
  console.log(`Signaling server listening on http://localhost:${PORT} (max ${MAX_PARTICIPANTS} per room)`);
});

const shutdown = () => {
  io.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 1000).unref();
};
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
