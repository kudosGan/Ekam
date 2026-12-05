import { Crown, Hand, Mic, MicOff, UserMinus, Video, VideoOff, VolumeX } from 'lucide-react';
import PanelShell from './PanelShell';

export interface Row {
  id: string;
  name: string;
  isLocal?: boolean;
  isHost: boolean;
  audio: boolean;
  video: boolean;
  hand: boolean;
}

interface Props {
  rows: Row[];
  max: number;
  amHost: boolean;
  onMute: (id: string) => void;
  onAskUnmute: (id: string) => void;
  onMuteAll: () => void;
  onRemove: (id: string) => void;
  onClose: () => void;
}

export default function ParticipantsPanel({ rows, max, amHost, onMute, onAskUnmute, onMuteAll, onRemove, onClose }: Props) {
  return (
    <PanelShell title={`Participants (${rows.length}/${max})`} onClose={onClose}>
      {amHost && rows.length > 1 && (
        <div className="border-b border-surface-border p-3">
          <button className="btn btn-ghost w-full text-xs" onClick={onMuteAll}>
            <VolumeX size={14} /> Mute everyone else
          </button>
        </div>
      )}
      <ul className="space-y-1 p-3">
        {rows.map((r) => (
          <li key={r.id} className="group flex items-center gap-2 rounded-lg px-2 py-2 hover:bg-neutral-800">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-600 text-sm font-semibold uppercase">
              {r.name.charAt(0)}
            </div>
            <span className="flex-1 truncate text-sm">
              {r.name}
              {r.isLocal ? ' (You)' : ''}
            </span>
            {r.isHost && <Crown size={14} className="text-amber-300" aria-label="Host" />}
            {r.hand && <Hand size={14} className="text-amber-300" aria-label="Hand raised" />}
            {r.audio ? <Mic size={14} className="text-neutral-400" /> : <MicOff size={14} className="text-red-400" />}
            {r.video ? <Video size={14} className="text-neutral-400" /> : <VideoOff size={14} className="text-red-400" />}
            {amHost && !r.isLocal && (
              <span className="flex gap-1">
                <button
                  onClick={() => (r.audio ? onMute(r.id) : onAskUnmute(r.id))}
                  aria-label={r.audio ? `Mute ${r.name}` : `Ask ${r.name} to unmute`}
                  title={r.audio ? 'Mute' : 'Ask to unmute'}
                  className="rounded p-1 text-neutral-400 hover:bg-neutral-700 hover:text-white"
                >
                  {r.audio ? <VolumeX size={14} /> : <Mic size={14} />}
                </button>
                <button
                  onClick={() => window.confirm(`Remove ${r.name} from the meeting?`) && onRemove(r.id)}
                  aria-label={`Remove ${r.name}`}
                  title="Remove from meeting"
                  className="rounded p-1 text-neutral-400 hover:bg-red-600 hover:text-white"
                >
                  <UserMinus size={14} />
                </button>
              </span>
            )}
          </li>
        ))}
      </ul>
    </PanelShell>
  );
}
