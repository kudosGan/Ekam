// Same origin by default: in dev Vite proxies /socket.io to the signaling server, in production the
// signaling server also serves the built client. Override with VITE_SERVER_URL for a split deployment.
export const SERVER_URL: string = import.meta.env.VITE_SERVER_URL || window.location.origin;

const env = import.meta.env;

// STUN is free but only works for ~80% of networks. Set VITE_TURN_URL (+ username/credential) to add a
// TURN relay for peers behind symmetric NATs / strict firewalls. Comma-separate several URLs if needed.
export const ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  ...(env.VITE_TURN_URL
    ? [
        {
          urls: env.VITE_TURN_URL.split(',').map((s) => s.trim()),
          username: env.VITE_TURN_USERNAME,
          credential: env.VITE_TURN_CREDENTIAL,
        } satisfies RTCIceServer,
      ]
    : []),
];

export const MAX_PARTICIPANTS = 6;

export function newRoomId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(bytes, (b) => (b % 36).toString(36)).join('') + Math.random().toString(36).slice(2, 5);
}

/** Accepts a bare room id or a full invite link. */
export function parseRoomId(input: string): string {
  const trimmed = input.trim();
  try {
    const url = new URL(trimmed);
    return url.searchParams.get('room') ?? trimmed;
  } catch {
    return trimmed;
  }
}

export function inviteLink(roomId: string): string {
  const url = new URL(window.location.href);
  url.search = '';
  url.searchParams.set('room', roomId);
  return url.toString();
}
