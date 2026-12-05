import { useCallback, useEffect, useRef, useState } from 'react';
import VideoTile, { SpeakingContext, type TileData } from './VideoTile';

interface Props {
  tiles: TileData[];
  pinnedId: string | null;
  onPin: (id: string | null) => void;
  amHost?: boolean;
  /** Latest layout the host pushed to the room (n changes on every push). */
  roomLayout?: { layout: string; n: number } | null;
  onShareLayout?: (layout: string) => void;
}

/** columns by participant count (0-12) */
const COLS = [1, 1, 2, 2, 2, 3, 3, 3, 3, 3, 4, 4, 4];

/** True on phone-sized viewports, where the grid uses fewer, taller columns. */
function useNarrow() {
  const query = '(max-width: 640px)';
  const [narrow, setNarrow] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setNarrow(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, []);
  return narrow;
}

type Layout = 'auto' | 'uniform' | 'fill' | 'speaker' | 'bottom' | 'float' | 'active' | 'flexible';
const LAYOUTS: { id: Layout; label: string }[] = [
  { id: 'auto', label: 'Auto' },
  { id: 'uniform', label: 'Uniform tiles (16:9)' },
  { id: 'fill', label: 'Fill screen' },
  { id: 'active', label: 'Active speaker (follows voice)' },
  { id: 'flexible', label: 'Flexible speaker (gallery after 15s quiet)' },
  { id: 'speaker', label: 'Spotlight + side strip' },
  { id: 'bottom', label: 'Spotlight + bottom strip' },
  { id: 'float', label: 'Spotlight, floating tiles' },
];
const GAP = 12;
const QUIET_MS = 15_000;

/** Largest equal 16:9 tile size that fits n tiles in a w x h box. */
function bestFit(n: number, w: number, h: number) {
  let best = { width: 0, height: 0 };
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols);
    const tw = Math.min((w - GAP * (cols + 1)) / cols, ((h - GAP * (rows + 1)) / rows) * (16 / 9));
    if (tw > best.width) best = { width: tw, height: (tw * 9) / 16 };
  }
  return { width: Math.max(0, Math.floor(best.width)), height: Math.max(0, Math.floor(best.height)) };
}

export default function VideoGrid(props: Props) {
  const [layout, setLayout] = useState<Layout>('auto');
  const [sync, setSync] = useState(false);
  const { amHost, roomLayout, onShareLayout, ...gridProps } = props;
  // The host's pushed layout applies to everyone else; they can still pick their own afterwards.
  useEffect(() => {
    if (!amHost && roomLayout && LAYOUTS.some((l) => l.id === roomLayout.layout)) setLayout(roomLayout.layout as Layout);
  }, [roomLayout, amHost]);
  const choose = (l: Layout) => {
    setLayout(l);
    if (amHost && sync) onShareLayout?.(l);
  };
  const [speaker, setSpeaker] = useState<Speaker>(null);
  const reportSpeaking = useCallback((id: string) => setSpeaker((s) => (s && s.id === id && Date.now() - s.at < 1000 ? s : { id, at: Date.now() })), []);
  return (
    <div className="relative h-full w-full">
      <SpeakingContext.Provider value={reportSpeaking}>
        <Inner {...gridProps} layout={layout} speaker={speaker} />
      </SpeakingContext.Provider>
      {props.tiles.length > 1 && (
        <div className="absolute right-4 top-4 z-10 flex items-center gap-2">
        {amHost && (
          <label className="flex items-center gap-1 rounded-lg border border-white/10 bg-black/60 px-2 py-1 text-xs text-white backdrop-blur">
            <input
              type="checkbox"
              checked={sync}
              onChange={(e) => {
                setSync(e.target.checked);
                if (e.target.checked) onShareLayout?.(layout);
              }}
            />
            For everyone
          </label>
        )}
        <select
          value={layout}
          onChange={(e) => choose(e.target.value as Layout)}
          aria-label="Layout"
          className="rounded-lg border border-white/10 bg-black/60 px-2 py-1 text-xs text-white backdrop-blur"
        >
          {LAYOUTS.map((l) => (
            <option key={l.id} value={l.id}>
              {l.label}
            </option>
          ))}
        </select>
        </div>
      )}
    </div>
  );
}

type Speaker = { id: string; at: number } | null;

