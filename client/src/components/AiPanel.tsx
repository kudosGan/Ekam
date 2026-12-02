import { useEffect, useRef, useState } from 'react';
import { Settings, Send, ListChecks, FileText, Loader2, Square, Mic, Download, MessageSquareShare } from 'lucide-react';
import type { ChatMessage, TranscriptEntry } from '../lib/types';
import type { OllamaConfig, OllamaStatus } from '../lib/ollama';
import type { Assistant } from '../hooks/useAssistant';
import PanelShell from './PanelShell';
import SettingsModal from './SettingsModal';

interface Props {
  assistant: Assistant;
  transcript: TranscriptEntry[];
  chat: ChatMessage[];
  selfId: string | null;
  config: OllamaConfig;
  status: OllamaStatus;
  setConfig: (c: OllamaConfig) => void;
  recheck: () => void;
  speech: { supported: boolean; listening: boolean; error: string | null };
  onShare: (text: string) => void;
  onExport: () => void;
  onClose: () => void;
}

const STATUS_UI = {
  checking: { dot: 'bg-neutral-500 animate-pulse', label: 'Checking Ollama…' },
  online: { dot: 'bg-emerald-400', label: 'MurphyGAN ready' },
  'model-missing': { dot: 'bg-amber-400', label: 'Model not installed' },
  offline: { dot: 'bg-red-500', label: 'Ollama unreachable' },
} as const;

export default function AiPanel({ assistant, transcript, chat, selfId, config, status, setConfig, recheck, speech, onShare, onExport, onClose }: Props) {
  const { cards, busy, summarize, actionItems, ask, stop } = assistant;
  const [question, setQuestion] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const [shared, setShared] = useState<number | null>(null);
  const feedEndRef = useRef<HTMLDivElement>(null);
  const cardsEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => feedEndRef.current?.scrollIntoView({ block: 'end' }), [transcript.length]);
  useEffect(() => cardsEndRef.current?.scrollIntoView({ block: 'end' }), [cards]);

  const ui = STATUS_UI[status.state];
  const canRun = status.state === 'online' && !busy;
  const hasContent = transcript.length + chat.length > 0;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = question.trim();
    if (!q || !canRun) return;
    setQuestion('');
    void ask(q);
  };

  const share = (id: number, title: string, text: string) => {
    onShare(`🐶 MurphyGAN — ${title}\n${text}`);
    setShared(id);
    window.setTimeout(() => setShared((s) => (s === id ? null : s)), 1500);
  };

  return (
    <>
      <PanelShell
        title={
          <span className="flex items-center gap-2">
            <img src="/murphy-dog.png" alt="" className="h-6 w-6 rounded-full bg-white object-cover" />
            MurphyGAN AI Companion
          </span>
        }
        onClose={onClose}
        actions={
          <>
            <button onClick={onExport} aria-label="Download meeting notes" title="Download meeting notes (.md)" className="rounded p-1 text-neutral-400 hover:bg-neutral-700 hover:text-white">
              <Download size={16} />
            </button>
            <button onClick={() => setShowSettings(true)} aria-label="MurphyGAN settings" className="rounded p-1 text-neutral-400 hover:bg-neutral-700 hover:text-white">
              <Settings size={16} />
            </button>
          </>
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
          <button className="btn btn-ghost !px-2 text-xs" disabled={!canRun || !hasContent} onClick={() => void summarize()}>
            <FileText size={14} /> Summarize So Far
          </button>
          <button className="btn btn-ghost !px-2 text-xs" disabled={!canRun || !hasContent} onClick={() => void actionItems()}>
            <ListChecks size={14} /> Extract Action Items
          </button>
        </div>

        {/* Results + private Q&A */}
        <div className="min-h-[8rem] flex-1 space-y-3 p-3">
          {cards.length === 0 && (
            <p className="text-center text-xs text-neutral-500">
              Results and your private questions appear here. Only you see them until you choose to share one with the room.
            </p>
          )}
          {cards.map((c) => (
            <div key={c.id} className={`rounded-lg p-3 text-sm ${c.kind === 'question' ? 'bg-blue-600/20' : 'bg-surface-raised'}`}>
              <p className="mb-1 flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wide text-neutral-400">
                <span className="flex-1 truncate">{c.title}</span>
                {c.pending && <Loader2 size={12} className="animate-spin" />}
                {!c.pending && !c.error && c.kind !== 'question' && c.text && (
                  <button
                    onClick={() => share(c.id, c.title, c.text)}
                    className="flex items-center gap-1 rounded px-1 normal-case text-neutral-400 hover:bg-neutral-700 hover:text-white"
                    title="Post this to the meeting chat for everyone"
                  >
                    <MessageSquareShare size={12} /> {shared === c.id ? 'Shared' : 'Share'}
                  </button>
                )}
              </p>
              <p className={`whitespace-pre-wrap break-words ${c.error ? 'text-red-300' : 'text-neutral-100'}`}>{c.text || (c.pending ? '…' : '')}</p>
              {/* Answers to private questions can be shared too, since the asker decides */}
              {c.kind === 'question' && !c.pending && !c.error && c.text && (
                <button
                  onClick={() => share(c.id, c.title.replace(/^You:\s*/, 'Q: '), c.text)}
                  className="mt-2 flex items-center gap-1 text-[11px] text-neutral-400 hover:text-white"
                >
                  <MessageSquareShare size={12} /> {shared === c.id ? 'Shared' : 'Share answer with room'}
                </button>
              )}
            </div>
          ))}
          <div ref={cardsEndRef} />
        </div>

        <form onSubmit={submit} className="sticky bottom-0 flex gap-2 border-t border-surface-border bg-surface p-3">
          <input
            className="input"
            placeholder="Ask MurphyGAN… e.g. What did Sarah say about the deadline?"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            disabled={status.state !== 'online'}
          />
          {busy ? (
            <button type="button" className="btn btn-ghost px-3" onClick={stop} aria-label="Stop">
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
