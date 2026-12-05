import { PRO_PLAN_ENABLED } from '../proplan/config';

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

export const APP_NAME = 'Ekam';
export const TAGLINE = 'One platform. Everyone connected.';

/**
 * MurphyGAN (the local Ollama assistant) is part of the Pro plan (see ../proplan/config.ts). While it is off, the app never contacts Ollama, never starts
 * speech recognition and never sends transcript lines, so it adds no load to a meeting. Its control-bar icon always stays; without Pro it opens a "coming soon" panel.
 */
export const AI_ENABLED = PRO_PLAN_ENABLED;

export const MAX_PARTICIPANTS = 12; // keep in sync with server/src/rooms.js

export function newRoomId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  return Array.from(bytes, (b) => (b % 36).toString(36)).join('') + Math.random().toString(36).slice(2, 5);
}

/** Random 6-digit meeting password. */
export function newPassword(): string {
  const n = crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000;
  return String(n).padStart(6, '0');
}

/** Accepts a bare room id or a full invite link (`?room=ID#pwd=PASSWORD`). */
export function parseInvite(input: string): { roomId: string; password?: string } {
  const trimmed = input.trim();
  try {
    const url = new URL(trimmed);
    const roomId = url.searchParams.get('room') ?? trimmed;
    const password = new URLSearchParams(url.hash.replace(/^#/, '')).get('pwd') ?? undefined;
    return { roomId, password };
  } catch {
    return { roomId: trimmed };
  }
}

/**
 * The password goes in the URL *fragment* (#pwd=…), which browsers never send to the server,
 * so it does not end up in server or proxy logs.
 */
export function inviteLink(roomId: string, password = ''): string {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('room', roomId);
  return url.toString() + (password ? `#pwd=${encodeURIComponent(password)}` : '');
}

export function inviteText(opts: { host: string; title: string; roomId: string; password: string }): string {
  const lines = [`${opts.host} is inviting you to an Ekam meeting.`, ''];
  if (opts.title) lines.push(`Meeting: ${opts.title}`);
  lines.push(`Meeting ID: ${opts.roomId}`);
  if (opts.password) lines.push(`Password: ${opts.password}`);
  lines.push('', `Join: ${inviteLink(opts.roomId, opts.password)}`);
  return lines.join('\n');
}
