// Pro plan server features: polls & Q&A, private messages & file sharing, whiteboard, breakout rooms.
// Everything is keyed off `pro:*` socket events and only registered when PRO_PLAN=1 (see ../index.js).
import { randomUUID } from 'node:crypto';
import { cleanText } from '../rooms.js';

const MAX_FILE_BYTES = 2 * 1024 * 1024;
const MAX_STROKES = 3000;
const MAX_POINTS = 200_000;
const COLOR = /^#[0-9a-fA-F]{6}$/;

export const PRO_BUFFER_BYTES = 3 * 1024 * 1024; // socket.io frame limit, must exceed MAX_FILE_BYTES

const pro = (r) => (r.pro ??= { polls: [], questions: [], strokes: [], points: 0, bo: { active: false, groups: [], assign: {} } });

const publicPolls = (r) =>
  pro(r).polls.map((p) => ({
    id: p.id,
    question: p.question,
    options: p.options,
    open: p.open,
    counts: p.options.map((_, i) => Object.values(p.votes).filter((v) => v === i).length),
  }));

const publicQuestions = (r) =>
  pro(r).questions.map((q) => ({ id: q.id, from: q.from, name: q.name, text: q.text, ups: q.ups.size, upvoters: [...q.ups], answered: q.answered, ts: q.ts }));

const publicBreakouts = (r) => ({ active: pro(r).bo.active, groups: pro(r).bo.groups, assign: pro(r).bo.assign });

/** Sends the current Pro state to one socket (called after it joins a room). */
export function syncPro(io, socket, r) {
  const p = pro(r);
  socket.emit('pro:polls', publicPolls(r));
  socket.emit('pro:questions', publicQuestions(r));
  socket.emit('pro:wb-sync', p.strokes);
  if (p.bo.active) assignNewcomer(io, r, socket.id);
  else socket.emit('pro:breakouts', publicBreakouts(r));
}

function assignNewcomer(io, r, id) {
  const bo = pro(r).bo;
  if (!bo.active || !bo.groups.length) return;
  const sizes = Object.fromEntries(bo.groups.map((g) => [g.id, 0]));
  for (const g of Object.values(bo.assign)) if (g in sizes) sizes[g]++;
  bo.assign[id] = bo.groups.map((g) => g.id).sort((a, b) => sizes[a] - sizes[b])[0];
  for (const pid of r.participants.keys()) io.to(pid).emit('pro:breakouts', publicBreakouts(r));
}

/** Cleans up when a participant leaves the room. */
export function proOnLeave(io, r, socketId, roomId) {
  const p = pro(r);
  if (socketId in p.bo.assign) {
    delete p.bo.assign[socketId];
    io.to(roomId).emit('pro:breakouts', publicBreakouts(r));
  }
}

