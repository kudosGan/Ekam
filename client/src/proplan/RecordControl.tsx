import { useEffect, useState } from 'react';
import { Circle, Square } from 'lucide-react';
import { useRecorder } from './useRecorder';
import './RecordControl.css';

interface Props {
  /** Only the host and co-hosts may record. */
  canRecord: boolean;
  micStream: MediaStream | null;
  /** Tells the room so everyone sees the "recording" notice. */
  onChange: (recording: boolean) => void;
}

const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

/** Control-bar button plus the "record or not?" consent prompt. */
export default function RecordControl({ canRecord, micStream, onChange }: Props) {
  const rec = useRecorder(micStream);
  const [asking, setAsking] = useState(false);
  const recording = rec.state === 'recording';

  useEffect(() => {
    onChange(recording);
  }, [recording, onChange]);

  if (!canRecord) return null;

  const confirm = async () => {
    setAsking(false);
    await rec.start();
  };

  return (
    <>
      <button
        className={`rec-btn ${recording ? 'rec-btn--on' : ''}`}
        onClick={() => (recording ? rec.stop() : setAsking(true))}
        aria-label={recording ? 'Stop recording' : 'Record'}
        title={recording ? 'Stop recording' : 'Record this meeting (Pro)'}
      >
        {recording ? <Square size={20} /> : <Circle size={20} className="rec-btn__dot" />}
        <span className="rec-btn__label">{recording ? fmt(rec.seconds) : 'Record'}</span>
      </button>

      {asking && (
        <div className="rec-modal" role="dialog" aria-modal="true" aria-label="Record this meeting?">
          <div className="rec-modal__card">
            <h2 className="rec-modal__title">Record this meeting?</h2>
            <ul className="rec-modal__list">
              <li>Everyone in the meeting will see a recording notice.</li>
              <li>
                Your browser will ask what to share. Choose <strong>This tab</strong> and tick <strong>Share tab audio</strong>.
              </li>
              <li>The recording is saved on your computer as a .webm file when you stop. Nothing is uploaded.</li>
            </ul>
            {rec.error && <p className="rec-modal__error">{rec.error}</p>}
            <div className="rec-modal__actions">
              <button className="rec-modal__btn" onClick={() => setAsking(false)}>
                Not now
              </button>
              <button className="rec-modal__btn rec-modal__btn--primary" onClick={confirm}>
                Start recording
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
