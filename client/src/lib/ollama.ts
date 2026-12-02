export interface OllamaConfig {
  baseUrl: string;
  model: string;
}

export const DEFAULT_OLLAMA: OllamaConfig = { baseUrl: 'http://localhost:11434', model: 'llama3.2' };

export interface OllamaStatus {
  state: 'checking' | 'online' | 'model-missing' | 'offline';
  models: string[];
  error?: string;
}

export interface LlmMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

const trimUrl = (u: string) => u.trim().replace(/\/+$/, '');

export async function checkOllama(cfg: OllamaConfig, signal?: AbortSignal): Promise<OllamaStatus> {
  try {
    const res = await fetch(`${trimUrl(cfg.baseUrl)}/api/tags`, { signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as { models?: { name: string }[] };
    const models = (data.models ?? []).map((m) => m.name);
    const wanted = cfg.model.trim();
    const found = models.some((m) => m === wanted || m === `${wanted}:latest` || m.split(':')[0] === wanted);
    return { state: found ? 'online' : 'model-missing', models };
  } catch (e) {
    if ((e as Error).name === 'AbortError') throw e;
    return { state: 'offline', models: [], error: (e as Error).message };
  }
}

/** Streams a chat completion from Ollama (/api/chat, NDJSON). Resolves with the full text. */
export async function streamChat(
  cfg: OllamaConfig,
  messages: LlmMessage[],
  onToken: (token: string, full: string) => void,
  signal?: AbortSignal,
): Promise<string> {
  const res = await fetch(`${trimUrl(cfg.baseUrl)}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: cfg.model.trim(), messages, stream: true }),
    signal,
  });
  if (!res.ok || !res.body) {
    const body = await res.text().catch(() => '');
    throw new Error(`Ollama returned ${res.status}${body ? `: ${body.slice(0, 200)}` : ''}`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let full = '';
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      let nl: number;
      while ((nl = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, nl).trim();
        buffer = buffer.slice(nl + 1);
        if (!line) continue;
        const chunk = JSON.parse(line) as { message?: { content?: string }; error?: string };
        if (chunk.error) throw new Error(chunk.error);
        const token = chunk.message?.content ?? '';
        if (token) {
          full += token;
          onToken(token, full);
        }
      }
    }
  } finally {
    reader.releaseLock();
  }
  return full;
}
