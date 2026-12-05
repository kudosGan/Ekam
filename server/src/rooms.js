import { markActive, markIdle } from './limits.js';
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';

export const MAX_PARTICIPANTS = 12; // keep in sync with client/src/lib/config.ts
const HISTORY_LIMIT = 500;
export const MAX_PASSWORD_LEN = 64;

/** @type {Map<string, {title: string, pw: {salt: Buffer, hash: Buffer} | null, hostId: string | null, participants: Map<string, object>, chat: object[], transcript: object[]}>} */
const rooms = new Map();

const ROOM_ID_RE = /^[a-zA-Z0-9_-]{3,64}$/;

export function isValidRoomId(id) {
  return typeof id === 'string' && ROOM_ID_RE.test(id);
}

export function cleanName(name) {
  const n = typeof name === 'string' ? name.trim().slice(0, 40) : '';
  return n || 'Guest';
}

export function cleanTitle(title) {
  return typeof title === 'string' ? title.trim().slice(0, 80) : '';
}

export function cleanPassword(password) {
  return typeof password === 'string' ? password.slice(0, MAX_PASSWORD_LEN) : '';
}

export function cleanText(text, max = 2000) {
  return typeof text === 'string' ? text.trim().slice(0, max) : '';
}

/** All rooms (used by the time-limit ticker). */
export function listRooms() {
  return rooms;
}

export function getRoom(roomId) {
  return rooms.get(roomId);
}

// ---- passwords: only a salted scrypt hash is kept, never the password itself ----
function hashPassword(password) {
  if (!password) return null;
  const salt = randomBytes(16);
  return { salt, hash: scryptSync(password, salt, 32) };
}

function passwordMatches(pw, attempt) {
  const candidate = scryptSync(attempt, pw.salt, 32);
  return timingSafeEqual(candidate, pw.hash);
}

// ---- brute-force protection: 5 wrong passwords => 60s lockout for that client + room ----
const MAX_FAILURES = 5;
const LOCKOUT_MS = 60_000;
/** @type {Map<string, {count: number, until: number}>} */
const attempts = new Map();

export function isLocked(key) {
  const a = attempts.get(key);
  return !!a && a.until > Date.now();
}

export function recordFailure(key) {
  const a = attempts.get(key) ?? { count: 0, until: 0 };
  if (a.until && a.until <= Date.now()) {
    a.count = 0;
    a.until = 0;
  }
  a.count += 1;
  if (a.count >= MAX_FAILURES) a.until = Date.now() + LOCKOUT_MS;
  attempts.set(key, a);
}

export function clearFailures(key) {
  attempts.delete(key);
}

setInterval(() => {
  const now = Date.now();
  for (const [k, a] of attempts) if (a.until && a.until <= now) attempts.delete(k);
}, 60_000).unref();

/**
 * Tries to add a participant. Password check, capacity check and insert all happen synchronously, so two
 * simultaneous joins can never exceed the cap. A room is only created when `create` is set; the first person in
 * becomes host and their title/password define the room.
 */
export function addParticipant(roomId, participant, { create = false, title = '', password = '' } = {}) {
  let room = rooms.get(roomId);
  if (!room) {
    if (!create) return { ok: false, error: 'ROOM_NOT_FOUND' };
    room = { startedAt: Date.now(), title, pw: hashPassword(password), hostId: null, participants: new Map(), chat: [], transcript: [], waitingRoom: false, waiting: new Map(), tokens: new Set(), cohosts: new Set(), recorders: new Map() };
    rooms.set(roomId, room);
  } else if (room.pw) {
    if (!password) return { ok: false, error: 'PASSWORD_REQUIRED' };
    if (!passwordMatches(room.pw, password)) return { ok: false, error: 'WRONG_PASSWORD' };
  }
  if (room.participants.size >= MAX_PARTICIPANTS) return { ok: false, error: 'ROOM_FULL' };
  room.emptySince = null;
  const peers = [...room.participants.values()];
  room.participants.set(participant.id, participant);
  markActive(room);
  if (!room.hostId) room.hostId = participant.id;
  return { ok: true, room, peers };
}

/** How long an empty meeting stays joinable (default 6 hours). */
const EMPTY_ROOM_TTL_MS = Number(process.env.ROOM_TTL_MS) || 6 * 60 * 60_000;
setInterval(() => {
  const now = Date.now();
  for (const [id, r] of rooms) if (r.participants.size === 0 && r.emptySince && now - r.emptySince > EMPTY_ROOM_TTL_MS) rooms.delete(id);
}, 60_000).unref();

/** Password check only (no insert). Returns an error code or null. Used before parking someone in the waiting room. */
export function checkAccess(roomId, password = '') {
  const room = rooms.get(roomId);
  if (!room) return 'ROOM_NOT_FOUND';
  if (room.pw) {
    if (!password) return 'PASSWORD_REQUIRED';
    if (!passwordMatches(room.pw, password)) return 'WRONG_PASSWORD';
  }
  return null;
}

/** Removes a participant. Returns the new hostId if the host changed (else undefined). */
export function removeParticipant(roomId, socketId) {
  const room = rooms.get(roomId);
  if (!room) return undefined;
  room.participants.delete(socketId);
  room.cohosts.delete(socketId);
  if (room.participants.size === 0) {
    // Keep the empty room around so people can rejoin (refresh, dropped connection, late joiner).
    room.hostId = null;
    room.emptySince = Date.now();
    markIdle(room);
    return undefined;
  }
  if (room.hostId === socketId) {
    // a co-host takes over first, otherwise the longest-present participant
    room.hostId = [...room.participants.keys()].find((id) => room.cohosts.has(id)) ?? room.participants.keys().next().value;
    room.cohosts.delete(room.hostId);
    return room.hostId;
  }
  return undefined;
}

export function pushHistory(list, item) {
  list.push(item);
  if (list.length > HISTORY_LIMIT) list.splice(0, list.length - HISTORY_LIMIT);
}

export function stats() {
  return { rooms: rooms.size, participants: [...rooms.values()].reduce((n, r) => n + r.participants.size, 0) };
}
