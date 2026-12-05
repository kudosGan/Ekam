// Pro plan: waiting room. The host / co-hosts turn it on, then admit or deny each person who tries to join.
// The join-time check itself lives in ../index.js; it only ever triggers once a moderator has turned this on,
// which can only happen here, so without the Pro plan the waiting room is completely inert.

/**
 * @param {object} ctx
 * @param {(r: object, id: string) => void} ctx.admit   lets one waiting socket in (mints its join token)
 * @param {(r: object) => void} ctx.pushWaiting         sends the waiting list to the host and co-hosts
 */
export function registerWaitingRoom({ io, socket, room, isMod, admit, pushWaiting }) {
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
}
