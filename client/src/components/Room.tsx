import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, UserPlus, WifiOff } from 'lucide-react';
import { AI_ENABLED, APP_NAME, MAX_PARTICIPANTS, TAGLINE } from '../lib/config';
import type { AuthError, Session } from '../lib/types';
import InviteModal from './InviteModal';
import { useMeeting } from '../hooks/useMeeting';
import { useOllama } from '../hooks/useOllama';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition';
import { useAssistant } from '../hooks/useAssistant';
import { buildNotesMarkdown, downloadText } from '../lib/notes';
import EndScreen from './EndScreen';
import MeetingClock from './MeetingClock';
import VideoGrid from './VideoGrid';
import type { TileData } from './VideoTile';
import { BreakoutBanner, ProGate, ProTools, RecordControl, RecordingBanner, useBreakoutFilter } from '../proplan';
import ControlBar, { type PanelId } from './ControlBar';
import ParticipantsPanel from './ParticipantsPanel';
import ChatPanel from './ChatPanel';
import ComingSoonPanel from './ComingSoonPanel';
import AiPanel from './AiPanel';
import StatusScreen from './StatusScreen';

interface Props {
  session: Session;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onLeave: () => void;
  onAuthFail: (e: AuthError) => void;
}

export default function Room({ session, theme, onToggleTheme, onLeave, onAuthFail }: Props) {
  const m = useMeeting({ ...session, onAuthError: onAuthFail });
  const ollama = useOllama(AI_ENABLED);
  const assistant = useAssistant(ollama.config, m.transcript, m.chat, ollama.recheck);
  const [open, setOpen] = useState<Set<PanelId>>(new Set());
  const [pinnedId, setPinnedId] = useState<string | null>(null);
  const [showInvite, setShowInvite] = useState(false);
  const [ended, setEnded] = useState(false);

  // The person who just created the meeting sees the invitation right away.
  const inviteShown = useRef(false);
  useEffect(() => {
    if (session.create && m.status === 'joined' && !inviteShown.current) {
      inviteShown.current = true;
      setShowInvite(true);
    }
  }, [session.create, m.status]);

  const joined = m.status === 'joined' && !ended;
  // Transcribe only our own mic, only while unmuted and joined; every client labels its own speech.
  const speech = useSpeechRecognition(AI_ENABLED && joined && m.audioOn, m.sendTranscript);

  const exportNotes = () =>
    downloadText(
      `meeting-${session.roomId}-${new Date().toISOString().slice(0, 10)}.md`,
      buildNotesMarkdown({ roomId: session.roomId, transcript: m.transcript, chat: m.chat, cards: assistant.cards }),
    );

  const peers = useMemo(() => Object.values(m.peers), [m.peers]);
  const selfKey = m.selfId ?? 'me';
  const amHost = !!m.selfId && m.hostId === m.selfId;
  const amMod = amHost || (!!m.selfId && m.cohostIds.includes(m.selfId)); // host or co-host: can moderate

  const tiles = useMemo<TileData[]>(() => {
    const rx = (id: string) => m.reactions.filter((r) => r.id === id).map(({ key, emoji }) => ({ key, emoji }));
    return [
      { id: selfKey, name: session.name, stream: m.localStream, isLocal: true, audio: m.audioOn, video: m.videoOn, screen: m.sharing, hand: m.handUp, isHost: amHost, isCohost: !amHost && amMod, reactions: rx(selfKey) },
      ...peers.map((p) => ({ id: p.id, name: p.name, stream: p.stream, audio: p.audio, video: p.video, screen: p.screen, hand: p.hand, isHost: p.id === m.hostId, isCohost: m.cohostIds.includes(p.id), reactions: rx(p.id), hostAction: amMod && p.id !== m.hostId ? () => (p.audio ? m.muteParticipant(p.id) : m.askUnmute(p.id)) : undefined })),
    ];
  }, [selfKey, session.name, m.localStream, m.audioOn, m.videoOn, m.sharing, m.handUp, m.reactions, m.hostId, m.cohostIds, amHost, amMod, peers, m.muteParticipant, m.askUnmute]);

  const shownTiles = useBreakoutFilter(tiles, selfKey);
  const rows = useMemo(() => tiles.map(({ id, name, isLocal, isHost, isCohost, audio, video, hand }) => ({ id, name, isLocal, isHost, isCohost, audio, video, hand })), [tiles]);

  const togglePanel = useCallback((p: PanelId) => {
    setOpen((prev) => {
      const next = new Set(prev);
      if (next.has(p)) next.delete(p);
      else next.add(p);
      return next;
    });
  }, []);

  const leave = () => {
    m.leave(); // release camera/mic immediately
    // If anything was said or typed, offer an automatic summary + notes before going back to the lobby.
    if (m.status === 'joined' && m.transcript.length + m.chat.length > 0) setEnded(true);
    else onLeave();
  };

  const back = <button className="btn btn-primary" onClick={onLeave}>Back to lobby</button>;

  if (ended) {
    return (
      <EndScreen roomId={session.roomId} assistant={assistant} status={ollama.status} transcript={m.transcript} chat={m.chat} onDone={onLeave} />
    );
  }

  if (m.status === 'full') {
    return (
      <StatusScreen title="This meeting is full" action={back}>
        Room <span className="font-mono text-neutral-200">{session.roomId}</span> already has the maximum of {MAX_PARTICIPANTS} participants. Ask the host to
        free a spot, or start a new meeting.
      </StatusScreen>
    );
  }
  if (m.status === 'kicked') {
    return <StatusScreen title="You were removed" action={back}>{m.error}</StatusScreen>;
  }
  if (m.status === 'error') {
    return <StatusScreen title="Couldn’t join" action={back}>{m.error ?? 'Something went wrong.'}</StatusScreen>;
  }
  if (m.status === 'waiting') {
    return (
      <StatusScreen title="Waiting for the host" action={<button className="btn btn-ghost" onClick={leave}>Leave</button>}>
        <p className="mb-3">The host will let you in shortly.</p>
        <Loader2 className="mx-auto animate-spin" />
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
      <header className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-surface-border px-3 py-2 pt-[max(0.5rem,env(safe-area-inset-top))] text-sm sm:px-4">
        <div className="flex min-w-0 items-center gap-2">
          <img src="/logo.png" alt="" className="h-8 w-8 shrink-0 rounded-md" />
          <div className="hidden shrink-0 leading-tight md:block" title={`${APP_NAME} — ${TAGLINE}`}>
            <p className="font-bold">{APP_NAME}</p>
            <p className="text-[10px] text-blue-400">{TAGLINE}</p>
          </div>
          <span className="hidden h-6 w-px bg-surface-border md:block" aria-hidden />
          <span className="truncate font-semibold">{m.title || APP_NAME}</span>
          <span className="text-neutral-500">·</span>
          <span className="shrink-0 font-mono text-neutral-300" title="Meeting ID">{session.roomId}</span>
          <button onClick={() => setShowInvite(true)} className="flex shrink-0 items-center gap-1 rounded-md bg-neutral-800 px-2 py-1 text-xs hover:bg-neutral-700" title="Invite people">
            <UserPlus size={14} /> Invite
          </button>
        </div>
        <div className="flex shrink-0 items-center gap-4">
          {m.startedAt && <MeetingClock startedAt={m.startedAt} />}
          <span className="hidden text-xs text-neutral-400 sm:inline">
            {peers.length + 1}/{MAX_PARTICIPANTS} in meeting
          </span>
        </div>
      </header>

      {m.status === 'reconnecting' && (
        <p className="flex items-center justify-center gap-2 bg-amber-500/15 px-4 py-1.5 text-xs text-amber-300" role="status">
          <WifiOff size={14} /> Connection lost — reconnecting…
        </p>
      )}
      <ProGate>
        <RecordingBanner by={m.recordingBy} />
        <BreakoutBanner selfId={m.selfId} />
      </ProGate>
      {amMod && m.waitingList.length > 0 && (
        <div className="flex flex-wrap items-center justify-center gap-3 bg-emerald-500/15 px-4 py-1.5 text-xs text-emerald-200" role="status">
          <span className="font-semibold">{m.waitingList[0].name}</span>
          {m.waitingList.length > 1 && <span>and {m.waitingList.length - 1} more</span>}
          <span>{m.waitingList.length > 1 ? 'are' : 'is'} waiting to join.</span>
          <button className="underline" onClick={() => m.admit(m.waitingList[0].id)}>Admit {m.waitingList.length > 1 ? 'first' : ''}</button>
          {m.waitingList.length > 1 && <button className="underline" onClick={m.admitAll}>Admit all</button>}
          <button className="underline" onClick={() => m.deny(m.waitingList[0].id)}>Deny</button>
        </div>
      )}
      {m.unmuteAsk && (
        <p className="flex items-center justify-center gap-3 bg-blue-500/15 px-4 py-1.5 text-xs text-blue-200" role="status">
          The host asked you to unmute.
          <button className="underline" onClick={() => { if (!m.audioOn) m.toggleAudio(); m.dismissUnmuteAsk(); }}>Unmute</button>
          <button className="underline" onClick={m.dismissUnmuteAsk}>Dismiss</button>
        </p>
      )}
      {m.error && m.status === 'joined' && <p className="bg-red-500/10 px-4 py-1 text-xs text-red-300">{m.error}</p>}

      <div className="flex min-h-0 flex-1">
        <main className="min-w-0 flex-1">
          <VideoGrid tiles={shownTiles} pinnedId={pinnedId} onPin={setPinnedId} amHost={amHost} roomLayout={m.roomLayout} onShareLayout={m.shareLayout} />
        </main>

        {open.has('participants') && (
          <ParticipantsPanel
            rows={rows}
            max={MAX_PARTICIPANTS}
            amHost={amHost}
            amMod={amMod}
            onSetCohost={m.setCohost}
            onTransferHost={m.transferHost}
            onMute={m.muteParticipant}
            onAskUnmute={m.askUnmute}
            waitingRoom={m.waitingRoom}
            waiting={m.waitingList}
            onToggleWaitingRoom={m.setWaitingRoomEnabled}
            onAdmit={m.admit}
            onAdmitAll={m.admitAll}
            onDeny={m.deny}
            onMuteAll={m.muteAll}
            onRemove={m.removeParticipant}
            onClose={() => togglePanel('participants')}
          />
        )}
        {open.has('chat') && <ChatPanel messages={m.chat} selfId={m.selfId} onSend={m.sendChat} onClose={() => togglePanel('chat')} />}
        {open.has('ai') && !AI_ENABLED && <ComingSoonPanel onClose={() => togglePanel('ai')} />}
        {open.has('ai') && AI_ENABLED && (
          <AiPanel
            assistant={assistant}
            onShare={m.sendChat}
            onExport={exportNotes}
            transcript={m.transcript}
            chat={m.chat}
            selfId={m.selfId}
            config={ollama.config}
            status={ollama.status}
            setConfig={ollama.setConfig}
            recheck={ollama.recheck}
            speech={speech}
            onClose={() => togglePanel('ai')}
          />
        )}
      </div>

      {showInvite && (
        <InviteModal host={session.name} title={m.title} roomId={session.roomId} password={session.password} onClose={() => setShowInvite(false)} />
      )}

      <ControlBar
        extra={
          <ProGate>
            <RecordControl canRecord={amMod} micStream={m.localStream} onChange={m.setRecording} />
            <ProTools selfId={m.selfId} amMod={amMod} people={rows.map((r) => ({ id: r.id, name: r.name }))} />
          </ProGate>
        }
        audioOn={m.audioOn}
        videoOn={m.videoOn}
        sharing={m.sharing}
        hasMic={m.hasMic}
        handUp={m.handUp}
        openPanels={open}
        participantCount={peers.length + 1}
        audioDeviceId={m.audioDeviceId}
        videoDeviceId={m.videoDeviceId}
        onToggleAudio={m.toggleAudio}
        onToggleVideo={m.toggleVideo}
        onToggleShare={m.toggleShare}
        onToggleHand={m.toggleHand}
        onReaction={m.sendReaction}
        onMic={m.switchMic}
        onCamera={m.switchCamera}
        onTogglePanel={togglePanel}
        theme={theme}
        onToggleTheme={onToggleTheme}
        onLeave={leave}
      />
    </div>
  );
}
