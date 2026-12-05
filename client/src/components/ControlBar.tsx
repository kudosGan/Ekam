import { useRef, useState, type ReactNode } from 'react';
import { Mic, MicOff, Video, VideoOff, MonitorUp, MonitorOff, Users, MessageSquare, PhoneOff, Settings2, Sun, Moon } from 'lucide-react';
import RaiseHandArt from './RaiseHandArt';
import ReactionArt, { ART_REACTIONS } from './ReactionArt';
import DeviceMenu from './DeviceMenu';

export type PanelId = 'participants' | 'chat' | 'ai';

interface Props {
  audioOn: boolean;
  videoOn: boolean;
  sharing: boolean;
  hasMic: boolean;
  handUp: boolean;
  openPanels: Set<PanelId>;
  participantCount: number;
  audioDeviceId: string;
  videoDeviceId: string;
  onToggleAudio: () => void;
  onToggleVideo: () => void;
  onToggleShare: () => void;
  onToggleHand: () => void;
  onReaction: (emoji: string) => void;
  onMic: (id: string) => void;
  onCamera: (id: string) => void;
  onTogglePanel: (p: PanelId) => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onLeave: () => void;
  /** Extra controls (e.g. Pro plan recording) placed before the People button. */
  extra?: ReactNode;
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
      className={`flex min-h-11 min-w-11 flex-col items-center justify-center gap-1 rounded-lg px-2 py-2 text-[11px] transition lg:px-3 disabled:opacity-40 ${
        danger ? 'bg-red-600 text-white hover:bg-red-500' : active ? 'bg-blue-600/30 text-blue-300' : 'text-neutral-200 hover:bg-neutral-700'
      }`}
    >
      {children}
      <span className="hidden whitespace-nowrap lg:block">{label}</span>
    </button>
  );
}

export default function ControlBar(p: Props) {
  const [menu, setMenu] = useState<'devices' | 'reactions' | null>(null);
  const close = () => setMenu(null);
  const barRef = useRef<HTMLDivElement>(null);
  // Phones/tablets (and some browsers) cannot capture the screen; hide the button instead of failing on click.
  const canShare = typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getDisplayMedia;
  // The bar scrolls horizontally (overflow-x-auto), which would clip a popup positioned inside it,
  // so the reaction picker is fixed to the viewport just above the bar instead.
  const pickerBottom = (barRef.current?.offsetHeight ?? 64) + 8;

  return (
    <div ref={barRef} className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 border-t border-surface-border bg-neutral-900 px-2 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:flex-nowrap md:justify-between md:overflow-x-auto md:px-4">
      <div className="relative flex flex-wrap justify-center gap-1 md:flex-nowrap">
        <Btn label={p.audioOn ? 'Mute' : 'Unmute'} disabled={!p.hasMic} onClick={p.onToggleAudio}>
          {p.audioOn ? <Mic size={20} /> : <MicOff size={20} className="text-red-400" />}
        </Btn>
        <Btn label={p.videoOn && !p.sharing ? 'Stop Video' : 'Start Video'} onClick={p.onToggleVideo}>
          {p.videoOn && !p.sharing ? <Video size={20} /> : <VideoOff size={20} className="text-red-400" />}
        </Btn>
        <Btn label="Devices" active={menu === 'devices'} onClick={() => setMenu(menu === 'devices' ? null : 'devices')}>
          <Settings2 size={20} />
        </Btn>
        {menu === 'devices' && (
          <DeviceMenu audioDeviceId={p.audioDeviceId} videoDeviceId={p.videoDeviceId} onMic={p.onMic} onCamera={p.onCamera} onClose={close} bottom={pickerBottom} />
        )}
      </div>

      <div className="relative flex flex-wrap justify-center gap-1 md:flex-nowrap">
        {canShare && (
          <Btn label={p.sharing ? 'Stop Share' : 'Share Screen'} active={p.sharing} onClick={p.onToggleShare}>
            {p.sharing ? <MonitorOff size={20} /> : <MonitorUp size={20} />}
          </Btn>
        )}
        <Btn label={p.handUp ? 'Lower Hand' : 'Raise Hand'} active={p.handUp} onClick={p.onToggleHand}>
          <RaiseHandArt size={26} animated={p.handUp} />
        </Btn>
        <Btn label="React" active={menu === 'reactions'} onClick={() => setMenu(menu === 'reactions' ? null : 'reactions')}>
          <img src="/react-icon.png" alt="" className="h-5 w-5 rounded-full object-cover" />
        </Btn>
        {menu === 'reactions' && (
          <>
            <div className="fixed inset-0 z-30" onClick={close} />
            <div style={{ bottom: pickerBottom }} className="fixed left-1/2 z-40 flex max-w-[calc(100vw-1rem)] -translate-x-1/2 flex-col items-center gap-1 rounded-2xl border border-surface-border bg-surface p-2 shadow-xl">
              <div className="flex flex-wrap justify-center gap-1">
                {ART_REACTIONS.map((r) => (
                  <button
                    key={r.id}
                    onClick={() => {
                      p.onReaction(r.id);
                      close();
                    }}
                    className="react-pick rounded-xl p-1 transition hover:scale-110 hover:bg-neutral-700"
                    aria-label={`React: ${r.label}`}
                    title={r.label}
                  >
                    <ReactionArt id={r.id} size={44} />
                  </button>
                ))}
              </div>
            </div>
          </>
        )}
        {p.extra}
        <Btn label={`People (${p.participantCount})`} active={p.openPanels.has('participants')} onClick={() => p.onTogglePanel('participants')}>
          <Users size={20} />
        </Btn>
        <Btn label="Chat" active={p.openPanels.has('chat')} onClick={() => p.onTogglePanel('chat')}>
          <MessageSquare size={20} />
        </Btn>
        <Btn label="MurphyGAN" active={p.openPanels.has('ai')} onClick={() => p.onTogglePanel('ai')}>
          <span className="relative inline-flex h-5 w-5">
            <img src="/murphygan.png" alt="" className="h-5 w-5 rounded-full object-cover" />
            <img src="/murphy-dog.png" alt="" className="absolute -bottom-1 -right-1.5 h-3 w-3 rounded-full bg-white object-cover ring-1 ring-neutral-900" />
          </span>
        </Btn>
      </div>

      <div className="flex gap-1">
        <Btn label={p.theme === 'dark' ? 'Day mode' : 'Night mode'} onClick={p.onToggleTheme}>
          {p.theme === 'dark' ? <Sun size={20} /> : <Moon size={20} />}
        </Btn>
        <Btn label="Leave" danger onClick={p.onLeave}>
          <PhoneOff size={20} />
        </Btn>
      </div>
    </div>
  );
}
