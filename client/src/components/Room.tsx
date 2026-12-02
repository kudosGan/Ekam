import { useCallback, useMemo, useState } from 'react';
import { Copy, Check, Loader2 } from 'lucide-react';
import { MAX_PARTICIPANTS, inviteLink } from '../lib/config';
import type { Session } from '../lib/types';
import { useMeeting } from '../hooks/useMeeting';
import { useOllama } from '../hooks/useOllama';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition';
import VideoGrid from './VideoGrid';
import ControlBar, { type PanelId } from './ControlBar';
import ParticipantsPanel from './ParticipantsPanel';
import ChatPanel from './ChatPanel';
import AiPanel from './AiPanel';
import StatusScreen from './StatusScreen';

interface Props {
  session: Session;
  onLeave: () => void;
}

export default function Room({ session, onLeave }: Props) {
  const m = useMeeting(session);
  const ollama = useOllama();
  const [open, setOpen] = useState<Set<PanelId>>(new Set());
  const [copied, setCopied] = useState(false);

  const joined = m.status === 'joined';
  // Transcribe only our own mic, only while unmuted and joined; every client labels its own speech.
  const speech = useSpeechRecognition(joined && m.audioOn, m.sendTranscript);

  const peers = useMemo(() => Object.values(m.peers), [m.peers]);

  const togglePanel = useCallback((p: PanelId) => {
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(p)) next.delete(p);
      else next.add(p);
      return next;
    });
  }, []);
  const closePanel = (p: PanelId) => togglePanel(p);

  const leave = () => {
    m.leave(); // release camera/mic immediately, then navigate away
    onLeave();
  };

  const copy = async () => {
    await navigator.clipboard.writeText(inviteLink(session.roomId));
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  if (m.status === 'full') {
    return (
      <StatusScreen
        title="This meeting is full"
        action={<button className="btn btn-primary" onClick={onLeave}>Back to lobby</button>}
      >
        Room <span className="font-mono text-neutral-200">{session.roomId}</span> already has the maximum of {MAX_PARTICIPANTS} participants. Ask the host to
        free a spot, or start a new meeting.
      </StatusScreen>
    );
  }

  if (m.status === 'error') {
    return (
      <StatusScreen title="Couldn’t join" action={<button className="btn btn-primary" onClick={onLeave}>Back to lobby</button>}>
        {m.error ?? 'Something went wrong.'}
      </StatusScreen>
    );
  }

  if (m.status === 'connecting') {
    return (
      <StatusScreen title="Joining…" action={<button className="btn btn-ghost" onClick={leave}>Cancel</button>}>
        <Loader2 className="mx-auto animate-spin" />
      </StatusScreen>
    );
  }

  return (
    <div className="flex h-full flex-col bg-neutral-950">
      <header className="flex items-center justify-between border-b border-surface-border px-4 py-2 text-sm">
        <div className="flex items-center gap-2">
          <span className="font-semibold">Zoomie</span>
          <span className="text-neutral-500">·</span>
          <span className="font-mono text-neutral-300">{session.roomId}</span>
          <button onClick={copy} className="rounded p-1 text-neutral-400 hover:bg-neutral-700 hover:text-white" aria-label="Copy invite link" title="Copy invite link">
            {copied ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
          </button>
        </div>
        <span className="text-xs text-neutral-400">
          {peers.length + 1}/{MAX_PARTICIPANTS} in meeting
        </span>
      </header>

      {m.error && <p className="bg-red-500/10 px-4 py-1 text-xs text-red-300">{m.error}</p>}

      <div className="flex min-h-0 flex-1">
        <main className="min-w-0 flex-1">
          <VideoGrid selfName={session.name} localStream={m.localStream} audioOn={m.audioOn} videoOn={m.videoOn} sharing={m.sharing} peers={peers} />
        </main>

        {open.has('participants') && (
          <ParticipantsPanel selfName={session.name} audioOn={m.audioOn} videoOn={m.videoOn} peers={peers} max={MAX_PARTICIPANTS} onClose={() => closePanel('participants')} />
        )}
        {open.has('chat') && <ChatPanel messages={m.chat} selfId={m.selfId} onSend={m.sendChat} onClose={() => closePanel('chat')} />}
        {open.has('ai') && (
          <AiPanel
            transcript={m.transcript}
            chat={m.chat}
            selfId={m.selfId}
            config={ollama.config}
            status={ollama.status}
            setConfig={ollama.setConfig}
            recheck={ollama.recheck}
            speech={speech}
            onClose={() => closePanel('ai')}
          />
        )}
      </div>

      <ControlBar
        audioOn={m.audioOn}
        videoOn={m.videoOn}
        sharing={m.sharing}
        hasMic={m.hasMic}
        openPanels={open}
        participantCount={peers.length + 1}
        onToggleAudio={m.toggleAudio}
        onToggleVideo={m.toggleVideo}
        onToggleShare={m.toggleShare}
        onTogglePanel={togglePanel}
        onLeave={leave}
      />
    </div>
  );
}