function Inner({ tiles, pinnedId, onPin, layout, speaker }: Props & { layout: Layout; speaker: Speaker }) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [, tick] = useState(0);
  // Re-render once the quiet period passes so the flexible layout can fall back to the gallery.
  useEffect(() => {
    if (layout !== 'flexible' || !speaker) return;
    const t = window.setTimeout(() => tick((n) => n + 1), Math.max(0, speaker.at + QUIET_MS - Date.now()) + 50);
    return () => window.clearTimeout(t);
  }, [layout, speaker]);
  const followSpeaker = layout === 'active' || layout === 'flexible';
  const speakerTile = followSpeaker && speaker && (layout === 'active' || Date.now() - speaker.at < QUIET_MS) ? tiles.find((t) => t.id === speaker.id) : undefined;
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setSize({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    setSize({ w: el.clientWidth, h: el.clientHeight });
    return () => ro.disconnect();
  }, [layout, tiles.length > 4]);

  // Spotlight: an explicit pin wins; otherwise automatically spotlight whoever is sharing their screen.
  const narrow = useNarrow();
  const [minimizedId, setMinimizedId] = useState<string | null>(null);
  const candidate =
    tiles.length > 1
      ? tiles.find((t) => t.id === pinnedId) ?? tiles.find((t) => t.screen) ?? speakerTile ?? (layout === 'active' ? tiles[0] : undefined) ?? (layout === 'speaker' || layout === 'bottom' || layout === 'float' ? tiles[0] : undefined)
      : undefined;
  // A minimized spotlight drops back into the normal grid until it is enlarged again.
  const spotlight = candidate && candidate.id !== minimizedId ? candidate : undefined;
  const pin = (id: string) => {
    setMinimizedId(null);
    onPin(id === pinnedId ? null : id);
  };

  if (spotlight) {
    const others = tiles.filter((t) => t !== spotlight);
    const main = (
      <VideoTile
        tile={spotlight}
        pinned={spotlight.id === pinnedId}
        onPin={() => pin(spotlight.id)}
        onResize={{ minimized: false, toggle: () => setMinimizedId(spotlight.id) }}
      />
    );
    if (layout === 'float') {
      return (
        <div className="relative h-full w-full p-3">
          {main}
          <div className="absolute bottom-6 right-6 flex max-w-[70%] gap-2 overflow-x-auto">
            {others.map((t) => (
              <div key={t.id} className="aspect-video w-32 shrink-0 shadow-lg md:w-44">
                <VideoTile tile={t} compact pinned={false} onPin={() => pin(t.id)} />
              </div>
            ))}
          </div>
        </div>
      );
    }
    const bottom = layout === 'bottom' || followSpeaker;
    return (
      <div className={`flex h-full w-full gap-3 p-3 ${bottom ? 'flex-col' : 'flex-col md:flex-row'}`}>
        <div className="min-h-0 min-w-0 flex-1">{main}</div>
        <div className={`flex gap-3 overflow-auto ${bottom ? 'h-28 shrink-0 md:h-32' : 'md:w-48 md:flex-col'}`}>
          {others.map((t) => (
            <div key={t.id} className={`aspect-video shrink-0 ${bottom ? 'h-full' : 'w-40 md:w-full'}`}>
              <VideoTile tile={t} compact pinned={false} onPin={() => pin(t.id)} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  const uniform = layout === 'uniform' || (layout === 'flexible' && !candidate) || (layout === 'auto' && tiles.length > 4);
  if (uniform) {
    const fit = bestFit(tiles.length, size.w, size.h);
    return (
      <div ref={boxRef} className="flex h-full w-full flex-wrap content-center items-center justify-center gap-3 overflow-auto p-3">
        {fit.width > 0 &&
          tiles.map((t) => (
            <div key={t.id} style={{ width: fit.width, height: fit.height }} className="shrink-0">
              <VideoTile tile={t} pinned={false} onPin={() => pin(t.id)} />
            </div>
          ))}
      </div>
    );
  }

  const cols = narrow ? (tiles.length <= 2 ? 1 : tiles.length <= 6 ? 2 : 3) : COLS[Math.min(tiles.length, COLS.length - 1)];
  const rows = Math.ceil(tiles.length / cols);
  return (
    <div
      className="grid h-full w-full gap-3 p-3"
      style={{
        gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
        gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
      }}
    >
      {tiles.map((t) => (
        <VideoTile
          key={t.id}
          tile={t}
          pinned={false}
          onPin={() => pin(t.id)}
          onResize={t.id === candidate?.id ? { minimized: true, toggle: () => setMinimizedId(null) } : undefined}
        />
      ))}
    </div>
  );
}
