import { useEffect, useRef } from 'react';
import { Download, Loader2 } from 'lucide-react';
import type { Assistant } from '../hooks/useAssistant';
import type { OllamaStatus } from '../lib/ollama';
import type { ChatMessage, TranscriptEntry } from '../lib/types';
import { AI_ENABLED } from '../lib/config';
import { buildNotesMarkdown, downloadText } from '../lib/notes';

interface Props {
  roomId: string;
  assistant: Assistant;
  status: OllamaStatus;
  transcript: TranscriptEntry[];
  chat: ChatMessage[];
  onDone: () => void;
}

/** Shown after you leave a meeting that had content: auto-generates a summary + action items with local MurphyGAN. */
export default function EndScreen({ roomId, assistant, status, transcript, chat, onDone }: Props) {
  const { cards, busy, summarize, actionItems } = assistant;
  const started = useRef(false);

  useEffect(() => {
    if (!AI_ENABLED || started.current || status.state !== 'online') return;
    started.current = true;
    void (async () => {
      if (!cards.some((c) => c.kind === 'summary' && !c.error)) await summarize();
      if (!cards.some((c) => c.kind === 'actions' && !c.error)) await actionItems();
    })();
    // run once when Ollama is first seen online
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status.state]);

  const results = cards.filter((c) => c.kind !== 'question');
  const download = () =>
    downloadText(`meeting-${roomId}-${new Date().toISOString().slice(0, 10)}.md`, buildNotesMarkdown({ roomId, transcript, chat, cards }));

  return (
    <div className="flex h-full items-center justify-center overflow-y-auto p-4">
      <div className="w-full max-w-2xl space-y-4 rounded-2xl border border-surface-border bg-surface p-6">
        <div>
          <h1 className="text-xl font-semibold">You left the meeting</h1>
          <p className="text-sm text-neutral-400">
            {transcript.length} spoken lines · {chat.length} chat messages
          </p>
        </div>

        {AI_ENABLED && status.state === 'checking' && <p className="text-sm text-neutral-400">Checking for MurphyGAN…</p>}
        {AI_ENABLED && status.state !== 'online' && status.state !== 'checking' && (
          <p className="rounded-lg bg-amber-500/10 p-3 text-sm text-amber-300">
            MurphyGAN isn&apos;t available ({status.state === 'offline' ? 'Ollama unreachable' : 'model not installed'}), so no automatic summary. You can still download the raw notes.
          </p>
        )}

        {results.map((c) => (
          <div key={c.id} className="rounded-lg bg-surface-raised p-4 text-sm">
            <p className="mb-1 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-neutral-400">
              {c.title} {c.pending && <Loader2 size={12} className="animate-spin" />}
            </p>
            <p className={`whitespace-pre-wrap break-words ${c.error ? 'text-red-300' : ''}`}>{c.text || '…'}</p>
          </div>
        ))}

        <div className="flex justify-end gap-2">
          <button className="btn btn-ghost" onClick={download} disabled={busy}>
            <Download size={16} /> Download notes
          </button>
          <button className="btn btn-primary" onClick={onDone}>
            Back to lobby
          </button>
        </div>
      </div>
    </div>
  );
}
