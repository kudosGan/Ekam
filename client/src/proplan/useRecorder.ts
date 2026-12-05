import { useCallback, useEffect, useRef, useState } from 'react';

export type RecorderState = 'idle' | 'recording' | 'error';

/** Picks a container the browser can actually record. */
function pickMime(): string | undefined {
  return ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t));
}

/**
 * Records this meeting in the browser: the person picks this tab (what everyone sees, with the meeting audio),
 * and their own microphone is mixed in. The file is saved to their computer; nothing is uploaded.
 */
export function useRecorder(micStream: MediaStream | null) {
  const [state, setState] = useState<RecorderState>('idle');
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const recRef = useRef<MediaRecorder | null>(null);
  const cleanupRef = useRef<() => void>(() => undefined);
  const micRef = useRef(micStream);
  micRef.current = micStream;

  const finish = useCallback(() => {
    cleanupRef.current();
    cleanupRef.current = () => undefined;
    recRef.current = null;
    setState('idle');
    setSeconds(0);
  }, []);

  const start = useCallback(async (): Promise<boolean> => {
    if (recRef.current) return true;
    setError(null);
    try {
      const display = await navigator.mediaDevices.getDisplayMedia({
        video: true,
        audio: true,
        // Chromium hints: offer this tab first, and let the page capture itself.
        preferCurrentTab: true,
        selfBrowserSurface: 'include',
      } as DisplayMediaStreamOptions);

      // Mix the tab's audio (other participants) with our own microphone into one track.
      const ctx = new AudioContext();
      const dest = ctx.createMediaStreamDestination();
      const tabAudio = display.getAudioTracks();
      if (tabAudio.length) ctx.createMediaStreamSource(new MediaStream(tabAudio)).connect(dest);
      const mic = micRef.current?.getAudioTracks()[0];
      if (mic) ctx.createMediaStreamSource(new MediaStream([mic])).connect(dest);

      const out = new MediaStream([...display.getVideoTracks(), ...dest.stream.getAudioTracks()]);
      const mimeType = pickMime();
      const rec = new MediaRecorder(out, mimeType ? { mimeType } : undefined);
      const chunks: Blob[] = [];
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      rec.onstop = () => {
        if (chunks.length) {
          const url = URL.createObjectURL(new Blob(chunks, { type: rec.mimeType || 'video/webm' }));
          const a = document.createElement('a');
          a.href = url;
          a.download = `ekam-recording-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.webm`;
          a.click();
          window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
        }
        finish();
      };
      // The browser's own "Stop sharing" button ends the recording too.
      display.getVideoTracks()[0].onended = () => rec.state !== 'inactive' && rec.stop();

      const timer = window.setInterval(() => setSeconds((s) => s + 1), 1000);
      cleanupRef.current = () => {
        window.clearInterval(timer);
        display.getTracks().forEach((t) => t.stop());
        void ctx.close();
      };
      recRef.current = rec;
      rec.start(1000);
      setState('recording');
      return true;
    } catch (e) {
      // Choosing "Cancel" in the browser's picker is not an error worth showing.
      const cancelled = e instanceof DOMException && (e.name === 'NotAllowedError' || e.name === 'AbortError');
      if (!cancelled) {
        setError('Recording is not supported in this browser.');
        setState('error');
      }
      return false;
    }
  }, [finish]);

  const stop = useCallback(() => {
    const rec = recRef.current;
    if (rec && rec.state !== 'inactive') rec.stop();
  }, []);

  // Leaving the meeting (unmount) saves whatever was recorded so far.
  useEffect(() => () => stop(), [stop]);

  return { state, seconds, error, start, stop };
}
