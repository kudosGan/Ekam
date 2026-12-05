import { useMemo } from 'react';
import { useProState } from './store';

/**
 * While breakout rooms are running, keeps only the tiles of people in my own group. Tiles that are not rendered
 * do not play audio, so each group effectively only sees and hears itself.
 */
export function useBreakoutFilter<T extends { id: string }>(tiles: T[], selfId: string | null): T[] {
  const { bo } = useProState();
  return useMemo(() => {
    const mine = selfId ? bo.assign[selfId] : undefined;
    if (!bo.active || !mine) return tiles;
    return tiles.filter((t) => t.id === selfId || bo.assign[t.id] === mine);
  }, [tiles, bo, selfId]);
}

/** Name of the group I am currently in, or null when breakouts are off. */
export function useMyBreakoutName(selfId: string | null): string | null {
  const { bo } = useProState();
  const mine = selfId ? bo.assign[selfId] : undefined;
  return bo.active && mine ? bo.groups.find((g) => g.id === mine)?.name ?? null : null;
}
