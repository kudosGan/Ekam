// Meeting time limits.
//
//   Free plan: 2 hours per meeting.   Pro plan: 4 hours per meeting.
//
// Time counts only while at least one person is in the meeting (an empty room waiting to be rejoined is not
// "running"). Enforced on the server: people get warnings at 15 / 5 / 1 minutes, then everyone is disconnected
// and the meeting is closed.

const minutes = (value, fallback) => {
  const n = Number(value);
  return (Number.isFinite(n) && n > 0 ? n : fallback) * 60_000;
};

export const LIMITS = {
  freeMs: minutes(process.env.MEETING_LIMIT_FREE_MIN, 120),
  proMs: minutes(process.env.MEETING_LIMIT_PRO_MIN, 240),
};

const WARN_AT_MIN = [15, 5, 1];
const TICK_MS = Number(process.env.LIMIT_TICK_MS) || 5000;

/**
 * Which plan a meeting is on. Today the whole server is either free or Pro (PRO_PLAN=1). When real accounts
 * exist, return the plan of the meeting's host here and everything else follows.
 */
export function planOf(_room) {
  return process.env.PRO_PLAN === '1' ? 'pro' : 'free';
}

export const limitMsFor = (room) => (planOf(room) === 'pro' ? LIMITS.proMs : LIMITS.freeMs);

/** Milliseconds this meeting has been running (people present). */
export function usedMs(room, now = Date.now()) {
  return (room.activeMs ?? 0) + (room.activeSince ? now - room.activeSince : 0);
}

export const remainingMs = (room, now = Date.now()) => limitMsFor(room) - usedMs(room, now);

/** Clock bookkeeping, called by rooms.js when the room gains its first person / loses its last. */
export function markActive(room, now = Date.now()) {
  if (!room.activeSince) room.activeSince = now;
}
export function markIdle(room, now = Date.now()) {
  if (room.activeSince) {
    room.activeMs = (room.activeMs ?? 0) + (now - room.activeSince);
    room.activeSince = null;
  }
}

/**
 * MONTHLY LIMIT: left for the developer to switch on later.
 *
 * The idea is "N hours of meetings per month" per account. That needs something this app does not have yet
 * (accounts and somewhere to store usage), so this hook always allows. To enable it:
 *   1. identify who is starting the meeting (an account id from your sign-in),
 *   2. add up their meeting time this month (usedMs() of each meeting they hosted, saved when it ends),
 *   3. return true here when it is over MONTHLY_LIMIT_HOURS (0 = no limit).
 * The join handler already calls this when a meeting is created and reports MONTHLY_LIMIT to the client.
 */
export const MONTHLY_LIMIT_HOURS = Number(process.env.MONTHLY_LIMIT_HOURS) || 0;
export function monthlyQuotaExceeded(_account) {
  return false;
}

/** Warns, then closes meetings that ran out of time. */
export function startLimitTicker(io, listRooms) {
  setInterval(() => {
    const now = Date.now();
    for (const [id, room] of listRooms()) {
      if (room.closed || room.participants.size === 0) continue;
      const left = remainingMs(room, now);

      if (left <= 0) {
        room.closed = true;
        const payload = { limitMs: limitMsFor(room), plan: planOf(room) };
        io.to(id).emit('time-up', payload);
        for (const wid of room.waiting?.keys() ?? []) io.to(wid).emit('denied', { reason: 'ended' });
        room.waiting?.clear();
        setTimeout(() => io.in(id).disconnectSockets(true), 1500); // let the message arrive first
        continue;
      }

      // Tell everyone once per threshold (only the smallest one crossed, so a late tick does not spam).
      room.warned ??= new Set();
      const crossed = WARN_AT_MIN.filter((m) => left <= m * 60_000 && !room.warned.has(m));
      if (crossed.length) {
        crossed.forEach((m) => room.warned.add(m));
        io.to(id).emit('time-warning', { remainingMs: left });
      }
    }
  }, TICK_MS).unref();
}
