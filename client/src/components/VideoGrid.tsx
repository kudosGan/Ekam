import type { Peer } from '../lib/types';
import VideoTile from './VideoTile';

interface Props {
  selfName: string;
  localStream: MediaStream | null;
  audioOn: boolean;
  videoOn: boolean;
  sharing: boolean;
  peers: Peer[];
}

/** columns by participant count (1-6) */
const COLS = [1, 1, 2, 2, 2, 3, 3];

export default function VideoGrid({ selfName, localStream, audioOn, videoOn, sharing, peers }: Props) {
  const total = peers.length + 1;
  const cols = COLS[Math.min(total, 6)];
  const rows = Math.ceil(total / cols);

  return (
    <div
      className="grid h-full w-full gap-3 p-3"
      style={{
        gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
        gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
      }}
    >
      <VideoTile name={selfName} stream={localStream} isLocal audio={audioOn} video={videoOn} screen={sharing} />
      {peers.map((p) => (
        <VideoTile key={p.id} name={p.name} stream={p.stream} audio={p.audio} video={p.video} screen={p.screen} />
      ))}
    </div>
  );
}
