import { useEffect, useMemo, useRef, useState } from 'react';
import { Settings, Send, ListChecks, FileText, Loader2, Square, Mic } from 'lucide-react';
import type { ChatMessage, TranscriptEntry } from '../lib/types';
import { streamChat, type LlmMessage, type OllamaConfig, type OllamaStatus } from '../lib/ollama';
import { PROMPTS, SYSTEM_PROMPT, buildMeetingContext } from '../lib/context';
import PanelShell from './PanelShell';
import SettingsModal from './SettingsModal';

interface Props {
  transcript: TranscriptEntry[];
  chat: ChatMessage[];
  selfId: string | null;
  config: OllamaConfig;
  status: OllamaStatus;
  setConfig: (c: OllamaConfig) => void;
  recheck: () => void;
  speech: { supported: boolean; listening: boolean; error: string | null };
  onClose: () => void;
}

interface Card {
  id: number;
  title: string;
  text: string;
  pending: boolean;
  error?: boolean;
}

const STATUS_UI = {
  checking: { dot: 'bg-neutral-500 animate-pulse', label: 'Checking Ollama…' },
  online: { dot: 'bg-emerald-400', label: 'Llama ready' },
  'model-missing': { dot: 'bg-amber-400', label: 'Model not installed' },
  offline: { dot: 'bg-red-500', label: 'Ollama unreachable' },
} as const;

