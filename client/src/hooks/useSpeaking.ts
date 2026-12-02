import { useEffect, useState } from 'react';

/** True while the stream's audio is above a volume threshold (active-speaker detection). */
export function useSpeaking(stream: MediaStream | null, active = true): boolean {
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    const audioTrack = stream?.getAudioTracks()[0];
    if (!stream || !audioTrack || !active) {
      setSpeaking(false);
      return;
    }
    const ctx = new AudioContext();
    const source = ctx.createMediaStreamSource(new MediaStream([audioTrack]));
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    source.connect(analyser);
    const data = new Uint8Array(analyser.fftSize);
    let lastLoud = 0;

    const timer = window.setInterval(() => {
      if (ctx.state === 'suspended') void ctx.resume();
      analyser.getByteTimeDomainData(data);
      let sum = 0;
      for (const v of data) sum += ((v - 128) / 128) ** 2;
      const rms = Math.sqrt(sum / data.length);
      const now = performance.now();
      if (rms > 0.04) lastLoud = now;
      setSpeaking(now - lastLoud < 400); // short hold avoids flicker between words
    }, 100);

    return () => {
      window.clearInterval(timer);
      source.disconnect();
      void ctx.close();
      setSpeaking(false);
    };
  }, [stream, active]);

  return speaking;
}
