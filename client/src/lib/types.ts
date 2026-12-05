export interface Peer {
  id: string;
  name: string;
  stream: MediaStream | null;
  audio: boolean;
  video: boolean;
  screen: boolean;
  hand: boolean;
}

export interface ChatMessage {
  id: string;
  from: string;
  name: string;
  text: string;
  ts: number;
}

export interface TranscriptEntry {
  id: string;
  from: string;
  name: string;
  text: string;
  ts: number;
}

export interface Reaction {
  key: string;
  id: string; // sender socket id
  emoji: string;
}

export interface JoinPrefs {
  audio: boolean;
  video: boolean;
  audioDeviceId?: string;
  videoDeviceId?: string;
}

export interface Session {
  roomId: string;
  name: string;
  prefs: JoinPrefs;
  /** meeting password ('' = none) */
  password: string;
  /** meeting name chosen by the host when creating */
  title: string;
  /** true when this person is creating the meeting (allowed to start the room) */
  create: boolean;
}

/** Join failures that send the user back to the lobby with a message. */
export type AuthError = 'PASSWORD_REQUIRED' | 'WRONG_PASSWORD' | 'ROOM_NOT_FOUND' | 'LOCKED';

export const AUTH_MESSAGES: Record<AuthError, string> = {
  PASSWORD_REQUIRED: 'This meeting needs a password. Enter it below.',
  WRONG_PASSWORD: 'That password is incorrect. Check it and try again.',
  ROOM_NOT_FOUND: 'No meeting with that ID is running. Check the ID, or ask the host to start the meeting first.',
  LOCKED: 'Too many wrong passwords. Wait a minute and try again.',
};

export const isAuthError = (e: unknown): e is AuthError => typeof e === 'string' && e in AUTH_MESSAGES;

export type MeetingStatus = 'connecting' | 'waiting' | 'timeup' | 'joined' | 'reconnecting' | 'full' | 'kicked' | 'error';