export default function AiPanel({ transcript, chat, selfId, config, status, setConfig, recheck, speech, onClose }: Props) {
  const [cards, setCards] = useState<Card[]>([]);
  const [history, setHistory] = useState<LlmMessage[]>([]); // private Q&A thread
  const [question, setQuestion] = useState('');
  const [busy, setBusy] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const idRef = useRef(0);
  const feedEndRef = useRef<HTMLDivElement>(null);
  const cardsEndRef = useRef<HTMLDivElement>(null);

  // Abort any in-flight generation when the panel closes / unmounts.
  useEffect(() => () => abortRef.current?.abort(), []);
  useEffect(() => feedEndRef.current?.scrollIntoView({ block: 'end' }), [transcript.length]);
  useEffect(() => cardsEndRef.current?.scrollIntoView({ block: 'end' }), [cards]);

  const ui = STATUS_UI[status.state];
  const canRun = status.state === 'online' && !busy;
  const hasContent = transcript.length + chat.length > 0;
  const context = useMemo(() => buildMeetingContext(transcript, chat), [transcript, chat]);

  const run = async (title: string, userPrompt: string, opts?: { keepHistory?: boolean }) => {
    const id = ++idRef.current;
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setBusy(true);
    setCards((c) => [...c, { id, title, text: '', pending: true }]);

    const meetingLog = context || '(Nothing has been said yet.)';
    const messages: LlmMessage[] = [
      { role: 'system', content: `${SYSTEM_PROMPT}\n\n=== MEETING LOG ===\n${meetingLog}\n=== END LOG ===` },
      ...(opts?.keepHistory ? history : []),
      { role: 'user', content: userPrompt },
    ];

    const patch = (p: Partial<Card>) => setCards((cs) => cs.map((c) => (c.id === id ? { ...c, ...p } : c)));
    try {
      const full = await streamChat(config, messages, (_t, f) => patch({ text: f }), ctrl.signal);
      patch({ pending: false });
      if (opts?.keepHistory) setHistory((h) => [...h, { role: 'user', content: userPrompt } as LlmMessage, { role: 'assistant', content: full } as LlmMessage].slice(-12));
    } catch (e) {
      const aborted = (e as Error).name === 'AbortError';
      patch({ pending: false, error: !aborted, text: aborted ? '(stopped)' : `Error: ${(e as Error).message}` });
    } finally {
      setBusy(false);
      recheck();
    }
  };

  const ask = (e: React.FormEvent) => {
    e.preventDefault();
    const q = question.trim();
    if (!q || !canRun) return;
    setQuestion('');
    void run(`You: ${q}`, q, { keepHistory: true });
  };

  return (
    <>
      <PanelShell
        title={
          <span className="flex items-center gap-2">
            Llama AI Companion
          </span>
        }
        onClose={onClose}
        actions={
          <button onClick={() => setShowSettings(true)} aria-label="Llama settings" className="rounded p-1 text-neutral-400 hover:bg-neutral-700 hover:text-white">
            <Settings size={16} />
          </button>
        }
      >
        {/* Status */}
        <div className="border-b border-surface-border px-4 py-2 text-xs">
          <button className="flex w-full items-center gap-2 text-left" onClick={() => setShowSettings(true)}>
            <span className={`h-2 w-2 rounded-full ${ui.dot}`} />
            <span className="flex-1">{ui.label}</span>
            <span className="text-neutral-500">{config.model}</span>
          </button>
          {status.state === 'offline' && (
            <p className="mt-1 text-neutral-500">
              Can&apos;t reach {config.baseUrl}. Start Ollama with <code className="text-emerald-300">OLLAMA_ORIGINS=&quot;*&quot;</code> or open settings.
            </p>
          )}
          {status.state === 'model-missing' && (
            <p className="mt-1 text-neutral-500">
              Run <code className="text-emerald-300">ollama pull {config.model}</code> or pick another model in settings.
            </p>
          )}
        </div>

        {/* Live transcript */}
        <section className="border-b border-surface-border">
          <h3 className="flex items-center gap-2 px-4 pb-1 pt-3 text-xs font-semibold uppercase tracking-wide text-neutral-400">
            Live transcript
            {speech.listening && <Mic size={12} className="text-emerald-400" />}
          </h3>
          {!speech.supported && <p className="px-4 pb-2 text-xs text-amber-300">Speech recognition isn&apos;t supported in this browser (use Chrome/Edge). Chat is still used as context.</p>}
          {speech.error && <p className="px-4 pb-2 text-xs text-amber-300">{speech.error}</p>}
          <div className="max-h-44 space-y-1.5 overflow-y-auto px-4 pb-3 text-xs">
            {transcript.length === 0 && <p className="text-neutral-500">Captions appear here as people speak.</p>}
            {transcript.map((t) => (
              <p key={t.id}>
                <span className={`font-semibold ${t.from === selfId ? 'text-blue-300' : 'text-emerald-300'}`}>{t.from === selfId ? 'You' : t.name}: </span>
                <span className="text-neutral-200">{t.text}</span>
              </p>
            ))}
            <div ref={feedEndRef} />
          </div>
        </section>

        {/* One-click actions */}
        <div className="grid grid-cols-2 gap-2 border-b border-surface-border p-3">
          <button className="btn btn-ghost !px-2 text-xs" disabled={!canRun || !hasContent} onClick={() => run('Summary so far', PROMPTS.summarize)}>
            <FileText size={14} /> Summarize So Far
          </button>
          <button className="btn btn-ghost !px-2 text-xs" disabled={!canRun || !hasContent} onClick={() => run('Action items', PROMPTS.actionItems)}>
            <ListChecks size={14} /> Extract Action Items
          </button>
        </div>

        {/* Results + private Q&A */}
        <div className="min-h-[8rem] flex-1 space-y-3 p-3">
          {cards.length === 0 && (
            <p className="text-center text-xs text-neutral-500">
              Results and your private questions appear here. Only you see them — nothing is sent to other participants.
            </p>
          )}
          {cards.map((c) => (
            <div key={c.id} className={`rounded-lg p-3 text-sm ${c.title.startsWith('You:') ? 'bg-blue-600/20' : 'bg-surface-raised'}`}>
              <p className="mb-1 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-neutral-400">
                {c.title}
                {c.pending && <Loader2 size={12} className="animate-spin" />}
              </p>
              <p className={`whitespace-pre-wrap break-words ${c.error ? 'text-red-300' : 'text-neutral-100'}`}>{c.text || (c.pending ? '…' : '')}</p>
            </div>
          ))}
          <div ref={cardsEndRef} />
        </div>

        <form onSubmit={ask} className="sticky bottom-0 flex gap-2 border-t border-surface-border bg-surface p-3">
          <input
            className="input"
            placeholder="Ask Llama… e.g. What did Sarah say about the deadline?"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            disabled={status.state !== 'online'}
          />
          {busy ? (
            <button type="button" className="btn btn-ghost px-3" onClick={() => abortRef.current?.abort()} aria-label="Stop">
              <Square size={16} />
            </button>
          ) : (
            <button type="submit" className="btn btn-primary px-3" disabled={!canRun || !question.trim()} aria-label="Ask">
              <Send size={16} />
            </button>
          )}
        </form>
      </PanelShell>

      {showSettings && <SettingsModal config={config} status={status} onSave={setConfig} onRecheck={recheck} onClose={() => setShowSettings(false)} />}
    </>
  );
}
