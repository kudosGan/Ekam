import './RecordingBanner.css';

/** Shown to everyone while someone records, so nobody is recorded without knowing. */
export default function RecordingBanner({ by }: { by: string | null }) {
  if (!by) return null;
  return (
    <p className="rec-banner" role="status">
      <span className="rec-banner__dot" aria-hidden /> {by} is recording this meeting
    </p>
  );
}
