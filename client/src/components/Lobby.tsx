import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Video, VideoOff, Plus, LogIn, AlertTriangle } from 'lucide-react';
import { MAX_PARTICIPANTS, newRoomId, parseRoomId } from '../lib/config';
import type { Session } from '../lib/types';

interface Props {
  initialRoomId: string;
  onJoin: (s: Session) => void;
}

export default function Lobby({ initialRoomId, onJoin }: Props) {
  const [name, setName] = useState(() => localStorage.getItem('zoomie.name') ?? '');
  const [roomInput, setRoomInput] = useState(initialRoomId);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [audioId, setAudioId] = useState('');
  const [videoId, setVideoId] = useState('');
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  // Acquire a preview whenever the toggles / selected devices change. Always stops the previous one.
  useEffect(() => {
    let cancelled = false;
    let current: MediaStream | null = null;
    if (!micOn && !camOn) {
      setStream(null);
      return;
    }
    navigator.mediaDevices
      .getUserMedia({
        audio: micOn ? (audioId ? { deviceId: { exact: audioId } } : true) : false,
        video: camOn ? (videoId ? { deviceId: { exact: videoId } } : true) : false,
      })
      .then(async (s) => {
        if (cancelled) return s.getTracks().forEach((t) => t.stop());
        current = s;
        setStream(s);
        setMediaError(null);
        setDevices(await navigator.mediaDevices.enumerateDevices());
      })
      .catch((e: Error) => {
        if (!cancelled) {
          setStream(null);
          setMediaError(`${e.name}: ${e.message}. You can still join without devices.`);
        }
      });
    return () => {
      cancelled = true;
      current?.getTracks().forEach((t) => t.stop());
    };
  }, [micOn, camOn, audioId, videoId]);

  useEffect(() => {
    const onChange = () => navigator.mediaDevices.enumerateDevices().then(setDevices);
    navigator.mediaDevices.addEventListener('devicechange', onChange);
    return () => navigator.mediaDevices.removeEventListener('devicechange', onChange);
  }, []);

  useEffect(() => {
    if (videoRef.current) videoRef.current.srcObject = stream;
  }, [stream]);

  const mics = devices.filter((d) => d.kind === 'audioinput');
  const cams = devices.filter((d) => d.kind === 'videoinput');
  const trimmed = name.trim();

  const start = (roomId: string) => {
    if (!trimmed || !roomId) return;
    localStorage.setItem('zoomie.name', trimmed);
    onJoin({
      roomId,
      name: trimmed,
      prefs: { audio: micOn, video: camOn, audioDeviceId: audioId || undefined, videoDeviceId: videoId || undefined },
    });
  };

  return (
    <div className="flex min-h-full items-center justify-center p-4">
      <div className="grid w-full max-w-4xl gap-6 md:grid-cols-2">
        {/* Preview */}
        <div className="space-y-3">
          <div className="relative aspect-video overflow-hidden rounded-2xl border border-surface-border bg-black">
            <video ref={videoRef} autoPlay muted playsInline className="h-full w-full -scale-x-100 object-cover" />
            {!(stream && camOn && stream.getVideoTracks().length) && (
              <div className="absolute inset-0 flex items-center justify-center bg-surface text-neutral-400">
                {camOn ? 'Starting camera…' : 'Camera is off'}
              </div>
            )}
            <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-3">
              <button
                onClick={() => setMicOn((v) => !v)}
                className={`rounded-full p-3 ${micOn ? 'bg-neutral-700/80 hover:bg-neutral-600' : 'bg-red-600 hover:bg-red-500'}`}
                aria-label={micOn ? 'Mute microphone' : 'Unmute microphone'}
              >
                {micOn ? <Mic size={20} /> : <MicOff size={20} />}
              </button>
              <button
                onClick={() => setCamOn((v) => !v)}
                className={`rounded-full p-3 ${camOn ? 'bg-neutral-700/80 hover:bg-neutral-600' : 'bg-red-600 hover:bg-red-500'}`}
                aria-label={camOn ? 'Turn camera off' : 'Turn camera on'}
              >
                {camOn ? <Video size={20} /> : <VideoOff size={20} />}
              </button>
            </div>
          </div>

          {mediaError && (
            <p className="flex items-start gap-2 rounded-lg bg-amber-500/10 p-3 text-xs text-amber-300">
              <AlertTriangle size={14} className="mt-0.5 shrink-0" /> {mediaError}
            </p>
          )}

          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs text-neutral-400">
              Microphone
              <select className="input mt-1" value={audioId} onChange={(e) => setAudioId(e.target.value)}>
                <option value="">Default</option>
                {mics.map((d) => (
                  <option key={d.deviceId} value={d.deviceId}>
                    {d.label || 'Microphone'}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs text-neutral-400">
              Camera
              <select className="input mt-1" value={videoId} onChange={(e) => setVideoId(e.target.value)}>
                <option value="">Default</option>
                {cams.map((d) => (
                  <option key={d.deviceId} value={d.deviceId}>
                    {d.label || 'Camera'}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {/* Join form */}
        <div className="flex flex-col justify-center gap-5 rounded-2xl border border-surface-border bg-surface p-6">
          <div>
            <h1 className="text-2xl font-semibold">Zoomie</h1>
            <p className="text-sm text-neutral-400">
              Small meetings (up to {MAX_PARTICIPANTS} people) with a private local Llama assistant.
            </p>
          </div>

          <label className="text-sm text-neutral-300">
            Your name
            <input className="input mt-1" placeholder="e.g. Sarah" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
          </label>

          <button className="btn btn-primary" disabled={!trimmed} onClick={() => start(newRoomId())}>
            <Plus size={16} /> Create meeting
          </button>

          <div className="flex items-center gap-3 text-xs text-neutral-500">
            <div className="h-px flex-1 bg-surface-border" /> or <div className="h-px flex-1 bg-surface-border" />
          </div>

          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              start(parseRoomId(roomInput));
            }}
          >
            <input className="input" placeholder="Room ID or invite link" value={roomInput} onChange={(e) => setRoomInput(e.target.value)} />
            <button className="btn btn-ghost shrink-0" disabled={!trimmed || !roomInput.trim()} type="submit">
              <LogIn size={16} /> Join
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
