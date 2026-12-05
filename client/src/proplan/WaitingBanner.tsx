import type { Waiter } from './WaitingRoomSection';
import './WaitingBanner.css';

interface Props {
  waiting: Waiter[];
  onAdmit: (id: string) => void;
  onAdmitAll: () => void;
  onDeny: (id: string) => void;
}

/** Bar shown to the host / co-hosts while people are waiting to be let in (Pro plan). */
export default function WaitingBanner({ waiting, onAdmit, onAdmitAll, onDeny }: Props) {
  if (waiting.length === 0) return null;
  const many = waiting.length > 1;
  return (
    <div className="wr-banner" role="status">
      <strong>{waiting[0].name}</strong>
      {many && <span>and {waiting.length - 1} more</span>}
      <span>{many ? 'are' : 'is'} waiting to join.</span>
      <button onClick={() => onAdmit(waiting[0].id)}>Admit{many ? ' first' : ''}</button>
      {many && <button onClick={onAdmitAll}>Admit all</button>}
      <button onClick={() => onDeny(waiting[0].id)}>Deny</button>
    </div>
  );
}
