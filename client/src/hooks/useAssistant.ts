import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ChatMessage, TranscriptEntry } from '../lib/types';
import { streamChat, type LlmMessage, type OllamaConfig } from '../lib/ollama';
import { PROMPTS, SYSTEM_PROMPT, buildMeetingContext } from '../lib/context';

export interface Card {
  id: number;
  title: string;
  text: string;
  pending: boolean;
  kind: 'summary' | 'actions' | 'question';
  error?: boolean;
}

/**
 * Llama assistant state, owned by the Room (not the side panel) so results survive closing the panel
 * and are still available for the end-of-meeting summary and notes export.
 */
export function useAssistant(config: OllamaConfig, transcript: TranscriptEntry[], chat: ChatMessage[], onSettled?: () => void) {
  const [cards, setCards] = useState<Card[]>([]);
  const [busy, setBusy] = useState(false);
  const historyRef = useRef<LlmMessage[]>([]); // private Q&A thread
  const abortRef = useRef<AbortController | null>(null);
  const idRef = useRef(0);
  const settledRef = useRef(onSettled);
  settledRef.current = onSettled;

  const context = useMemo(() => buildMeetingContext(transcript, chat), [transcript, chat]);
  const contextRef = useRef(context);
  contextRef.current = context;
  const configRef = useRef(config);
  configRef.current = config;

  useEffect(() => () => abortRef.current?.abort(), []);

  const run = useCallback(async (title: string, kind: Card['kind'], userPrompt: string): Promise<void> => {
    const id = ++idRef.current;
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setBusy(true);
    setCards((c) => [...c, { id, title, kind, text: '', pending: true }]);

    const messages: LlmMessage[] = [
      {
        role: 'system',
        content: `${SYSTEM_PROMPT}\n\n=== MEETING LOG ===\n${contextRef.current || '(Nothing has been said yet.)'}\n=== END LOG ===`,
      },
      ...(kind === 'question' ? historyRef.current : []),
      { role: 'user', content: userPrompt },
    ];

    const patch = (p: Partial<Card>) => setCards((cs) => cs.map((c) => (c.id === id ? { ...c, ...p } : c)));
    try {
      const full = await streamChat(configRef.current, messages, (_t, f) => patch({ text: f }), ctrl.signal);
      patch({ pending: false });
      if (kind === 'question') {
        const turn: LlmMessage[] = [
          { role: 'user', content: userPrompt },
          { role: 'assistant', content: full },
        ];
        historyRef.current = [...historyRef.current, ...turn].slice(-12);
      }
    } catch (e) {
      const aborted = (e as Error).name === 'AbortError';
      patch({ pending: false, error: !aborted, text: aborted ? '(stopped)' : `Error: ${(e as Error).message}` });
    } finally {
      setBusy(false);
      settledRef.current?.();
    }
  }, []);

  const summarize = useCallback(() => run('Summary so far', 'summary', PROMPTS.summarize), [run]);
  const actionItems = useCallback(() => run('Action items', 'actions', PROMPTS.actionItems), [run]);
  const ask = useCallback((q: string) => run(`You: ${q}`, 'question', q), [run]);
  const stop = useCallback(() => abortRef.current?.abort(), []);

  return { cards, busy, summarize, actionItems, ask, stop };
}

export type Assistant = ReturnType<typeof useAssistant>;
