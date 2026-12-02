import { useCallback, useEffect, useState } from 'react';
import { DEFAULT_OLLAMA, checkOllama, type OllamaConfig, type OllamaStatus } from '../lib/ollama';

const KEY = 'ekam.ollama';
const LEGACY_KEY = 'zoomie.ollama'; // settings saved before the rename to Ekam

function load(): OllamaConfig {
  try {
    const raw = localStorage.getItem(KEY) ?? localStorage.getItem(LEGACY_KEY);
    if (raw) return { ...DEFAULT_OLLAMA, ...(JSON.parse(raw) as Partial<OllamaConfig>) };
  } catch {
    /* ignore */
  }
  return DEFAULT_OLLAMA;
}

/** Persisted Ollama endpoint/model + a health poll (every 10s while mounted). */
export function useOllama(enabled = true) {
  const [config, setConfigState] = useState<OllamaConfig>(load);
  const [status, setStatus] = useState<OllamaStatus>({ state: 'checking', models: [] });
  const [tick, setTick] = useState(0);

  const setConfig = useCallback((c: OllamaConfig) => {
    localStorage.setItem(KEY, JSON.stringify(c));
    setConfigState(c);
  }, []);

  const recheck = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    if (!enabled) return; // assistant switched off: no health checks, no requests to Ollama
    const ctrl = new AbortController();
    const run = () => {
      checkOllama(config, ctrl.signal)
        .then(setStatus)
        .catch(() => {});
    };
    run();
    const id = window.setInterval(run, 10000);
    return () => {
      ctrl.abort();
      window.clearInterval(id);
    };
  }, [config, tick, enabled]);

  return { config, setConfig, status, recheck };
}
