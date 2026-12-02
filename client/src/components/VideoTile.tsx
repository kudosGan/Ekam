import { useEffect, useRef } from 'react';
import { MicOff, MonitorUp } from 'lucide-react';
import { useSpeaking } from '../hooks/useSpeaking';

interface Props {
  name: string;
  stream: MediaStream | null;
  isLocal?: boolean;
  audio: boolean;
  video: boolean;
  screen: boolean;
}

export default function VideoTile({ name, stream, isLocal, audio, video, screen }: Props) {
  const ref = useRef<HTMLVideoElement>(null);
  const speaking = useSpeaking(stream, audio);

  useEffect(() => {
    const el = ref.current;
    if (el) el.srcObject = stream;
    return () => {
      if (el) el.srcObject = null;
    };
  }, [stream]);

  const showVideo = video && !!stream;
  return (
    <div
      className={`relative min-h-0 overflow-hidden rounded-xl bg-surface transition-shadow ${
        speaking ? 'ring-4 ring-emerald-400' : 'ring-1 ring-surface-border'
      }`}
    >
      {/* Always mounted so remote audio keeps playing when the camera is off. Local is muted to avoid echo. */}
      <video
        ref={ref}
        autoPlay
        playsInline
        muted={isLocal}
        className={`h-full w-full ${screen ? 'object-contain' : 'object-cover'} ${isLocal && !screen ? '-scale-x-100' : ''} ${
          showVideo ? '' : 'invisible'
        }`}
      />
      {!showVideo && (
        <div className="absolute inset-0 flex items-center justify-center">
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-blue-600 text-3xl font-semibold uppercase">
            {name.trim().charAt(0) || '?'}
          </div>
        </div>
      )}
      <div className="absolute bottom-2 left-2 flex items-center gap-1.5 rounded-md bg-black/60 px-2 py-1 text-xs">
        {!audio && <MicOff size={12} className="text-red-400" />}
        {screen && <MonitorUp size={12} className="text-blue-300" />}
        <span className="max-w-[10rem] truncate">
          {name}
          {isLocal ? ' (You)' : ''}
        </span>
      </div>
    </div>
  );
}
