export const MAX_PARTICIPANTS = 6;
const HISTORY_LIMIT = 500;

/** @type {Map<string, {hostId: string | null, participants: Map<string, object>, chat: object[], transcript: object[]}>} */
const rooms = new Map();

const ROOM_ID_RE = /^[a-zA-Z0-9_-]{3,64}$/;

export function isValidRoomId(id) {
  return typeof id === 'string' && ROOM_ID_RE.test(id);
}

export function cleanName(name) {
  const n = typeof name === 'string' ? name.trim().slice(0, 40) : '';
  return n || 'Guest';
}

export function cleanText(text, max = 2000) {
  return typeof text === 'string' ? text.trim().slice(0, max) : '';
}

export function getRoom(roomId) {
  return rooms.get(roomId);
}

/**
 * Tries to add a participant. The capacity check and insert happen
 * synchronously, so two simultaneous joins can never exceed the cap.
 * The first person in an empty room becomes host.
 */
export function addParticipant(roomId, participant) {
  let room = rooms.get(roomId);
  if (!room) {
    room = { hostId: null, participants: new Map(), chat: [], transcript: [] };
    rooms.set(roomId, room);
  }
  if (room.participants.size >= MAX_PARTICIPANTS) return { ok: false, error: 'ROOM_FULL' };
  const peers = [...room.participants.values()];
  room.participants.set(participant.id, participant);
  if (!room.hostId) room.hostId = participant.id;
  return { ok: true, room, peers };
}

/** Removes a participant. Returns the new hostId if the host changed (else undefined). */
export function removeParticipant(roomId, socketId) {
  const room = rooms.get(roomId);
  if (!room) return undefined;
  room.participants.delete(socketId);
  if (room.participants.size === 0) {
    rooms.delete(roomId);
    return undefined;
  }
  if (room.hostId === socketId) {
    room.hostId = room.participants.keys().next().value; // longest-present participant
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
