import type { ReactNode } from 'react';
import { Mic, MicOff, Video, VideoOff, MonitorUp, MonitorOff, Users, MessageSquare, Sparkles, PhoneOff } from 'lucide-react';

export type PanelId = 'participants' | 'chat' | 'ai';

interface Props {
  audioOn: boolean;
  videoOn: boolean;
  sharing: boolean;
  hasMic: boolean;
  openPanels: Set<PanelId>;
  participantCount: number;
  onToggleAudio: () => void;
  onToggleVideo: () => void;
  onToggleShare: () => void;
  onTogglePanel: (p: PanelId) => void;
  onLeave: () => void;
}

function Btn({ label, active, danger, disabled, onClick, children }: {
  label: string;
  active?: boolean;
  danger?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={label}
      aria-label={label}
      aria-pressed={active}
      className={`flex flex-col items-center gap-1 rounded-lg px-3 py-2 text-[11px] transition disabled:opacity-40 ${
        danger ? 'bg-red-600 text-white hover:bg-red-500' : active ? 'bg-blue-600/30 text-blue-300' : 'text-neutral-200 hover:bg-neutral-700'
      }`}
    >
      {children}
      <span>{label}</span>
    </button>
  );
}

export default function ControlBar(p: Props) {
  return (
    <div className="flex items-center justify-between border-t border-surface-border bg-neutral-900 px-4 py-2">
      <div className="flex gap-1">
        <Btn label={p.audioOn ? 'Mute' : 'Unmute'} disabled={!p.hasMic} onClick={p.onToggleAudio}>
          {p.audioOn ? <Mic size={20} /> : <MicOff size={20} className="text-red-400" />}
        </Btn>
        <Btn label={p.videoOn && !p.sharing ? 'Stop Video' : 'Start Video'} onClick={p.onToggleVideo}>
          {p.videoOn && !p.sharing ? <Video size={20} /> : <VideoOff size={20} className="text-red-400" />}
        </Btn>
      </div>

      <div className="flex gap-1">
        <Btn label={p.sharing ? 'Stop Share' : 'Share Screen'} active={p.sharing} onClick={p.onToggleShare}>
          {p.sharing ? <MonitorOff size={20} /> : <MonitorUp size={20} />}
        </Btn>
        <Btn label={`Participants (${p.participantCount})`} active={p.openPanels.has('participants')} onClick={() => p.onTogglePanel('participants')}>
          <Users size={20} />
        </Btn>
        <Btn label="Chat" active={p.openPanels.has('chat')} onClick={() => p.onTogglePanel('chat')}>
          <MessageSquare size={20} />
        </Btn>
        <Btn label="Llama AI" active={p.openPanels.has('ai')} onClick={() => p.onTogglePanel('ai')}>
          <Sparkles size={20} />
        </Btn>
      </div>

      <Btn label="Leave" danger onClick={p.onLeave}>
        <PhoneOff size={20} />
      </Btn>
    </div>
  );
}
