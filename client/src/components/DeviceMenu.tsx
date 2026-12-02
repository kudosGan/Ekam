import { useEffect, useState } from 'react';

interface Props {
  audioDeviceId: string;
  videoDeviceId: string;
  onMic: (id: string) => void;
  onCamera: (id: string) => void;
  onClose: () => void;
  /** distance from the bottom of the screen, in px */
  bottom: number;
}

/** Popover to switch microphone / camera while in the call. */
export default function DeviceMenu({ audioDeviceId, videoDeviceId, onMic, onCamera, onClose, bottom }: Props) {
  const [devices, setDevices] = useState<MediaDeviceInfo[]>([]);

  useEffect(() => {
    const load = () => navigator.mediaDevices.enumerateDevices().then(setDevices);
    void load();
    navigator.mediaDevices.addEventListener('devicechange', load);
    return () => navigator.mediaDevices.removeEventListener('devicechange', load);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const mics = devices.filter((d) => d.kind === 'audioinput');
  const cams = devices.filter((d) => d.kind === 'videoinput');

  return (
    <>
      <div className="fixed inset-0 z-30" onClick={onClose} />
      <div style={{ bottom }} className="fixed left-1/2 z-40 w-[min(18rem,calc(100vw-1rem))] -translate-x-1/2 space-y-3 rounded-xl border border-surface-border bg-surface p-3 shadow-xl">
        <label className="block text-xs text-neutral-400">
          Microphone
          <select className="input mt-1" value={audioDeviceId} onChange={(e) => onMic(e.target.value)}>
            <option value="">Default</option>
            {mics.map((d) => (
              <option key={d.deviceId} value={d.deviceId}>
                {d.label || 'Microphone'}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-xs text-neutral-400">
          Camera
          <select className="input mt-1" value={videoDeviceId} onChange={(e) => onCamera(e.target.value)}>
            <option value="">Default</option>
            {cams.map((d) => (
              <option key={d.deviceId} value={d.deviceId}>
                {d.label || 'Camera'}
              </option>
            ))}
          </select>
        </label>
      </div>
    </>
  );
}
