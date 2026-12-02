import { useCallback, useEffect, useRef, useState } from 'react';
import { io, type Socket } from 'socket.io-client';
import { ICE_SERVERS, SERVER_URL } from '../lib/config';
import type { ChatMessage, JoinPrefs, MeetingStatus, Peer, TranscriptEntry } from '../lib/types';

interface Options {
  roomId: string;
  name: string;
  prefs: JoinPrefs;
}

interface PeerConn {
  pc: RTCPeerConnection;
  pending: RTCIceCandidateInit[];
  remoteSet: boolean;
}

async function acquireMedia(prefs: JoinPrefs): Promise<{ mic: MediaStreamTrack | null; cam: MediaStreamTrack | null }> {
  let mic: MediaStreamTrack | null = null;
  let cam: MediaStreamTrack | null = null;
  if (prefs.audio) {
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        audio: prefs.audioDeviceId ? { deviceId: { exact: prefs.audioDeviceId } } : true,
      });
      mic = s.getAudioTracks()[0] ?? null;
    } catch (e) {
      console.warn('Microphone unavailable', e);
    }
  }
  if (prefs.video) {
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        video: prefs.videoDeviceId ? { deviceId: { exact: prefs.videoDeviceId } } : true,
      });
      cam = s.getVideoTracks()[0] ?? null;
    } catch (e) {
      console.warn('Camera unavailable', e);
    }
  }
  return { mic, cam };
}

/**
 * Owns the whole meeting lifecycle: media, socket, one RTCPeerConnection per remote peer (full mesh),
 * chat + transcript state. Everything is torn down on unmount.
 */
