import { useEffect, useState } from 'react';
import VideoTile, { type TileData } from './VideoTile';

interface Props {
  tiles: TileData[];
  pinnedId: string | null;
  onPin: (id: string | null) => void;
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

export default function VideoGrid({ tiles, pinnedId, onPin }: Props) {
  // Spotlight: an explicit pin wins; otherwise automatically spotlight whoever is sharing their screen.
  const narrow = useNarrow();
  const [minimizedId, setMinimizedId] = useState<string | null>(null);
  const candidate = tiles.length > 1 ? tiles.find((t) => t.id === pinnedId) ?? tiles.find((t) => t.screen) : undefined;
  // A minimized spotlight drops back into the normal grid until it is enlarged again.
  const spotlight = candidate && candidate.id !== minimizedId ? candidate : undefined;
  const pin = (id: string) => {
    setMinimizedId(null);
    onPin(id === pinnedId ? null : id);
  };

  if (spotlight) {
    const others = tiles.filter((t) => t !== spotlight);
    return (
      <div className="flex h-full w-full flex-col gap-3 p-3 md:flex-row">
        <div className="min-h-0 min-w-0 flex-1">
          <VideoTile
            tile={spotlight}
            pinned={spotlight.id === pinnedId}
            onPin={() => pin(spotlight.id)}
            onResize={{ minimized: false, toggle: () => setMinimizedId(spotlight.id) }}
          />
        </div>
        <div className="flex gap-3 overflow-auto md:w-48 md:flex-col">
          {others.map((t) => (
            <div key={t.id} className="aspect-video w-40 shrink-0 md:w-full">
              <VideoTile tile={t} compact pinned={false} onPin={() => pin(t.id)} />
            </div>
          ))}
        </div>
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
