import type { Card } from '../hooks/useAssistant';
import type { ChatMessage, TranscriptEntry } from './types';

const t = (ts: number) => new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

/** Meeting notes as Markdown: AI results (if any), full transcript, chat. */
export function buildNotesMarkdown(opts: { roomId: string; transcript: TranscriptEntry[]; chat: ChatMessage[]; cards: Card[] }): string {
  const { roomId, transcript, chat, cards } = opts;
  const out: string[] = [`# Meeting notes — ${roomId}`, '', `_Exported ${new Date().toLocaleString()}_`, ''];

  const ai = cards.filter((c) => !c.pending && !c.error && c.text.trim());
  if (ai.length) {
    out.push('## MurphyGAN AI', '');
    for (const c of ai) out.push(`### ${c.title}`, '', c.text.trim(), '');
  }

  out.push('## Transcript', '');
  out.push(...(transcript.length ? transcript.map((e) => `- **${e.name}** (${t(e.ts)}): ${e.text}`) : ['_No speech was transcribed._']), '');

  out.push('## Chat', '');
  out.push(...(chat.length ? chat.map((m) => `- **${m.name}** (${t(m.ts)}): ${m.text}`) : ['_No chat messages._']), '');
  return out.join('\n');
}

export function downloadText(filename: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/markdown;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