export function registerPro({ io, socket, room, roomId, isMod }) {
  const to = () => io.to(roomId());
  const inRoom = (id) => !!room()?.participants.has(id);
  const nameOf = () => room()?.participants.get(socket.id)?.name ?? 'Guest';

  // ---------- polls ----------
  socket.on('pro:poll-create', ({ question, options } = {}) => {
    const r = room();
    if (!r || !isMod()) return;
    const q = cleanText(question, 200);
    const opts = Array.isArray(options) ? options.map((o) => cleanText(o, 80)).filter(Boolean).slice(0, 6) : [];
    if (!q || opts.length < 2 || pro(r).polls.length >= 30) return;
    pro(r).polls.push({ id: randomUUID(), question: q, options: opts, open: true, votes: {} });
    to().emit('pro:polls', publicPolls(r));
  });
  socket.on('pro:poll-vote', ({ id, option } = {}) => {
    const r = room();
    const p = r && pro(r).polls.find((x) => x.id === id);
    if (!p || !p.open || !Number.isInteger(option) || option < 0 || option >= p.options.length) return;
    p.votes[socket.id] = option;
    to().emit('pro:polls', publicPolls(r));
  });
  socket.on('pro:poll-close', ({ id } = {}) => {
    const r = room();
    const p = r && isMod() && pro(r).polls.find((x) => x.id === id);
    if (!p) return;
    p.open = false;
    to().emit('pro:polls', publicPolls(r));
  });

  // ---------- Q&A ----------
  socket.on('pro:q-ask', ({ text } = {}) => {
    const r = room();
    const t = cleanText(text, 300);
    if (!r || !t || pro(r).questions.length >= 200) return;
    pro(r).questions.push({ id: randomUUID(), from: socket.id, name: nameOf(), text: t, ups: new Set(), answered: false, ts: Date.now() });
    to().emit('pro:questions', publicQuestions(r));
  });
  socket.on('pro:q-up', ({ id } = {}) => {
    const r = room();
    const q = r && pro(r).questions.find((x) => x.id === id);
    if (!q) return;
    if (!q.ups.delete(socket.id)) q.ups.add(socket.id);
    to().emit('pro:questions', publicQuestions(r));
  });
  socket.on('pro:q-done', ({ id } = {}) => {
    const r = room();
    const q = r && isMod() && pro(r).questions.find((x) => x.id === id);
    if (!q) return;
    q.answered = !q.answered;
    to().emit('pro:questions', publicQuestions(r));
  });

  // ---------- private messages & files (relayed, never stored) ----------
  const deliver = (target, event, payload) => {
    io.to(socket.id).emit(event, payload);
    if (target && target !== socket.id) io.to(target).emit(event, payload);
  };
  socket.on('pro:dm', ({ to: target, text } = {}) => {
    const t = cleanText(text, 1000);
    if (!t || typeof target !== 'string' || !inRoom(target)) return;
    deliver(target, 'pro:dm', { id: randomUUID(), from: socket.id, name: nameOf(), to: target, text: t, ts: Date.now() });
  });
  socket.on('pro:file', ({ to: target, name, type, data } = {}) => {
    const r = room();
    if (!r || !data || typeof data.byteLength !== 'number' || data.byteLength === 0 || data.byteLength > MAX_FILE_BYTES) return;
    const everyone = target == null;
    if (!everyone && (typeof target !== 'string' || !inRoom(target))) return;
    const msg = {
      id: randomUUID(),
      from: socket.id,
      name: nameOf(),
      to: everyone ? null : target,
      fname: cleanText(String(name ?? 'file'), 120).replace(/[\\/:*?"<>|]/g, '_') || 'file',
      type: cleanText(String(type ?? ''), 100),
      size: data.byteLength,
      data,
      ts: Date.now(),
    };
    if (everyone) to().emit('pro:file', msg);
    else deliver(target, 'pro:file', msg);
  });

  // ---------- whiteboard ----------
  socket.on('pro:wb-seg', ({ sid, color, w, pts } = {}) => {
    const r = room();
    if (!r || typeof sid !== 'string' || sid.length > 40 || !COLOR.test(color) || !(w >= 1 && w <= 24)) return;
    if (!Array.isArray(pts) || pts.length === 0 || pts.length > 400 || pts.length % 2 || !pts.every((n) => typeof n === 'number' && n >= 0 && n <= 1)) return;
    const p = pro(r);
    let s = p.strokes.find((x) => x.sid === sid);
    if (!s) {
      if (p.strokes.length >= MAX_STROKES) return;
      s = { sid, color, w, pts: [] };
      p.strokes.push(s);
    }
    if (p.points > MAX_POINTS) return;
    s.pts.push(...pts);
    p.points += pts.length;
    socket.to(roomId()).emit('pro:wb-seg', { sid, color, w, pts });
  });
  socket.on('pro:wb-clear', () => {
    const r = room();
    if (!r || !isMod()) return;
    pro(r).strokes = [];
    pro(r).points = 0;
    to().emit('pro:wb-sync', []);
  });

  // ---------- breakout rooms (people only see and hear their own group) ----------
  const pushBo = (r) => to().emit('pro:breakouts', publicBreakouts(r));
  socket.on('pro:bo-start', ({ count } = {}) => {
    const r = room();
    const n = Number.isInteger(count) ? count : 0;
    if (!r || !isMod() || n < 2 || n > 8) return;
    const bo = pro(r).bo;
    bo.active = true;
    bo.groups = Array.from({ length: n }, (_, i) => ({ id: `g${i + 1}`, name: `Room ${i + 1}` }));
    bo.assign = {};
    [...r.participants.keys()].forEach((id, i) => (bo.assign[id] = bo.groups[i % n].id));
    pushBo(r);
  });
  socket.on('pro:bo-move', ({ id, group } = {}) => {
    const r = room();
    const bo = r && pro(r).bo;
    if (!bo?.active || !isMod() || typeof id !== 'string' || !inRoom(id) || !bo.groups.some((g) => g.id === group)) return;
    bo.assign[id] = group;
    pushBo(r);
  });
  socket.on('pro:bo-end', () => {
    const r = room();
    if (!r || !isMod()) return;
    pro(r).bo = { active: false, groups: [], assign: {} };
    pushBo(r);
  });
}
