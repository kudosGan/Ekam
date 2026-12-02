import { useEffect, useRef, useState } from 'react';

/* eslint-disable @typescript-eslint/no-explicit-any */
const getCtor = (): (new () => any) | null =>
  (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition || null;

export const speechSupported = () => !!getCtor();

/**
 * Continuous local speech-to-text via the Web Speech API. Calls onFinal for each finalized phrase.
 * Note: in Chrome the audio is processed by the browser vendor's speech service, not on-device.
 */
export function useSpeechRecognition(enabled: boolean, onFinal: (text: string) => void) {
  const cb = useRef(onFinal);
  cb.current = onFinal;
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const Ctor = getCtor();
    if (!Ctor || !enabled) {
      setListening(false);
      return;
    }
    let stopped = false;
    let timer: number | undefined;
    const rec = new Ctor();
    rec.continuous = true;
    rec.interimResults = false;
    rec.lang = navigator.language || 'en-US';

    rec.onstart = () => {
      setListening(true);
      setError(null);
    };
    rec.onresult = (e: any) => {
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) {
          const text = String(e.results[i][0].transcript).trim();
          if (text) cb.current(text);
        }
      }
    };
    rec.onerror = (e: any) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        stopped = true;
        setError('Speech recognition permission denied.');
      } else if (e.error === 'network') {
        setError('Speech recognition needs network access (browser speech service).');
      }
    };
    // The browser ends sessions after silence; restart while still enabled.
    rec.onend = () => {
      setListening(false);
      if (!stopped) {
        timer = window.setTimeout(() => {
          try {
            rec.start();
          } catch {
            /* already started */
          }
        }, 300);
      }
    };

    try {
      rec.start();
    } catch {
      /* ignore */
    }

    return () => {
      stopped = true;
      window.clearTimeout(timer);
      rec.onstart = rec.onresult = rec.onerror = rec.onend = null;
      try {
        rec.abort();
      } catch {
        /* ignore */
      }
      setListening(false);
    };
  }, [enabled]);

  return { listening, error, supported: speechSupported() };
}
