import { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { ICE_SERVERS, SERVER_URL } from '../lib/config';
import { bindProSocket, handleProEvent } from '../proplan';
import { isAuthError, type AuthError, type ChatMessage, type JoinPrefs, type MeetingStatus, type Peer, type Reaction, type TranscriptEntry } from '../lib/types';

interface Options {
  roomId: string;
  name: string;
  prefs: JoinPrefs;
  password: string;
  title: string;
  create: boolean;
  /** Called when the server refuses the join (wrong/missing password, unknown meeting, lockout). */
  onAuthError: (e: AuthError) => void;
}

interface PeerConn {
  pc: RTCPeerConnection;
  pending: RTCIceCandidateInit[];
  remoteSet: boolean;
}

interface JoinAck {
  ok: boolean;
  error?: string;
  selfId?: string;
  title?: string;
  hasPassword?: boolean;
  elapsedMs?: number;
  layout?: string | null;
  waiting?: boolean;
  recordingBy?: string | null;
  limit?: { ms: number; remainingMs: number; plan: string };
  cohosts?: string[];
  token?: string;
  hostId?: string;
  peers?: Omit<Peer, 'stream'>[];
  chat?: ChatMessage[];
  transcript?: TranscriptEntry[];
}

const REACTION_MS = 7500; // matches the 6s fly animation plus staggered copies
const MAX_CONNECT_ERRORS = 3; // before we ever joined: fail fast instead of retrying forever

const audioConstraint = (id?: string): MediaTrackConstraints | boolean => (id ? { deviceId: { exact: id } } : true);

async function getTrack(kind: 'audio' | 'video', deviceId?: string): Promise<MediaStreamTrack | null> {
  try {
    const s = await navigator.mediaDevices.getUserMedia({ [kind]: audioConstraint(deviceId) });
    return (kind === 'audio' ? s.getAudioTracks() : s.getVideoTracks())[0] ?? null;
  } catch (e) {
    console.warn(`${kind} unavailable`, e);
    return null;
  }
}

/**
 * Owns the whole meeting lifecycle: media, socket, one RTCPeerConnection per remote peer (full mesh),
 * chat/transcript/reaction state, auto-reconnect and host moderation. Everything is torn down on unmount.
 */
export function useMeeting({ roomId, name, prefs, password, title: initialTitle, create, onAuthError }: Options) {
  const [status, setStatus] = useState<MeetingStatus>('connecting');
  const [error, setError] = useState<string | null>(null);
  const [selfId, setSelfId] = useState<string | null>(null);
  const [title, setTitle] = useState(initialTitle);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [hostId, setHostId] = useState<string | null>(null);
  const [unmuteAsk, setUnmuteAsk] = useState(false);
  /** When the meeting's time limit ends (client clock), or null before we know. */
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [recordingBy, setRecordingBy] = useState<string | null>(null);
  const [cohostIds, setCohostIds] = useState<string[]>([]);
  const [waitingRoom, setWaitingRoom] = useState(false);
  const [waitingList, setWaitingList] = useState<{ id: string; name: string }[]>([]);
  const [roomLayout, setRoomLayout] = useState<{ layout: string; n: number } | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [peers, setPeers] = useState<Record<string, Peer>>({});
  const [audioOn, setAudioOn] = useState(false);
  const [videoOn, setVideoOn] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [hasMic, setHasMic] = useState(false);
  const [handUp, setHandUp] = useState(false);
  const [audioDeviceId, setAudioDeviceId] = useState(prefs.audioDeviceId ?? '');
  const [videoDeviceId, setVideoDeviceId] = useState(prefs.videoDeviceId ?? '');
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);
  const [reactions, setReactions] = useState<Reaction[]>([]);

  const socketRef = useRef<Socket | null>(null);
  const connsRef = useRef<Map<string, PeerConn>>(new Map());
  const micRef = useRef<MediaStreamTrack | null>(null);
  const camRef = useRef<MediaStreamTrack | null>(null);
  const screenRef = useRef<MediaStreamTrack | null>(null);
  const deviceRef = useRef({ audio: prefs.audioDeviceId, video: prefs.videoDeviceId });
  const handRef = useRef(false);
  const authErrorRef = useRef(onAuthError);
  authErrorRef.current = onAuthError;
  const teardownRef = useRef<() => void>(() => {});

  // ---- helpers that read refs only (stable) -------------------------------------------------
  const outgoingVideo = () => screenRef.current ?? camRef.current;

  const refreshLocal = useCallback(() => {
    const tracks = [micRef.current, outgoingVideo()].filter((t): t is MediaStreamTrack => !!t);
    setLocalStream(tracks.length ? new MediaStream(tracks) : null);
    setAudioOn(!!micRef.current?.enabled);
    setVideoOn(!!outgoingVideo());
    setSharing(!!screenRef.current);
    setHasMic(!!micRef.current);
  }, []);

  const broadcastMedia = useCallback(() => {
    socketRef.current?.emit('media-state', {
      audio: !!micRef.current?.enabled,
      video: !!outgoingVideo(),
      screen: !!screenRef.current,
    });
  }, []);

  /** Points every peer's audio + video sender at our current tracks (no renegotiation needed). */
  const syncSenders = useCallback(() => {
    connsRef.current.forEach(({ pc }) => {
      for (const tr of pc.getTransceivers()) {
        const track = tr.receiver.track.kind === 'audio' ? micRef.current : outgoingVideo();
        tr.sender.replaceTrack(track).catch((e) => console.warn('replaceTrack failed', e));
      }
    });
  }, []);

  // ---- lifecycle ---------------------------------------------------------------------------
  useEffect(() => {
    let cancelled = false;
    let everJoined = false;
    let connectErrors = 0;
    let currentTitle = initialTitle;
    const conns = connsRef.current;
    const timers = new Set<number>();

    const updatePeer = (id: string, patch: Partial<Peer>) =>
      setPeers((p) => (p[id] ? { ...p, [id]: { ...p[id], ...patch } } : p));

    /**
     * Full mesh: every extra person multiplies everyone's upload. Shrink video bitrate/resolution as the room
     * fills (up to 12) so uplinks and CPUs keep up. Safe to call any time; skips peers not negotiated yet.
     */
    const applyVideoLimits = () => {
      const total = conns.size + 1;
      const [maxBitrate, scale]: [number | undefined, number] =
        total <= 4 ? [undefined, 1] : total <= 6 ? [800_000, 1] : total <= 9 ? [400_000, 2] : [250_000, 2];
      conns.forEach(({ pc }) => {
        const sender = pc.getTransceivers().find((t) => t.receiver.track.kind === 'video')?.sender;
        if (!sender) return;
        const params = sender.getParameters();
        const enc = params.encodings?.[0];
        if (!enc) return;
        if (enc.maxBitrate === maxBitrate && (enc.scaleResolutionDownBy ?? 1) === scale) return;
        if (maxBitrate) enc.maxBitrate = maxBitrate;
        else delete enc.maxBitrate;
        enc.scaleResolutionDownBy = scale;
        sender.setParameters(params).catch(() => {});
      });
    };

    const createConn = (id: string): PeerConn => {
      const existing = conns.get(id);
      if (existing) return existing;
      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      const conn: PeerConn = { pc, pending: [], remoteSet: false };
      conns.set(id, conn);
      applyVideoLimits(); // a newcomer changes the limit for everyone already connected

      pc.onicecandidate = (e) => {
        if (e.candidate) socketRef.current?.emit('signal', { to: id, data: { candidate: e.candidate.toJSON() } });
      };
      pc.ontrack = () => {
        updatePeer(id, { stream: new MediaStream(pc.getReceivers().map((r) => r.track)) });
      };
      // Network blip: try an ICE restart (only the original caller, i.e. the one that has the offer role, re-offers).
      pc.oniceconnectionstatechange = () => {
        if (pc.iceConnectionState === 'failed' && pc.signalingState === 'stable') {
          pc.createOffer({ iceRestart: true })
            .then((offer) => pc.setLocalDescription(offer))
            .then(() => socketRef.current?.emit('signal', { to: id, data: { description: pc.localDescription } }))
            .catch(() => {});
        }
      };
      return conn;
    };

    const closeConn = (id: string) => {
      const c = conns.get(id);
      if (!c) return;
      c.pc.onicecandidate = null;
      c.pc.ontrack = null;
      c.pc.oniceconnectionstatechange = null;
      c.pc.close();
      conns.delete(id);
      applyVideoLimits(); // fewer people: let the remaining connections go back up
    };
    const closeAllConns = () => [...conns.keys()].forEach(closeConn);

    const flushPending = async (conn: PeerConn) => {
      conn.remoteSet = true;
      for (const c of conn.pending.splice(0)) await conn.pc.addIceCandidate(c).catch(() => {});
    };

    const callPeer = async (id: string) => {
      const { pc } = createConn(id);
      // Fixed audio+video transceivers up front: toggling camera/screen later is just replaceTrack (no renegotiation).
      pc.addTransceiver(micRef.current ?? 'audio', { direction: 'sendrecv' });
      pc.addTransceiver(outgoingVideo() ?? 'video', { direction: 'sendrecv' });
      await pc.setLocalDescription(await pc.createOffer());
      socketRef.current?.emit('signal', { to: id, data: { description: pc.localDescription } });
    };

    const onSignal = async ({ from, data }: { from: string; data: { description?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit } }) => {
      const conn = createConn(from);
      const { pc } = conn;
      try {
        if (data.description) {
          await pc.setRemoteDescription(data.description);
          if (data.description.type === 'offer') {
            for (const t of pc.getTransceivers()) {
              t.direction = 'sendrecv';
              await t.sender.replaceTrack(t.receiver.track.kind === 'audio' ? micRef.current : outgoingVideo());
            }
            await pc.setLocalDescription(await pc.createAnswer());
            socketRef.current?.emit('signal', { to: from, data: { description: pc.localDescription } });
          }
          await flushPending(conn);
          applyVideoLimits(); // this connection now has negotiated encodings
        } else if (data.candidate) {
          if (conn.remoteSet) await pc.addIceCandidate(data.candidate).catch(() => {});
          else conn.pending.push(data.candidate);
        }
      } catch (e) {
        console.warn('signal handling failed', e);
      }
    };

    const teardown = () => {
      timers.forEach((t) => window.clearTimeout(t));
      timers.clear();
      socketRef.current?.emit('leave');
      socketRef.current?.removeAllListeners();
      socketRef.current?.io.removeAllListeners();
      socketRef.current?.disconnect();
      socketRef.current = null;
      closeAllConns();
      [micRef, camRef, screenRef].forEach((r) => {
        if (r.current) {
          r.current.onended = null;
          r.current.stop(); // releases the hardware -> camera light goes off
          r.current = null;
        }
      });
    };
    teardownRef.current = teardown;

    const fail = (message: string, next: MeetingStatus = 'error') => {
      setError(message);
      setStatus(next);
      teardown();
      setLocalStream(null);
      setPeers({});
    };

    let joinToken: string | undefined; // proves we were admitted / already in the room (survives reconnects)

    /** Runs on the first connect AND after every automatic reconnect (new socket id => fresh join). */
    const join = (socket: Socket) => {
      socket.emit(
        'join',
        {
          roomId,
          name,
          password,
          title: currentTitle,
          // After we were once in the room (reconnect) we may need to re-create it if the server lost it.
          create: create || everJoined,
          audio: !!micRef.current?.enabled,
          video: !!outgoingVideo(),
          token: joinToken,
        },
        async (res: JoinAck) => {
          if (cancelled) return;
          if (!res.ok) {
            if (isAuthError(res.error)) {
              const code = res.error;
              fail('', 'error');
              authErrorRef.current(code);
            } else if (res.error === 'ROOM_FULL') fail('', 'full');
            else if (res.error === 'TIME_LIMIT') fail('This meeting reached its time limit and is closed. Start a new meeting to continue.', 'timeup');
            else if (res.error === 'MONTHLY_LIMIT') fail('The monthly meeting-time limit has been reached.', 'error');
            else fail(res.error === 'INVALID_ROOM' ? 'That room ID is not valid.' : res.error ?? 'Could not join.');
            return;
          }
          if (res.waiting) {
            setStatus('waiting');
            return;
          }
          everJoined = true;
          joinToken = res.token;
          currentTitle = res.title ?? currentTitle;
          setTitle(currentTitle);
          setStartedAt(Date.now() - (res.elapsedMs ?? 0));
          closeAllConns(); // after a reconnect the old peer ids are gone
          handRef.current = false;
          setHandUp(false);
          setError(null);
          setSelfId(res.selfId ?? null);
          setHostId(res.hostId ?? null);
          setCohostIds(res.cohosts ?? []);
          setRecordingBy(res.recordingBy ?? null);
          setEndsAt(res.limit ? Date.now() + res.limit.remainingMs : null);
          if (res.layout) setRoomLayout({ layout: res.layout, n: Date.now() });
          setChat(res.chat ?? []);
          setTranscript(res.transcript ?? []);
          const existing = res.peers ?? [];
          setPeers(Object.fromEntries(existing.map((p) => [p.id, { ...p, stream: null }])));
          setStatus('joined');
          await Promise.all(existing.map((p) => callPeer(p.id).catch((e) => console.warn('call failed', e))));
        },
      );
    };

    (async () => {
      const p = deviceRef.current;
      const [mic, cam] = await Promise.all([
        prefs.audio ? getTrack('audio', p.audio) : null,
        prefs.video ? getTrack('video', p.video) : null,
      ]);
      if (cancelled) {
        mic?.stop();
        cam?.stop();
        return;
      }
      micRef.current = mic;
      camRef.current = cam;
      refreshLocal();

      const socket = io(SERVER_URL, {
        transports: ['websocket', 'polling'],
        reconnection: true,
        reconnectionAttempts: 10,
        reconnectionDelay: 500,
        reconnectionDelayMax: 4000,
      });
      socketRef.current = socket;
      // Pro plan: forward `pro:*` events to the Pro store and let it send events back (no-ops when Pro is off).
      bindProSocket((ev, data) => socket.emit(ev, data));
      socket.onAny((ev: string, ...args: unknown[]) => ev.startsWith('pro:') && handleProEvent(ev, args));

      socket.on('connect', () => {
        connectErrors = 0;
        join(socket);
      });
      socket.on('connect_error', () => {
        if (cancelled) return;
        connectErrors++;
        if (!everJoined && connectErrors >= MAX_CONNECT_ERRORS) {
          fail(`Cannot reach the signaling server at ${SERVER_URL}. Is it running?`);
        }
      });
      socket.on('disconnect', (reason) => {
        if (cancelled || reason === 'io client disconnect') return;
        // Our peer connections are tied to the old socket id; drop them and rebuild on reconnect.
        closeAllConns();
        setPeers({});
        setStatus('reconnecting');
        if (reason === 'io server disconnect') socket.connect(); // server dropped us (not a kick: that is handled below)
      });
      socket.io.on('reconnect_failed', () => {
        if (!cancelled) fail('Connection to the server was lost and could not be restored.');
      });

      socket.on('kicked', () => fail('The host removed you from this meeting.', 'kicked'));
      socket.on('force-mute', () => {
        if (micRef.current?.enabled) {
          micRef.current.enabled = false;
          refreshLocal();
          broadcastMedia();
        }
      });
      socket.on('time-warning', (d: { remainingMs: number }) => setEndsAt(Date.now() + d.remainingMs));
      socket.on('time-up', (d: { limitMs: number; plan: string }) => {
        const hours = Math.round((d.limitMs / 3_600_000) * 10) / 10;
        fail(`This meeting reached the ${hours}-hour limit of the ${d.plan} plan.`, 'timeup');
      });
      socket.on('recording-state', (s: { by: string | null }) => setRecordingBy(s?.by ?? null));
      socket.on('cohosts', (ids: string[]) => setCohostIds(ids ?? []));
      socket.on('admitted', (d: { token?: string }) => {
        joinToken = d?.token;
        join(socket);
      });
      socket.on('denied', (d: { reason?: string }) =>
        fail(d?.reason === 'ended' ? 'The meeting ended before the host could let you in.' : 'The host did not let you in.', 'kicked'),
      );
      socket.on('waiting-state', (s: { enabled: boolean; list: { id: string; name: string }[] }) => {
        setWaitingRoom(!!s.enabled);
        setWaitingList(s.list ?? []);
      });
      socket.on('room-layout', (layout: string) => setRoomLayout({ layout, n: Date.now() }));
      socket.on('unmute-request', () => setUnmuteAsk(true));
      socket.on('host', (id: string) => setHostId(id));

      socket.on('peer-joined', (p: Omit<Peer, 'stream'>) => {
        // The newcomer sends us an offer; we just register the tile and wait.
        createConn(p.id);
        setPeers((prev) => ({ ...prev, [p.id]: { ...p, stream: null } }));
      });
      socket.on('peer-left', (id: string) => {
        closeConn(id);
        setPeers((prev) => {
          const { [id]: _gone, ...rest } = prev;
          return rest;
        });
      });
      socket.on('peer-media', (m: { id: string; audio: boolean; video: boolean; screen: boolean }) =>
        updatePeer(m.id, { audio: m.audio, video: m.video, screen: m.screen }),
      );
      socket.on('peer-hand', ({ id, raised }: { id: string; raised: boolean }) => {
        if (id === socket.id) {
          handRef.current = raised;
          setHandUp(raised);
        } else updatePeer(id, { hand: raised });
      });
      socket.on('reaction', (r: Reaction) => {
        setReactions((list) => [...list, r]);
        const t = window.setTimeout(() => {
          timers.delete(t);
          setReactions((list) => list.filter((x) => x.key !== r.key));
        }, REACTION_MS);
        timers.add(t);
      });
      socket.on('signal', onSignal);
      socket.on('chat', (m: ChatMessage) => setChat((c) => [...c, m]));
      socket.on('transcript', (t: TranscriptEntry) => setTranscript((c) => [...c, t]));
    })();

    return () => {
      cancelled = true;
      teardown();
      setLocalStream(null);
    };
    // Session is fixed for the lifetime of this component instance (Room is keyed by session).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- controls ----------------------------------------------------------------------------
  const toggleAudio = useCallback(() => {
    const mic = micRef.current;
    if (!mic) return;
    mic.enabled = !mic.enabled;
    refreshLocal();
    broadcastMedia();
  }, [refreshLocal, broadcastMedia]);

  const toggleVideo = useCallback(async () => {
    if (camRef.current) {
      camRef.current.stop(); // really release the camera
      camRef.current = null;
    } else {
      const track = await getTrack('video', deviceRef.current.video);
      if (!track) return setError('Could not start the camera.');
      camRef.current = track;
    }
    syncSenders();
    refreshLocal();
    broadcastMedia();
  }, [syncSenders, refreshLocal, broadcastMedia]);

  const stopShare = useCallback(() => {
    if (!screenRef.current) return;
    screenRef.current.onended = null;
    screenRef.current.stop();
    screenRef.current = null;
    syncSenders();
    refreshLocal();
    broadcastMedia();
  }, [syncSenders, refreshLocal, broadcastMedia]);

  const toggleShare = useCallback(async () => {
    if (screenRef.current) return stopShare();
    try {
      const s = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      const track = s.getVideoTracks()[0];
      track.onended = stopShare; // user clicked the browser's "Stop sharing"
      screenRef.current = track;
      syncSenders();
      refreshLocal();
      broadcastMedia();
    } catch {
      /* user cancelled the picker */
    }
  }, [stopShare, syncSenders, refreshLocal, broadcastMedia]);

  /** Hot-swap the microphone without leaving the call. Keeps the current mute state. */
  const switchMic = useCallback(
    async (deviceId: string) => {
      const track = await getTrack('audio', deviceId || undefined);
      if (!track) return setError('Could not switch microphone.');
      const wasEnabled = micRef.current?.enabled ?? true;
      micRef.current?.stop();
      track.enabled = wasEnabled;
      micRef.current = track;
      deviceRef.current.audio = deviceId || undefined;
      setAudioDeviceId(deviceId);
      syncSenders();
      refreshLocal();
      broadcastMedia();
    },
    [syncSenders, refreshLocal, broadcastMedia],
  );

  /** Hot-swap the camera (turns it on if it was off). */
  const switchCamera = useCallback(
    async (deviceId: string) => {
      const track = await getTrack('video', deviceId || undefined);
      if (!track) return setError('Could not switch camera.');
      camRef.current?.stop();
      camRef.current = track;
      deviceRef.current.video = deviceId || undefined;
      setVideoDeviceId(deviceId);
      syncSenders();
      refreshLocal();
      broadcastMedia();
    },
    [syncSenders, refreshLocal, broadcastMedia],
  );

  const toggleHand = useCallback(() => {
    const next = !handRef.current;
    handRef.current = next;
    setHandUp(next);
    socketRef.current?.emit('hand', { raised: next });
  }, []);

  const sendReaction = useCallback((emoji: string) => socketRef.current?.emit('reaction', { emoji }), []);
  const sendChat = useCallback((text: string) => {
    if (text.trim()) socketRef.current?.emit('chat', { text });
  }, []);
  const sendTranscript = useCallback((text: string) => socketRef.current?.emit('transcript', { text }), []);

  const muteParticipant = useCallback((id: string) => socketRef.current?.emit('host-mute', { to: id }), []);
  const shareLayout = useCallback((layout: string) => socketRef.current?.emit('host-layout', { layout }), []);
  const setWaitingRoomEnabled = useCallback((enabled: boolean) => socketRef.current?.emit('host-waiting-room', { enabled }), []);
  const setCohost = useCallback((id: string, on: boolean) => socketRef.current?.emit('host-cohost', { id, on }), []);
  const transferHost = useCallback((id: string) => socketRef.current?.emit('host-transfer', { id }), []);
  const setRecording = useCallback((on: boolean) => socketRef.current?.emit('recording', { on }), []);
  const admit = useCallback((id: string) => socketRef.current?.emit('host-admit', { id }), []);
  const admitAll = useCallback(() => socketRef.current?.emit('host-admit', { all: true }), []);
  const deny = useCallback((id: string) => socketRef.current?.emit('host-deny', { id }), []);
  const askUnmute = useCallback((id: string) => socketRef.current?.emit('host-ask-unmute', { to: id }), []);
  const dismissUnmuteAsk = useCallback(() => setUnmuteAsk(false), []);
  const muteAll = useCallback(() => socketRef.current?.emit('host-mute-all'), []);
  const removeParticipant = useCallback((id: string) => socketRef.current?.emit('host-kick', { to: id }), []);

  const leave = useCallback(() => teardownRef.current(), []);

  return {
    status, error, selfId, title, startedAt, hostId, localStream, peers, audioOn, videoOn, sharing, hasMic, handUp,
    audioDeviceId, videoDeviceId, chat, transcript, reactions,
    toggleAudio, toggleVideo, toggleShare, switchMic, switchCamera, toggleHand, sendReaction,
    sendChat, sendTranscript, muteParticipant, askUnmute, endsAt, recordingBy, setRecording, cohostIds, setCohost, transferHost, waitingRoom, waitingList, setWaitingRoomEnabled, admit, admitAll, deny, roomLayout, shareLayout, unmuteAsk, dismissUnmuteAsk, muteAll, removeParticipant, leave,
  };
}
