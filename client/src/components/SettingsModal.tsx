import { useState } from 'react';
import { X, RefreshCw } from 'lucide-react';
import type { OllamaConfig, OllamaStatus } from '../lib/ollama';

interface Props {
  config: OllamaConfig;
  status: OllamaStatus;
  onSave: (c: OllamaConfig) => void;
  onRecheck: () => void;
  onClose: () => void;
}

export default function SettingsModal({ config, status, onSave, onRecheck, onClose }: Props) {
  const [baseUrl, setBaseUrl] = useState(config.baseUrl);
  const [model, setModel] = useState(config.model);

  const save = () => {
    onSave({ baseUrl: baseUrl.trim() || config.baseUrl, model: model.trim() || config.model });
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <div className="max-h-full w-full max-w-lg overflow-y-auto rounded-2xl border border-surface-border bg-surface p-5" onClick={(e) => e.stopPropagation()}>
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-semibold">MurphyGAN settings</h3>
          <button onClick={onClose} aria-label="Close" className="rounded p-1 text-neutral-400 hover:bg-neutral-700">
            <X size={16} />
          </button>
        </div>

        <div className="space-y-3">
          <label className="block text-xs text-neutral-400">
            Ollama endpoint
            <input className="input mt-1" value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder="http://localhost:11434" />
          </label>
          <label className="block text-xs text-neutral-400">
            Model tag
            <input className="input mt-1" list="ollama-models" value={model} onChange={(e) => setModel(e.target.value)} placeholder="llama3.2" />
            <datalist id="ollama-models">
              {status.models.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          </label>
          {status.models.length > 0 && (
            <p className="text-xs text-neutral-500">Installed: {status.models.join(', ')}</p>
          )}
        </div>

        <div className="mt-4 space-y-2 rounded-lg bg-neutral-900 p-3 text-xs text-neutral-300">
          <p className="font-medium text-neutral-100">Setup</p>
          <p>1. Install Ollama and pull a model:</p>
          <pre className="overflow-x-auto rounded bg-black p-2 text-emerald-300">ollama pull llama3.2</pre>
          <p>2. Allow this web page to call Ollama (CORS), then start the server:</p>
          <p className="text-neutral-500">PowerShell</p>
          <pre className="overflow-x-auto rounded bg-black p-2 text-emerald-300">{`$env:OLLAMA_ORIGINS="*"; ollama serve`}</pre>
          <p className="text-neutral-500">macOS / Linux</p>
          <pre className="overflow-x-auto rounded bg-black p-2 text-emerald-300">OLLAMA_ORIGINS="*" ollama serve</pre>
          <p className="text-neutral-500">
            If Ollama already runs as a background app/service, quit it first (or set OLLAMA_ORIGINS as a system environment variable and restart it).
          </p>
        </div>

        <div className="mt-4 flex justify-between">
          <button className="btn btn-ghost" onClick={onRecheck}>
            <RefreshCw size={14} /> Test connection
          </button>
          <button className="btn btn-primary" onClick={save}>
            Save
          </button>
        </div>
      </div>
    </div>
  );
}
