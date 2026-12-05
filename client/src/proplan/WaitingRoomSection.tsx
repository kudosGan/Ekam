import './WaitingRoomSection.css';

export interface Waiter {
  id: string;
  name: string;
}

interface Props {
  enabled: boolean;
  waiting: Waiter[];
  onToggle: (enabled: boolean) => void;
  onAdmit: (id: string) => void;
  onAdmitAll: () => void;
  onDeny: (id: string) => void;
}

/** Host / co-host controls shown at the top of the Participants panel (Pro plan). */
export default function WaitingRoomSection({ enabled, waiting, onToggle, onAdmit, onAdmitAll, onDeny }: Props) {
  return (
    <div className="wr">
      <label className="wr__toggle">
        <span>Waiting room</span>
        <input type="checkbox" checked={enabled} onChange={(e) => onToggle(e.target.checked)} />
      </label>
      <p className="wr__hint">New people wait until you let them in. Turning it off admits everyone waiting.</p>
      {waiting.length > 0 && (
        <>
          <ul className="wr__list">
            {waiting.map((w) => (
              <li key={w.id} className="wr__item">
                <span className="wr__name">{w.name}</span>
                <button className="wr__btn wr__btn--admit" onClick={() => onAdmit(w.id)}>
                  Admit
                </button>
                <button className="wr__btn wr__btn--deny" onClick={() => onDeny(w.id)}>
                  Deny
                </button>
              </li>
            ))}
          </ul>
          {waiting.length > 1 && (
            <button className="wr__all" onClick={onAdmitAll}>
              Admit all ({waiting.length})
            </button>
          )}
        </>
      )}
    </div>
  );
}
