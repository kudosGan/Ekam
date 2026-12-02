import { Mic, MicOff, Video, VideoOff } from 'lucide-react';
import type { Peer } from '../lib/types';
import PanelShell from './PanelShell';

interface Props {
  selfName: string;
  audioOn: boolean;
  videoOn: boolean;
  peers: Peer[];
  max: number;
  onClose: () => void;
}

export default function ParticipantsPanel({ selfName, audioOn, videoOn, peers, max, onClose }: Props) {
  const rows = [{ id: 'me', name: `${selfName} (You)`, audio: audioOn, video: videoOn }, ...peers];
  return (
    <PanelShell title={`Participants (${rows.length}/${max})`} onClose={onClose}>
      <ul className="space-y-1 p-3">
        {rows.map((r) => (
          <li key={r.id} className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-neutral-800">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-600 text-sm font-semibold uppercase">
              {r.name.charAt(0)}
            </div>
            <span className="flex-1 truncate text-sm">{r.name}</span>
            {r.audio ? <Mic size={14} className="text-neutral-400" /> : <MicOff size={14} className="text-red-400" />}
            {r.video ? <Video size={14} className="text-neutral-400" /> : <VideoOff size={14} className="text-red-400" />}
          </li>
        ))}
      </ul>
    </PanelShell>
  );
}
