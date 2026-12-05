import { useState } from 'react';
import { proEmit, useProState } from './store';
import './Breakouts.css';

interface Props {
  selfId: string | null;
  amMod: boolean;
  people: { id: string; name: string }[]; // everyone including me
}

/** Breakout rooms: the host splits people into small groups; each group only sees and hears itself. */
export default function Breakouts({ selfId, amMod, people }: Props) {
  const { bo } = useProState();
  const [count, setCount] = useState(2);
  const mine = selfId ? bo.assign[selfId] : undefined;

  if (!bo.active) {
    return (
      <div className="bo">
        {amMod ? (
          <>
            <p className="bo__hint">Split everyone into small groups. People are shuffled in evenly, and you can move them afterwards.</p>
            <label className="bo__row">
              Number of rooms
              <select value={count} onChange={(e) => setCount(Number(e.target.value))}>
                {[2, 3, 4, 5, 6, 7, 8].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            <button className="bo__btn bo__btn--primary" disabled={people.length < 2} onClick={() => proEmit('pro:bo-start', { count })}>
              Start breakout rooms
            </button>
          </>
        ) : (
          <p className="bo__hint">The host can split the meeting into breakout rooms. You will be moved automatically.</p>
        )}
      </div>
    );
  }

  return (
    <div className="bo">
      {mine && <p className="bo__me">You are in {bo.groups.find((g) => g.id === mine)?.name}</p>}
      {bo.groups.map((g) => {
        const members = people.filter((p) => bo.assign[p.id] === g.id);
        return (
          <section key={g.id} className={`bo__group ${g.id === mine ? 'is-mine' : ''}`}>
            <h3>
              {g.name} <small>({members.length})</small>
              {amMod && selfId && g.id !== mine && (
                <button className="bo__btn" onClick={() => proEmit('pro:bo-move', { id: selfId, group: g.id })}>
                  Join
                </button>
              )}
            </h3>
            {members.length === 0 && <p className="bo__none">Empty</p>}
            <ul>
              {members.map((p) => (
                <li key={p.id}>
                  <span>
                    {p.name}
                    {p.id === selfId ? ' (You)' : ''}
                  </span>
                  {amMod && (
                    <select value={g.id} onChange={(e) => proEmit('pro:bo-move', { id: p.id, group: e.target.value })} aria-label={`Move ${p.name}`}>
                      {bo.groups.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.name}
                        </option>
                      ))}
                    </select>
                  )}
                </li>
              ))}
            </ul>
          </section>
        );
      })}
      {amMod && (
        <button className="bo__btn bo__btn--danger" onClick={() => proEmit('pro:bo-end')}>
          End breakout rooms
        </button>
      )}
    </div>
  );
}
