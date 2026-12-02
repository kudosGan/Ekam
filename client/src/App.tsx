import { useCallback, useState } from 'react';
import Lobby from './components/Lobby';
import Room from './components/Room';
import type { Session } from './lib/types';

function roomFromUrl(): string {
  return new URLSearchParams(window.location.search).get('room') ?? '';
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null);

  const join = useCallback((s: Session) => {
    const url = new URL(window.location.href);
    url.searchParams.set('room', s.roomId);
    window.history.replaceState(null, '', url);
    setSession(s);
  }, []);

  const leave = useCallback(() => {
    window.history.replaceState(null, '', window.location.pathname);
    setSession(null);
  }, []);

  if (session) {
    // key => a brand new Room (and fresh media/socket) for every join
    return <Room key={`${session.roomId}:${session.name}`} session={session} onLeave={leave} />;
  }
  return <Lobby initialRoomId={roomFromUrl()} onJoin={join} />;
}
