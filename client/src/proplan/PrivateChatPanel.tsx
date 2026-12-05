import { useEffect, useRef, useState } from 'react';
import { Download, Paperclip, Send } from 'lucide-react';
import { proEmit, useProState, type ProMessage } from './store';
import './PrivateChatPanel.css';

export const MAX_FILE_BYTES = 2 * 1024 * 1024; // keep in sync with server/src/proplan/index.js

interface Props {
  selfId: string | null;
  people: { id: string; name: string }[]; // everyone except me
}

const fmtSize = (n = 0) => (n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${(n / 1024).toFixed(0)} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);
const SAFE_IMAGE = /^image\/(png|jpe?g|gif|webp)$/;

/** Private messages between two people, plus file sharing with one person or the whole meeting. */
export default function PrivateChatPanel({ selfId, people }: Props) {
  const { messages } = useProState();
  const [target, setTarget] = useState<string>('everyone');
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  // If the person we were talking to leaves, fall back to "Everyone".
  useEffect(() => {
    if (target !== 'everyone' && !people.some((p) => p.id === target)) setTarget('everyone');
  }, [people, target]);

  const thread = messages.filter((m: ProMessage) =>
    target === 'everyone' ? m.to === null : (m.from === selfId && m.to === target) || (m.from === target && m.to === selfId),
  );
  useEffect(() => endRef.current?.scrollIntoView({ block: 'end' }), [thread.length]);

  const send = () => {
    if (!text.trim() || target === 'everyone') return;
    proEmit('pro:dm', { to: target, text });
    setText('');
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    if (file.size > MAX_FILE_BYTES) return setError(`That file is too big. The limit is ${fmtSize(MAX_FILE_BYTES)}.`);
    proEmit('pro:file', { to: target === 'everyone' ? null : target, name: file.name, type: file.type, data: await file.arrayBuffer() });
    if (fileRef.current) fileRef.current.value = '';
  };

  return (
    <div className="pchat">
      <label className="pchat__to">
        <span>To</span>
        <select value={target} onChange={(e) => setTarget(e.target.value)}>
          <option value="everyone">Everyone (files only)</option>
          {people.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </label>

      <div className="pchat__list">
        {thread.length === 0 && (
          <p className="pchat__empty">{target === 'everyone' ? 'Files shared with everyone appear here.' : 'Messages here are private. Only you two can see them.'}</p>
        )}
        {thread.map((m) => {
          const mine = m.from === selfId;
          return (
            <div key={m.id} className={`pchat__msg ${mine ? 'is-mine' : ''}`}>
              <span className="pchat__who">{mine ? 'You' : m.name}</span>
              {m.kind === 'dm' ? (
                <p>{m.text}</p>
              ) : (
                <div className="pchat__file">
                  {m.url && SAFE_IMAGE.test(m.type ?? '') && <img src={m.url} alt={m.fname} />}
                  <a href={m.url} download={m.fname}>
                    <Download size={14} /> {m.fname} <small>({fmtSize(m.size)})</small>
                  </a>
                </div>
              )}
            </div>
          );
        })}
        <div ref={endRef} />
      </div>

      {error && <p className="pchat__error">{error}</p>}
      <div className="pchat__bar">
        <input ref={fileRef} type="file" hidden onChange={(e) => void onFile(e.target.files?.[0])} />
        <button className="pchat__icon" onClick={() => fileRef.current?.click()} aria-label="Attach a file" title="Send a file (up to 2 MB)">
          <Paperclip size={18} />
        </button>
        <input
          className="pchat__input"
          value={text}
          disabled={target === 'everyone'}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && send()}
          placeholder={target === 'everyone' ? 'Pick a person to message privately' : 'Private message'}
          maxLength={1000}
        />
        <button className="pchat__icon pchat__icon--send" onClick={send} disabled={target === 'everyone' || !text.trim()} aria-label="Send">
          <Send size={18} />
        </button>
      </div>
    </div>
  );
}
