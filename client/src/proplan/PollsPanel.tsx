import { useState } from 'react';
import { Check, ThumbsUp } from 'lucide-react';
import { proEmit, proVote, useProState } from './store';
import './PollsPanel.css';

interface Props {
  selfId: string | null;
  amMod: boolean;
}

/** Quick polls (host / co-host create them) and an audience Q&A with upvotes. */
export default function PollsPanel({ selfId, amMod }: Props) {
  const { polls, myVotes, questions } = useProState();
  const [tab, setTab] = useState<'polls' | 'qa'>('polls');
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState('');
  const [ask, setAsk] = useState('');

  const createPoll = () => {
    const opts = options.split('\n').map((o) => o.trim()).filter(Boolean);
    if (!question.trim() || opts.length < 2) return;
    proEmit('pro:poll-create', { question, options: opts });
    setQuestion('');
    setOptions('');
  };
  const sendQuestion = () => {
    if (!ask.trim()) return;
    proEmit('pro:q-ask', { text: ask });
    setAsk('');
  };
  const sorted = [...questions].sort((a, b) => Number(a.answered) - Number(b.answered) || b.ups - a.ups || a.ts - b.ts);

  return (
    <div className="polls">
      <div className="polls__tabs" role="tablist">
        <button role="tab" aria-selected={tab === 'polls'} className={tab === 'polls' ? 'is-on' : ''} onClick={() => setTab('polls')}>
          Polls
        </button>
        <button role="tab" aria-selected={tab === 'qa'} className={tab === 'qa' ? 'is-on' : ''} onClick={() => setTab('qa')}>
          Q&amp;A {questions.some((q) => !q.answered) ? `(${questions.filter((q) => !q.answered).length})` : ''}
        </button>
      </div>

      {tab === 'polls' && (
        <div className="polls__pane">
          {amMod && (
            <div className="polls__form">
              <input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="Question" maxLength={200} />
              <textarea value={options} onChange={(e) => setOptions(e.target.value)} placeholder={'One option per line (2 to 6)\nYes\nNo'} rows={4} />
              <button className="polls__btn polls__btn--primary" onClick={createPoll}>
                Launch poll
              </button>
            </div>
          )}
          {polls.length === 0 && <p className="polls__empty">{amMod ? 'No polls yet. Launch one above.' : 'No polls yet.'}</p>}
          {[...polls].reverse().map((p) => {
            const total = p.counts.reduce((a, b) => a + b, 0);
            const mine = myVotes[p.id];
            return (
              <section key={p.id} className="polls__card">
                <h3>{p.question}</h3>
                {p.options.map((o, i) => (
                  <button key={i} className={`polls__opt ${mine === i ? 'is-mine' : ''}`} disabled={!p.open} onClick={() => proVote(p.id, i)}>
                    <span className="polls__bar" style={{ width: `${total ? (p.counts[i] / total) * 100 : 0}%` }} />
                    <span className="polls__label">
                      {mine === i && <Check size={14} />} {o}
                    </span>
                    <span className="polls__count">{p.counts[i]}</span>
                  </button>
                ))}
                <footer>
                  <span>
                    {total} vote{total === 1 ? '' : 's'} · {p.open ? 'open' : 'closed'}
                  </span>
                  {amMod && p.open && (
                    <button className="polls__btn" onClick={() => proEmit('pro:poll-close', { id: p.id })}>
                      Close poll
                    </button>
                  )}
                </footer>
              </section>
            );
          })}
        </div>
      )}

      {tab === 'qa' && (
        <div className="polls__pane">
          <div className="polls__form polls__form--row">
            <input
              value={ask}
              onChange={(e) => setAsk(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && sendQuestion()}
              placeholder="Ask a question"
              maxLength={300}
            />
            <button className="polls__btn polls__btn--primary" onClick={sendQuestion}>
              Ask
            </button>
          </div>
          {sorted.length === 0 && <p className="polls__empty">No questions yet.</p>}
          {sorted.map((q) => (
            <section key={q.id} className={`polls__card ${q.answered ? 'is-done' : ''}`}>
              <p className="polls__q">{q.text}</p>
              <footer>
                <span>{q.name}</span>
                <span className="polls__actions">
                  <button
                    className={`polls__btn ${selfId && q.upvoters.includes(selfId) ? 'is-mine' : ''}`}
                    onClick={() => proEmit('pro:q-up', { id: q.id })}
                    aria-label="Upvote"
                  >
                    <ThumbsUp size={13} /> {q.ups}
                  </button>
                  {amMod && (
                    <button className="polls__btn" onClick={() => proEmit('pro:q-done', { id: q.id })}>
                      {q.answered ? 'Reopen' : 'Answered'}
                    </button>
                  )}
                </span>
              </footer>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
