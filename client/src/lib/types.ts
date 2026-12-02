export interface Peer {
  id: string;
  name: string;
  stream: MediaStream | null;
  audio: boolean;
  video: boolean;
  screen: boolean;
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
}

export type MeetingStatus = 'connecting' | 'joined' | 'full' | 'error';
