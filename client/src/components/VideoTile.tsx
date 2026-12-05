import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Crown, Mic, MicOff, Maximize, Maximize2, Minimize, Minimize2, MonitorUp, Pin, PinOff } from 'lucide-react';
import RaiseHandArt from './RaiseHandArt';
import ReactionArt, { isArtReaction } from './ReactionArt';
import { useSpeaking } from '../hooks/useSpeaking';

/** Lets the grid learn who is speaking without each tile needing a prop. */
export const SpeakingContext = createContext<(id: string, speaking: boolean) => void>(() => undefined);

export interface TileData {
  id: string;
  name: string;
  stream: MediaStream | null;
  isLocal?: boolean;
  audio: boolean;
  video: boolean;
  screen: boolean;
  hand: boolean;
  isHost: boolean;
  reactions: { key: string; emoji: string }[];
  /** Host only: mute this person (if unmuted) or ask them to unmute (if muted). */
  hostAction?: () => void;
}

interface Props {
  tile: TileData;
  pinned: boolean;
  compact?: boolean;
  onPin: () => void;
  /** Collapse (spotlight) or restore (grid) this tile's large view. Omit when not applicable. */
  onResize?: { minimized: boolean; toggle: () => void };
}

/** Burst pattern for animated reactions: horizontal start (%), delay (s), sideways drift (px), size factor. */
const FLY = [
  { left: 8, delay: 0, dx: -30, scale: 1 },
  { left: 56, delay: 0.3, dx: 40, scale: 0.8 },
  { left: 30, delay: 0.6, dx: -50, scale: 0.9 },
  { left: 70, delay: 0.9, dx: 25, scale: 0.7 },
];

export default function VideoTile({ tile, pinned, compact, onPin, onResize }: Props) {
  const { name, stream, isLocal, audio, video, screen, hand, isHost, reactions, hostAction } = tile;
  const ref = useRef<HTMLVideoElement>(null);
  const speaking = useSpeaking(stream, audio);
  const reportSpeaking = useContext(SpeakingContext);
  useEffect(() => {
    if (!speaking) return;
    reportSpeaking(tile.id, true);
    const t = window.setInterval(() => reportSpeaking(tile.id, true), 1000); // keep "last spoke" fresh while talking
    return () => window.clearInterval(t);
  }, [speaking, reportSpeaking, tile.id]);
  const boxRef = useRef<HTMLDivElement>(null);
  const [full, setFull] = useState(false);

  useEffect(() => {
    const sync = () => setFull(document.fullscreenElement === boxRef.current);
    document.addEventListener('fullscreenchange', sync);
    return () => document.removeEventListener('fullscreenchange', sync);
  }, []);

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void boxRef.current?.requestFullscreen?.().catch(() => undefined);
  };
  const hoverBtn = 'rounded-md bg-black/60 p-1.5 text-white opacity-0 transition hover:bg-black/80 focus:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-100';

  useEffect(() => {
    const el = ref.current;
    if (el) el.srcObject = stream;
    return () => {
      if (el) el.srcObject = null;
    };
  }, [stream]);

  const showVideo = video && !!stream;
  return (
    <div
      ref={boxRef}
      className={`group relative min-h-0 overflow-hidden rounded-xl bg-surface transition-shadow ${
        speaking ? 'ring-4 ring-emerald-400' : 'ring-1 ring-surface-border'
      }`}
    >
      {/* Always mounted so remote audio keeps playing when the camera is off. Local is muted to avoid echo. */}
      <video
        ref={ref}
        autoPlay
        playsInline
        muted={isLocal}
        className={`h-full w-full ${screen ? 'object-contain' : 'object-cover'} ${isLocal && !screen ? '-scale-x-100' : ''} ${
          showVideo ? '' : 'invisible'
        }`}
      />
      {!showVideo && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div
            className={`flex items-center justify-center rounded-full bg-blue-600 font-semibold uppercase ${
              compact ? 'h-12 w-12 text-xl' : 'h-20 w-20 text-3xl'
            }`}
          >
            {name.trim().charAt(0) || '?'}
          </div>
        </div>
      )}

      {hand && (
        <div className="absolute left-2 top-2 rounded-xl bg-white/90 p-0.5 shadow" title="Hand raised">
          <RaiseHandArt size={compact ? 30 : 52} />
        </div>
      )}

      <div className="absolute right-2 top-2 flex gap-1">
        {onResize && (
          <button
            onClick={onResize.toggle}
            aria-label={onResize.minimized ? 'Enlarge' : 'Minimize'}
            title={onResize.minimized ? 'Enlarge' : 'Minimize'}
            className={hoverBtn}
          >
            {onResize.minimized ? <Maximize2 size={14} /> : <Minimize2 size={14} />}
          </button>
        )}
        {!compact && (
          <button onClick={toggleFullscreen} aria-label={full ? 'Exit full screen' : 'Full screen'} title={full ? 'Exit full screen' : 'Full screen'} className={hoverBtn}>
            {full ? <Minimize size={14} /> : <Maximize size={14} />}
          </button>
        )}
        <button onClick={onPin} aria-label={pinned ? 'Unpin' : 'Pin to spotlight'} title={pinned ? 'Unpin' : 'Pin to spotlight'} className={hoverBtn}>
          {pinned ? <PinOff size={14} /> : <Pin size={14} />}
        </button>
      </div>

      {/* floating reactions */}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-full overflow-hidden">
        {reactions.map((r, i) =>
          isArtReaction(r.emoji) ? (
            // a burst: several copies pop in one after another and fly up on different paths
            FLY.map((f, j) => (
              <span
                key={`${r.key}-${j}`}
                className="reaction-fly absolute"
                style={{
                  left: `${(f.left + i * 13) % 80}%`,
                  animationDelay: `${f.delay}s`,
                  ['--dx' as string]: `${f.dx}px`,
                }}
              >
                <ReactionArt id={r.emoji} size={Math.round((compact ? 40 : 72) * f.scale)} />
              </span>
            ))
          ) : (
            <span key={r.key} className="reaction-float absolute bottom-8 text-4xl" style={{ left: `${30 + ((i * 17) % 40)}%` }}>
              {r.emoji}
            </span>
          ),
        )}
      </div>

      {hostAction && !isLocal && (
        <button
          onClick={hostAction}
          aria-label={audio ? `Mute ${name}` : `Ask ${name} to unmute`}
          title={audio ? 'Mute' : 'Ask to unmute'}
          className={`absolute left-2 top-2 ${hoverBtn}`}
        >
          {audio ? <MicOff size={14} /> : <Mic size={14} />}
        </button>
      )}

      <div className="absolute bottom-2 left-2 flex items-center gap-1.5 rounded-md bg-black/60 px-2 py-1 text-xs">
        {isHost && <Crown size={12} className="text-amber-300" aria-label="Host" />}
        {!audio && <MicOff size={12} className="text-red-400" />}
        {screen && <MonitorUp size={12} className="text-blue-300" />}
        <span className="max-w-[10rem] truncate">
          {name}
          {isLocal ? ' (You)' : ''}
        </span>
      </div>
    </div>
  );
}
