import { useEffect, useRef, useState } from 'react';
import { Send, Smile } from 'lucide-react';
import type { ChatMessage } from '../lib/types';
import PanelShell from './PanelShell';
import ReactionArt, { ART_REACTIONS, isArtReaction } from './ReactionArt';

/** Reactions travel in chat text as [art:dog] etc. and are drawn as still icons. */
function MessageText({ text }: { text: string }) {
  const parts = text.split(/(\[art:[a-z]+\])/g);
  const onlyIcons = parts.every((p) => !p.trim() || /^\[art:[a-z]+\]$/.test(p));
  return (
    <>
      {parts.map((part, i) => {
        const id = /^\[(art:[a-z]+)\]$/.exec(part)?.[1];
        return id && isArtReaction(id) ? <ReactionArt key={i} id={id} size={onlyIcons ? 52 : 28} still /> : part;
      })}
    </>
  );
}

interface Props {
  messages: ChatMessage[];
  selfId: string | null;
  onSend: (text: string) => void;
  onClose: () => void;
}

export default function ChatPanel({ messages, selfId, onSend, onClose }: Props) {
  const [text, setText] = useState('');
  const [picker, setPicker] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [messages.length]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    onSend(text);
    setText('');
  };

  return (
    <PanelShell title="Chat" onClose={onClose}>
      <div className="flex-1 space-y-3 overflow-y-auto p-3">
        {messages.length === 0 && <p className="pt-6 text-center text-xs text-neutral-500">No messages yet.</p>}
        {messages.map((m) => {
          const mine = m.from === selfId;
          return (
            <div key={m.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
              <span className="mb-0.5 text-[10px] text-neutral-500">
                {mine ? 'You' : m.name} · {new Date(m.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
              </span>
              <p className={`max-w-[85%] whitespace-pre-wrap break-words rounded-lg px-3 py-2 text-sm ${mine ? 'bg-blue-600' : 'bg-surface-raised'}`}>
                <MessageText text={m.text} />
              </p>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>
      <form onSubmit={submit} className="relative flex gap-2 border-t border-surface-border p-3">
        {picker && (
          <>
            <div className="fixed inset-0 z-30" onClick={() => setPicker(false)} />
            <div className="absolute bottom-full left-3 right-3 z-40 mb-1 flex flex-wrap justify-center gap-1 rounded-xl border border-surface-border bg-surface p-2 shadow-xl">
              {ART_REACTIONS.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  title={r.label}
                  aria-label={`Add ${r.label}`}
                  onClick={() => {
                    setText((t) => `${t}[${r.id}]`);
                    setPicker(false);
                    inputRef.current?.focus();
                  }}
                  className="rounded-lg p-1 transition hover:bg-neutral-700"
                >
                  <ReactionArt id={r.id} size={40} still />
                </button>
              ))}
            </div>
          </>
        )}
        <button type="button" className="btn btn-ghost px-2" aria-label="Add reaction" title="Add reaction" onClick={() => setPicker((v) => !v)}>
          <Smile size={18} />
        </button>
        <input ref={inputRef} className="input" placeholder="Message everyone…" maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn btn-primary px-3" type="submit" aria-label="Send">
          <Send size={16} />
        </button>
      </form>
    </PanelShell>
  );
}
