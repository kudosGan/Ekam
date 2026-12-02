import { useEffect, useState } from 'react';
import { Clock } from 'lucide-react';

function format(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return h > 0 ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** Shows when the meeting started and how long it has been running. */
export default function MeetingClock({ startedAt }: { startedAt: number }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  const start = new Date(startedAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  return (
    <span className="flex shrink-0 items-center gap-1.5 text-xs text-neutral-400" title={`Meeting started at ${start}`}>
      <Clock size={13} />
      <span className="font-mono tabular-nums text-neutral-300">{format(now - startedAt)}</span>
      <span className="hidden sm:inline">· started {start}</span>
    </span>
  );
}
