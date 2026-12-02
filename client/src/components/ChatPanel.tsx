import { useEffect, useRef, useState } from 'react';
import { Send } from 'lucide-react';
import type { ChatMessage } from '../lib/types';
import PanelShell from './PanelShell';

interface Props {
  messages: ChatMessage[];
  selfId: string | null;
  onSend: (text: string) => void;
  onClose: () => void;
}

export default function ChatPanel({ messages, selfId, onSend, onClose }: Props) {
  const [text, setText] = useState('');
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
                {m.text}
              </p>
            </div>
          );
        })}
        <div ref={endRef} />
      </div>
      <form onSubmit={submit} className="flex gap-2 border-t border-surface-border p-3">
        <input className="input" placeholder="Message everyone…" maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn btn-primary px-3" type="submit" aria-label="Send">
          <Send size={16} />
        </button>
      </form>
    </PanelShell>
  );
}
