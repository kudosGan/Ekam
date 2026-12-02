import { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Video, VideoOff, Plus, LogIn, AlertTriangle, RefreshCw, Lock } from 'lucide-react';
import { APP_NAME, MAX_PARTICIPANTS, TAGLINE, newPassword, newRoomId, parseInvite } from '../lib/config';
import type { Session } from '../lib/types';
import type { LobbyPrefill } from '../App';

interface Props {
  prefill: LobbyPrefill;
  onJoin: (s: Session) => void;
}

export default function Lobby({ prefill, onJoin }: Props) {
  const [name, setName] = useState(() => localStorage.getItem('ekam.name') ?? localStorage.getItem('zoomie.name') ?? '');
  // Arriving through an invite link (or after a failed join) lands on the Join tab.
  const [mode, setMode] = useState<'create' | 'join'>(prefill.roomId ? 'join' : 'create');
  const [title, setTitle] = useState('');
  const [createPassword, setCreatePassword] = useState(newPassword);
  const [roomInput, setRoomInput] = useState(prefill.roomId);
  const [joinPassword, setJoinPassword] = useState(prefill.password);
  const [micOn, setMicOn] = useState(true);
  const [camOn, setCamOn] = useState(true);
  const [audioId, setAudioId] = useState('');
  const [videoId, setVideoId] = useState('');
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);

  // After a failed join, put the cursor in the password box.
  useEffect(() => {
    if (prefill.notice) passwordRef.current?.focus();
  }, [prefill.notice]);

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

  const start = (s: { roomId: string; password: string; title: string; create: boolean }) => {
    if (!trimmed || !s.roomId) return;
    localStorage.setItem('ekam.name', trimmed);
    onJoin({
      ...s,
      name: trimmed,
      prefs: { audio: micOn, video: camOn, audioDeviceId: audioId || undefined, videoDeviceId: videoId || undefined },
    });
  };

  // Pasting a whole invite link fills in both the ID and the password.
  const onRoomInput = (value: string) => {
    const invite = parseInvite(value);
    if (invite.password !== undefined) setJoinPassword(invite.password);
    setRoomInput(invite.password !== undefined || value.includes('://') ? invite.roomId : value);
  };

  const tab = (m: 'create' | 'join', label: string) => (
    <button
      type="button"
      onClick={() => setMode(m)}
      className={`flex-1 rounded-md py-1.5 text-sm font-medium transition ${mode === m ? 'bg-blue-600 text-white' : 'text-neutral-400 hover:text-white'}`}
    >
      {label}
    </button>
  );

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

        {/* Create / join */}
        <div className="flex flex-col justify-center gap-4 rounded-2xl border border-surface-border bg-surface p-6">
          <div>
            <img src="/logo.png" alt="" className="mb-3 h-14 w-14 rounded-xl" />
            <h1 className="text-3xl font-bold tracking-tight">
              {APP_NAME} <span className="text-lg font-normal text-neutral-400">(एकम्)</span>
            </h1>
            <p className="mt-1 text-lg font-medium text-blue-400">{TAGLINE}</p>
            <p className="mt-1 text-xs text-neutral-500">
              <span lang="sa">Ekam</span> means &ldquo;one&rdquo; in Sanskrit.
            </p>
            <p className="mt-3 text-sm text-neutral-400">Small meetings (up to {MAX_PARTICIPANTS} people) with a private local MurphyGAN assistant.</p>
          </div>

          {prefill.notice && (
            <p role="alert" className="flex items-start gap-2 rounded-lg bg-red-500/10 p-3 text-sm text-red-300">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" /> {prefill.notice}
            </p>
          )}

          <label className="text-sm text-neutral-300">
            Your name
            <input className="input mt-1" placeholder="e.g. Sarah" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
          </label>

          <div className="flex rounded-lg bg-neutral-900 p-1" role="tablist">
            {tab('create', 'New meeting')}
            {tab('join', 'Join meeting')}
          </div>

          {mode === 'create' ? (
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                start({ roomId: newRoomId(), password: createPassword.trim(), title: title.trim() || `${trimmed}'s meeting`, create: true });
              }}
            >
              <label className="block text-sm text-neutral-300">
                Meeting name
                <input className="input mt-1" placeholder={`${trimmed || 'Your'}'s meeting`} maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} />
              </label>
              <label className="block text-sm text-neutral-300">
                Password <span className="text-neutral-500">(leave empty for no password)</span>
                <div className="mt-1 flex gap-2">
                  <input className="input font-mono" maxLength={64} value={createPassword} onChange={(e) => setCreatePassword(e.target.value)} />
                  <button type="button" className="btn btn-ghost shrink-0 px-3" onClick={() => setCreatePassword(newPassword())} aria-label="Generate a new password" title="Generate a new password">
                    <RefreshCw size={16} />
                  </button>
                </div>
              </label>
              <button className="btn btn-primary w-full" disabled={!trimmed} type="submit">
                <Plus size={16} /> Create meeting
              </button>
              <p className="text-xs text-neutral-500">You&apos;ll get an invitation with the meeting ID and password to send to guests.</p>
            </form>
          ) : (
            <form
              className="space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                start({ roomId: roomInput.trim(), password: joinPassword, title: '', create: false });
              }}
            >
              <label className="block text-sm text-neutral-300">
                Meeting ID or invite link
                <input className="input mt-1" placeholder="Paste the invite link or the ID" value={roomInput} onChange={(e) => onRoomInput(e.target.value)} />
              </label>
              <label className="block text-sm text-neutral-300">
                Password
                <div className="relative mt-1">
                  <Lock size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-neutral-500" />
                  <input
                    ref={passwordRef}
                    className="input pl-8"
                    type="password"
                    autoComplete="off"
                    placeholder="Only if the meeting has one"
                    maxLength={64}
                    value={joinPassword}
                    onChange={(e) => setJoinPassword(e.target.value)}
                  />
                </div>
              </label>
              <button className="btn btn-primary w-full" disabled={!trimmed || !roomInput.trim()} type="submit">
                <LogIn size={16} /> Join meeting
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
