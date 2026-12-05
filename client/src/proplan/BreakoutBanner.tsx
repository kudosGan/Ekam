import { useMyBreakoutName } from './useBreakoutFilter';
import './BreakoutBanner.css';

/** Tells people which breakout room they are in. */
export default function BreakoutBanner({ selfId }: { selfId: string | null }) {
  const name = useMyBreakoutName(selfId);
  return name ? (
    <p className="bo-banner" role="status">
      You are in <strong>{name}</strong>. Only people in this room can see and hear you.
    </p>
  ) : null;
}
