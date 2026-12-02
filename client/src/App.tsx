import { useCallback, useState } from 'react';
import Lobby from './components/Lobby';
import Room from './components/Room';
import { useTheme } from './hooks/useTheme';
import { AUTH_MESSAGES, type AuthError, type Session } from './lib/types';

/** Reads an invite link: ?room=ID and optionally #pwd=PASSWORD (the fragment is never sent to a server). */
function inviteFromUrl() {
  const roomId = new URLSearchParams(window.location.search).get('room') ?? '';
  const password = new URLSearchParams(window.location.hash.replace(/^#/, '')).get('pwd') ?? '';
  return { roomId, password };
}

export interface LobbyPrefill {
  roomId: string;
  password: string;
  notice?: string;
}

export default function App() {
  const { theme, toggle: toggleTheme } = useTheme();
  const [session, setSession] = useState<Session | null>(null);
  const [prefill, setPrefill] = useState<LobbyPrefill>(inviteFromUrl);

  const join = useCallback((s: Session) => {
    // Keep the meeting ID in the address bar but drop the password fragment.
    const url = new URL(window.location.href);
    url.searchParams.set('room', s.roomId);
    url.hash = '';
    window.history.replaceState(null, '', url);
    setSession(s);
  }, []);

  const leave = useCallback(() => {
    window.history.replaceState(null, '', window.location.pathname);
    setPrefill({ roomId: '', password: '' });
    setSession(null);
  }, []);

  // Wrong/missing password, unknown meeting, lockout: back to the lobby with the ID filled in and a message.
  const authFailed = useCallback(
    (code: AuthError) => {
      setPrefill({ roomId: session?.roomId ?? '', password: code === 'WRONG_PASSWORD' ? '' : session?.password ?? '', notice: AUTH_MESSAGES[code] });
      setSession(null);
    },
    [session],
  );

  if (session) {
    // key => a brand new Room (and fresh media/socket) for every join
    return <Room key={`${session.roomId}:${session.name}`} session={session} theme={theme} onToggleTheme={toggleTheme} onLeave={leave} onAuthFail={authFailed} />;
  }
  return <Lobby prefill={prefill} onJoin={join} />;
}