export function useMeeting({ roomId, name, prefs }: Options) {
  const [status, setStatus] = useState<MeetingStatus>('connecting');
  const [error, setError] = useState<string | null>(null);
  const [selfId, setSelfId] = useState<string | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [peers, setPeers] = useState<Record<string, Peer>>({});
  const [audioOn, setAudioOn] = useState(false);
  const [videoOn, setVideoOn] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [chat, setChat] = useState<ChatMessage[]>([]);
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([]);

  const socketRef = useRef<Socket | null>(null);
  const connsRef = useRef<Map<string, PeerConn>>(new Map());
  const micRef = useRef<MediaStreamTrack | null>(null);
  const camRef = useRef<MediaStreamTrack | null>(null);
  const screenRef = useRef<MediaStreamTrack | null>(null);
  const prefsRef = useRef(prefs);
  const teardownRef = useRef<() => void>(() => {});

  // ---- helpers that read refs only (stable) -------------------------------------------------
  const outgoingVideo = () => screenRef.current ?? camRef.current;

  const refreshLocal = useCallback(() => {
    const tracks = [micRef.current, outgoingVideo()].filter((t): t is MediaStreamTrack => !!t);
    setLocalStream(tracks.length ? new MediaStream(tracks) : null);
    setAudioOn(!!micRef.current?.enabled);
    setVideoOn(!!outgoingVideo());
    setSharing(!!screenRef.current);
  }, []);

  const broadcastMedia = useCallback(() => {
    socketRef.current?.emit('media-state', {
      audio: !!micRef.current?.enabled,
      video: !!outgoingVideo(),
      screen: !!screenRef.current,
    });
  }, []);

  const syncSenders = useCallback(() => {
    const video = outgoingVideo();
    connsRef.current.forEach(({ pc }) => {
      const t = pc.getTransceivers().find((tr) => tr.receiver.track.kind === 'video');
      t?.sender.replaceTrack(video).catch((e) => console.warn('replaceTrack failed', e));
    });
  }, []);

  // ---- lifecycle ---------------------------------------------------------------------------
  useEffect(() => {
    let cancelled = false;
    const conns = connsRef.current;

    const updatePeer = (id: string, patch: Partial<Peer>) =>
      setPeers((p) => (p[id] ? { ...p, [id]: { ...p[id], ...patch } } : p));

    const createConn = (id: string): PeerConn => {
      const existing = conns.get(id);
      if (existing) return existing;
      const pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
      const conn: PeerConn = { pc, pending: [], remoteSet: false };
      conns.set(id, conn);

      pc.onicecandidate = (e) => {
        if (e.candidate) socketRef.current?.emit('signal', { to: id, data: { candidate: e.candidate.toJSON() } });
      };
      pc.ontrack = () => {
        const tracks = pc.getReceivers().map((r) => r.track);
        updatePeer(id, { stream: new MediaStream(tracks) });
      };
      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'failed') pc.restartIce();
      };
      return conn;
    };

    const closeConn = (id: string) => {
      const c = conns.get(id);
      if (!c) return;
      c.pc.onicecandidate = null;
      c.pc.ontrack = null;
      c.pc.onconnectionstatechange = null;
      c.pc.close();
      conns.delete(id);
    };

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
              const track = t.receiver.track.kind === 'audio' ? micRef.current : outgoingVideo();
              await t.sender.replaceTrack(track);
            }
            await pc.setLocalDescription(await pc.createAnswer());
            socketRef.current?.emit('signal', { to: from, data: { description: pc.localDescription } });
          }
          await flushPending(conn);
        } else if (data.candidate) {
          if (conn.remoteSet) await pc.addIceCandidate(data.candidate).catch(() => {});
          else conn.pending.push(data.candidate);
        }
      } catch (e) {
        console.warn('signal handling failed', e);
      }
    };

    const teardown = () => {
      socketRef.current?.emit('leave');
      socketRef.current?.removeAllListeners();
      socketRef.current?.disconnect();
      socketRef.current = null;
      [...conns.keys()].forEach(closeConn);
      [micRef, camRef, screenRef].forEach((r) => {
        if (r.current) {
          r.current.onended = null;
          r.current.stop(); // releases the hardware -> camera light goes off
          r.current = null;
        }
      });
    };
    teardownRef.current = teardown;

    (async () => {
      const { mic, cam } = await acquireMedia(prefsRef.current);
      if (cancelled) {
        mic?.stop();
        cam?.stop();
        return;
      }
      micRef.current = mic;
      camRef.current = cam;
      if (mic) mic.enabled = true;
      refreshLocal();

      const socket = io(SERVER_URL, { transports: ['websocket', 'polling'], reconnection: false });
      socketRef.current = socket;

      socket.on('connect_error', () => {
        if (cancelled) return;
        setError(`Cannot reach the signaling server at ${SERVER_URL}. Is it running?`);
        setStatus('error');
        teardown();
      });
      socket.on('disconnect', (reason) => {
        if (cancelled || reason === 'io client disconnect') return;
        setError('Connection to the server was lost.');
        setStatus('error');
        teardown();
        setLocalStream(null);
        setPeers({});
      });

      socket.on('peer-joined', (p: { id: string; name: string; audio: boolean; video: boolean; screen: boolean }) => {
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
      socket.on('signal', onSignal);
      socket.on('chat', (m: ChatMessage) => setChat((c) => [...c, m]));
      socket.on('transcript', (t: TranscriptEntry) => setTranscript((c) => [...c, t]));

      socket.once('connect', () => {
        socket.emit(
          'join',
          { roomId, name, audio: !!mic, video: !!cam },
          async (res: {
            ok: boolean;
            error?: string;
            selfId?: string;
            peers?: Omit<Peer, 'stream'>[];
            chat?: ChatMessage[];
            transcript?: TranscriptEntry[];
          }) => {
            if (cancelled) return;
            if (!res.ok) {
              setStatus(res.error === 'ROOM_FULL' ? 'full' : 'error');
              setError(res.error === 'INVALID_ROOM' ? 'That room ID is not valid.' : res.error ?? 'Could not join.');
              teardown();
              setLocalStream(null);
              return;
            }
            setSelfId(res.selfId ?? null);
            setChat(res.chat ?? []);
            setTranscript(res.transcript ?? []);
            const existing = res.peers ?? [];
            setPeers(Object.fromEntries(existing.map((p) => [p.id, { ...p, stream: null }])));
            setStatus('joined');
            await Promise.all(existing.map((p) => callPeer(p.id).catch((e) => console.warn('call failed', e))));
          },
        );
      });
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
      try {
        const id = prefsRef.current.videoDeviceId;
        const s = await navigator.mediaDevices.getUserMedia({ video: id ? { deviceId: { exact: id } } : true });
        camRef.current = s.getVideoTracks()[0] ?? null;
      } catch (e) {
        setError('Could not start the camera: ' + (e as Error).message);
        return;
      }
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

  const sendChat = useCallback((text: string) => {
    if (text.trim()) socketRef.current?.emit('chat', { text });
  }, []);

  const sendTranscript = useCallback((text: string) => {
    socketRef.current?.emit('transcript', { text });
  }, []);

  const leave = useCallback(() => teardownRef.current(), []);

  return {
    status, error, selfId, localStream, peers, audioOn, videoOn, sharing, chat, transcript,
    hasMic: !!micRef.current,
    toggleAudio, toggleVideo, toggleShare, sendChat, sendTranscript, leave,
  };
}
