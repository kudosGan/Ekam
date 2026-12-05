import { useSyncExternalStore } from 'react';

// Client-side state for the Pro plan features. The meeting hook forwards every `pro:*` socket event here
// (see handleProEvent) so the state is already up to date when a panel is opened.

export interface Poll {
  id: string;
  question: string;
  options: string[];
  open: boolean;
  counts: number[];
}
export interface Question {
  id: string;
  from: string;
  name: string;
  text: string;
  ups: number;
  upvoters: string[];
  answered: boolean;
  ts: number;
}
export interface ProMessage {
  id: string;
  kind: 'dm' | 'file';
  from: string;
  name: string;
  /** null = sent to everyone (files only) */
  to: string | null;
  text?: string;
  fname?: string;
  type?: string;
  size?: number;
  url?: string;
  ts: number;
}
export interface Stroke {
  sid: string;
  color: string;
  w: number;
  /** flat x,y pairs, each 0..1 of the board size */
  pts: number[];
}
export interface Breakouts {
  active: boolean;
  groups: { id: string; name: string }[];
  assign: Record<string, string>;
}
export interface ProState {
  polls: Poll[];
  myVotes: Record<string, number>;
  questions: Question[];
  messages: ProMessage[];
  strokes: Stroke[];
  bo: Breakouts;
}

let state: ProState = {
  polls: [],
  myVotes: {},
  questions: [],
  messages: [],
  strokes: [],
  bo: { active: false, groups: [], assign: {} },
};
const listeners = new Set<() => void>();
const set = (patch: Partial<ProState>) => {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
};

let emitter: (event: string, data?: unknown) => void = () => undefined;
/** Called by the meeting hook once the socket exists. */
export function bindProSocket(emit: (event: string, data?: unknown) => void) {
  emitter = emit;
}
export const proEmit = (event: string, data?: unknown) => emitter(event, data);

export function handleProEvent(event: string, args: unknown[]) {
  const d = args[0] as never;
  switch (event) {
    case 'pro:polls':
      return set({ polls: d });
    case 'pro:questions':
      return set({ questions: d });
    case 'pro:breakouts':
      return set({ bo: d });
    case 'pro:wb-sync':
      return set({ strokes: d });
    case 'pro:wb-seg':
      return applySeg(d);
    case 'pro:dm': {
      const m = d as { id: string; from: string; name: string; to: string; text: string; ts: number };
      return set({ messages: [...state.messages, { kind: 'dm', ...m }] });
    }
    case 'pro:file': {
      const m = d as { id: string; from: string; name: string; to: string | null; fname: string; type: string; size: number; data: ArrayBuffer; ts: number };
      const { data, ...rest } = m;
      // Downloaded as an opaque blob so a shared file can never run inside this page.
      const url = URL.createObjectURL(new Blob([data], { type: rest.type || 'application/octet-stream' }));
      return set({ messages: [...state.messages, { kind: 'file', ...rest, url }] });
    }
  }
}

function applySeg(s: Stroke) {
  const i = state.strokes.findIndex((x) => x.sid === s.sid);
  if (i < 0) return set({ strokes: [...state.strokes, { ...s, pts: [...s.pts] }] });
  state.strokes[i].pts.push(...s.pts);
  set({ strokes: [...state.strokes] });
}

// ---- actions used by the panels ----
export function proVote(id: string, option: number) {
  set({ myVotes: { ...state.myVotes, [id]: option } });
  proEmit('pro:poll-vote', { id, option });
}
/** Draws a stroke piece locally and shares it with the room. */
export function proDrawSeg(seg: Stroke) {
  applySeg(seg);
  proEmit('pro:wb-seg', seg);
}

export function useProState(): ProState {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    () => state,
  );
}
