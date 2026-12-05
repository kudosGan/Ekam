import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { Crown, Mic, ShieldCheck, MicOff, Maximize, Maximize2, Minimize, Minimize2, MonitorUp, Pin, PinOff } from 'lucide-react';
import RaiseHandArt from './RaiseHandArt';
import ReactionArt, { isArtReaction } from './ReactionArt';
import { useSpeaking } from '../hooks/useSpeaking';
import './VideoTile.css';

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
  isCohost?: boolean;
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
  const hoverBtn = 'video-tile__btn';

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
      className={`video-tile ${speaking ? 'video-tile--speaking' : ''}`}
    >
      {/* Always mounted so remote audio keeps playing when the camera is off. Local is muted to avoid echo. */}
      <video
        ref={ref}
        autoPlay
        playsInline
        muted={isLocal}
        className={`video-tile__video ${screen ? 'video-tile__video--screen' : ''} ${isLocal && !screen ? 'video-tile__video--mirrored' : ''} ${
          showVideo ? '' : 'video-tile__video--hidden'
        }`}
      />
      {!showVideo && (
        <div className="video-tile__placeholder">
          <div
            className={`video-tile__avatar ${compact ? 'video-tile__avatar--compact' : ''}`}
          >
            {name.trim().charAt(0) || '?'}
          </div>
        </div>
      )}

      {hand && (
        <div className="video-tile__hand" title="Hand raised">
          <RaiseHandArt size={compact ? 30 : 52} />
        </div>
      )}

      <div className="video-tile__actions">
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
      <div className="video-tile__reactions">
        {reactions.map((r, i) =>
          isArtReaction(r.emoji) ? (
            // a burst: several copies pop in one after another and fly up on different paths
            FLY.map((f, j) => (
              <span
                key={`${r.key}-${j}`}
                className="reaction-fly video-tile__fly"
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
            <span key={r.key} className="reaction-float video-tile__emoji" style={{ left: `${30 + ((i * 17) % 40)}%` }}>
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
          className={`${hoverBtn} video-tile__btn--host`}
        >
          {audio ? <MicOff size={14} /> : <Mic size={14} />}
        </button>
      )}

      <div className="video-tile__label">
        {isHost && <Crown size={12} className="video-tile__icon--host" aria-label="Host" />}
        {tile.isCohost && <ShieldCheck size={12} className="video-tile__icon--cohost" aria-label="Co-host" />}
        {!audio && <MicOff size={12} className="video-tile__icon--muted" />}
        {screen && <MonitorUp size={12} className="video-tile__icon--screen" />}
        <span className="video-tile__name">
          {name}
          {isLocal ? ' (You)' : ''}
        </span>
      </div>
    </div>
  );
}
