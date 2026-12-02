import type { ChatMessage, TranscriptEntry } from './types';

const MAX_CONTEXT_CHARS = 14000; // keep well inside small-model context windows

const time = (ts: number) => new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

/** Merges transcript + chat chronologically into a plain-text meeting log (newest content wins on truncation). */
export function buildMeetingContext(transcript: TranscriptEntry[], chat: ChatMessage[]): string {
  const lines = [
    ...transcript.map((t) => ({ ts: t.ts, line: `[${time(t.ts)}] ${t.name} (spoke): ${t.text}` })),
    ...chat.map((c) => ({ ts: c.ts, line: `[${time(c.ts)}] ${c.name} (chat): ${c.text}` })),
  ]
    .sort((a, b) => a.ts - b.ts)
    .map((l) => l.line);

  let out = lines.join('\n');
  if (out.length > MAX_CONTEXT_CHARS) {
    out = '[…earlier part of the meeting omitted…]\n' + out.slice(out.length - MAX_CONTEXT_CHARS);
  }
  return out;
}

export const SYSTEM_PROMPT =
  'You are MurphyGAN, a concise, accurate AI assistant embedded in a live video meeting. ' +
  'You only know what is in the meeting log provided. Speaker names are authoritative. ' +
  'If the log does not contain the answer, say so instead of guessing. Keep answers short and use bullet points where helpful.';

export const PROMPTS = {
  summarize:
    'Summarize the meeting so far as a bulleted list of key points and decisions. Group by topic if there are several. Max ~8 bullets.',
  actionItems:
    'Extract all action items from the meeting so far. Format each as a bullet: "- **Owner**: task (deadline if mentioned)". ' +
    'If no owner was stated write "Unassigned". If there are no action items, say so.',
};
