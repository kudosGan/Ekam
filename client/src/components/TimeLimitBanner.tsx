import { useEffect, useState } from 'react';
import { Timer } from 'lucide-react';
import './TimeLimitBanner.css';

const SHOW_WITHIN_MS = 15 * 60_000;

/** Counts down in the last 15 minutes before the meeting's time limit ends it. */
export default function TimeLimitBanner({ endsAt }: { endsAt: number | null }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (endsAt === null) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [endsAt]);

  if (endsAt === null) return null;
  const left = endsAt - now;
  if (left > SHOW_WITHIN_MS || left <= 0) return null;
  const mm = Math.floor(left / 60_000);
  const ss = String(Math.floor((left % 60_000) / 1000)).padStart(2, '0');
  return (
    <p className={`time-banner ${left <= 60_000 ? 'time-banner--urgent' : ''}`} role="status">
      <Timer size={14} /> This meeting ends in {mm}:{ss} because of its time limit.
    </p>
  );
}
