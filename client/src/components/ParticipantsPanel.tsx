import { Crown, Hand, ShieldCheck, ShieldOff, UserCog, Mic, MicOff, UserMinus, Video, VideoOff, VolumeX } from 'lucide-react';
import PanelShell from './PanelShell';

export interface Row {
  id: string;
  name: string;
  isLocal?: boolean;
  isHost: boolean;
  isCohost?: boolean;
  audio: boolean;
  video: boolean;
  hand: boolean;
}

interface Props {
  rows: Row[];
  max: number;
  amHost: boolean;
  /** host or co-host */
  amMod: boolean;
  onSetCohost: (id: string, on: boolean) => void;
  onTransferHost: (id: string) => void;
  onMute: (id: string) => void;
  onAskUnmute: (id: string) => void;
  waitingRoom: boolean;
  waiting: { id: string; name: string }[];
  onToggleWaitingRoom: (enabled: boolean) => void;
  onAdmit: (id: string) => void;
  onAdmitAll: () => void;
  onDeny: (id: string) => void;
  onMuteAll: () => void;
  onRemove: (id: string) => void;
  onClose: () => void;
}

export default function ParticipantsPanel({ rows, max, amHost, amMod, onSetCohost, onTransferHost, onMute, onAskUnmute, waitingRoom, waiting, onToggleWaitingRoom, onAdmit, onAdmitAll, onDeny, onMuteAll, onRemove, onClose }: Props) {
  return (
    <PanelShell title={`Participants (${rows.length}/${max})`} onClose={onClose}>
      {amMod && rows.length > 1 && (
        <div className="border-b border-surface-border p-3">
          <button className="btn btn-ghost w-full text-xs" onClick={onMuteAll}>
            <VolumeX size={14} /> Mute everyone else
          </button>
        </div>
      )}
      {amMod && (
        <div className="space-y-2 border-b border-surface-border p-3">
          <label className="flex cursor-pointer items-center justify-between text-sm">
            <span>Waiting room</span>
            <input type="checkbox" checked={waitingRoom} onChange={(e) => onToggleWaitingRoom(e.target.checked)} />
          </label>
          <p className="text-xs text-neutral-400">New people wait until you let them in. Turning it off admits everyone waiting.</p>
          {waiting.length > 0 && (
            <>
              <ul className="space-y-1">
                {waiting.map((w) => (
                  <li key={w.id} className="flex items-center gap-2 rounded-lg bg-neutral-800 px-2 py-1.5 text-sm">
                    <span className="flex-1 truncate">{w.name}</span>
                    <button className="rounded bg-emerald-600 px-2 py-0.5 text-xs hover:bg-emerald-500" onClick={() => onAdmit(w.id)}>Admit</button>
                    <button className="rounded bg-neutral-700 px-2 py-0.5 text-xs hover:bg-red-600" onClick={() => onDeny(w.id)}>Deny</button>
                  </li>
                ))}
              </ul>
              {waiting.length > 1 && <button className="btn btn-ghost w-full text-xs" onClick={onAdmitAll}>Admit all ({waiting.length})</button>}
            </>
          )}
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
            {r.isCohost && <ShieldCheck size={14} className="text-sky-300" aria-label="Co-host" />}
            {r.hand && <Hand size={14} className="text-amber-300" aria-label="Hand raised" />}
            {r.audio ? <Mic size={14} className="text-neutral-400" /> : <MicOff size={14} className="text-red-400" />}
            {r.video ? <Video size={14} className="text-neutral-400" /> : <VideoOff size={14} className="text-red-400" />}
            {amMod && !r.isLocal && !r.isHost && (
              <span className="flex gap-1">
                {amHost && (
                  <>
                    <button
                      onClick={() => onSetCohost(r.id, !r.isCohost)}
                      aria-label={r.isCohost ? `Remove ${r.name} as co-host` : `Make ${r.name} a co-host`}
                      title={r.isCohost ? 'Remove co-host' : 'Make co-host'}
                      className="rounded p-1 text-neutral-400 hover:bg-neutral-700 hover:text-white"
                    >
                      {r.isCohost ? <ShieldOff size={14} /> : <ShieldCheck size={14} />}
                    </button>
                    <button
                      onClick={() => window.confirm(`Make ${r.name} the host? You will become a co-host.`) && onTransferHost(r.id)}
                      aria-label={`Make ${r.name} the host`}
                      title="Make host"
                      className="rounded p-1 text-neutral-400 hover:bg-neutral-700 hover:text-white"
                    >
                      <UserCog size={14} />
                    </button>
                  </>
                )}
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
