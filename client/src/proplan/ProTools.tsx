import { useEffect, useRef, useState, type ReactNode } from 'react';
import { BarChart3, DoorOpen, Lock, PenTool } from 'lucide-react';
import Drawer from './Drawer';
import PollsPanel from './PollsPanel';
import PrivateChatPanel from './PrivateChatPanel';
import Whiteboard from './Whiteboard';
import Breakouts from './Breakouts';
import { useProState } from './store';
import './ProTools.css';

type ToolId = 'polls' | 'msgs' | 'board' | 'rooms';

interface Props {
  selfId: string | null;
  amMod: boolean;
  /** everyone in the meeting, including me */
  people: { id: string; name: string }[];
}

function ToolBtn({ label, active, badge, onClick, children }: { label: string; active: boolean; badge?: number; onClick: () => void; children: ReactNode }) {
  return (
    <button className={`pro-btn ${active ? 'pro-btn--on' : ''}`} onClick={onClick} aria-label={label} aria-pressed={active} title={`${label} (Pro)`}>
      <span className="pro-btn__icon">
        {children}
        {!!badge && <span className="pro-btn__badge">{badge > 9 ? '9+' : badge}</span>}
      </span>
      <span className="pro-btn__label">{label}</span>
    </button>
  );
}

/** Control-bar buttons for the Pro tools; each opens a drawer on the right. */
export default function ProTools({ selfId, amMod, people }: Props) {
  const [open, setOpen] = useState<ToolId | null>(null);
  const { messages, polls, questions, bo } = useProState();
  const toggle = (t: ToolId) => setOpen((o) => (o === t ? null : t));

  // Badges: private messages / files, polls and questions that arrived while the drawer was closed.
  const seen = useRef({ msgs: 0, polls: 0, qs: 0 });
  useEffect(() => {
    if (open === 'msgs') seen.current.msgs = messages.length;
    if (open === 'polls') {
      seen.current.polls = polls.length;
      seen.current.qs = questions.length;
    }
  }, [open, messages.length, polls.length, questions.length]);
  const unreadMsgs = messages.slice(seen.current.msgs).filter((m) => m.from !== selfId).length;
  const unreadPolls = Math.max(0, polls.length - seen.current.polls) + (amMod ? Math.max(0, questions.length - seen.current.qs) : 0);

  const others = people.filter((p) => p.id !== selfId);

  return (
    <>
      <ToolBtn label="Polls & Q&A" active={open === 'polls'} badge={open === 'polls' ? 0 : unreadPolls} onClick={() => toggle('polls')}>
        <BarChart3 size={20} />
      </ToolBtn>
      <ToolBtn label="Private & files" active={open === 'msgs'} badge={open === 'msgs' ? 0 : unreadMsgs} onClick={() => toggle('msgs')}>
        <Lock size={20} />
      </ToolBtn>
      <ToolBtn label="Whiteboard" active={open === 'board'} onClick={() => toggle('board')}>
        <PenTool size={20} />
      </ToolBtn>
      <ToolBtn label="Breakouts" active={open === 'rooms' || bo.active} badge={0} onClick={() => toggle('rooms')}>
        <DoorOpen size={20} />
      </ToolBtn>

      {open === 'polls' && (
        <Drawer title="Polls & Q&A" onClose={() => setOpen(null)}>
          <PollsPanel selfId={selfId} amMod={amMod} />
        </Drawer>
      )}
      {open === 'msgs' && (
        <Drawer title="Private messages & files" onClose={() => setOpen(null)}>
          <PrivateChatPanel selfId={selfId} people={others} />
        </Drawer>
      )}
      {open === 'board' && (
        <Drawer title="Whiteboard" wide onClose={() => setOpen(null)}>
          <Whiteboard amMod={amMod} />
        </Drawer>
      )}
      {open === 'rooms' && (
        <Drawer title="Breakout rooms" onClose={() => setOpen(null)}>
          <Breakouts selfId={selfId} amMod={amMod} people={people} />
        </Drawer>
      )}
    </>
  );
}
