export const SERVER_URL: string =
  import.meta.env.VITE_SERVER_URL || `${window.location.protocol}//${window.location.hostname}:3001`;

// STUN only. For peers behind symmetric NATs / strict firewalls add a TURN server here.
export const ICE_SERVERS: RTCIceServer[] = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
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
