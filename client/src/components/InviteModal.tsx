import { useEffect, useState } from 'react';
import { Check, Copy, Link2, X } from 'lucide-react';
import { inviteLink, inviteText } from '../lib/config';

interface Props {
  host: string;
  title: string;
  roomId: string;
  password: string;
  onClose: () => void;
}

export default function InviteModal({ host, title, roomId, password, onClose }: Props) {
  const [copied, setCopied] = useState<'text' | 'link' | null>(null);
  const text = inviteText({ host, title, roomId, password });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const copy = async (what: 'text' | 'link') => {
    await navigator.clipboard.writeText(what === 'text' ? text : inviteLink(roomId, password));
    setCopied(what);
    window.setTimeout(() => setCopied(null), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-label="Invite people"
        className="w-full max-w-md space-y-4 rounded-2xl border border-surface-border bg-surface p-5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <h3 className="font-semibold">Invite people</h3>
          <button onClick={onClose} aria-label="Close" className="rounded p-1 text-neutral-400 hover:bg-neutral-700">
            <X size={16} />
          </button>
        </div>

        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          {title && (
            <>
              <dt className="text-neutral-500">Meeting</dt>
              <dd className="truncate">{title}</dd>
            </>
          )}
          <dt className="text-neutral-500">Meeting ID</dt>
          <dd className="font-mono">{roomId}</dd>
          <dt className="text-neutral-500">Password</dt>
          <dd className="font-mono">{password || <span className="font-sans text-neutral-500">none</span>}</dd>
        </dl>

        <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-all rounded-lg bg-neutral-900 p-3 text-xs text-neutral-300">{text}</pre>

        <div className="flex gap-2">
          <button className="btn btn-primary flex-1" onClick={() => void copy('text')}>
            {copied === 'text' ? <Check size={16} /> : <Copy size={16} />} {copied === 'text' ? 'Copied' : 'Copy invitation'}
          </button>
          <button className="btn btn-ghost flex-1" onClick={() => void copy('link')}>
            {copied === 'link' ? <Check size={16} /> : <Link2 size={16} />} {copied === 'link' ? 'Copied' : 'Copy link only'}
          </button>
        </div>
        <p className="text-xs text-neutral-500">The link includes the password, so anyone you send it to can join without typing it.</p>
      </div>
    </div>
  );
}
