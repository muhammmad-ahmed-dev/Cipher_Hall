/** Minimal client for OpenRouter's chat completions API (https://openrouter.ai/docs). */

export const OPENROUTER_DEFAULT_MODELS = ['google/gemma-4-31b-it:free', 'z-ai/glm-5.3:free', 'openrouter/free'];

export interface ChatTurn {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

/** Comma-separated OPENROUTER_MODEL, or the free defaults. OpenRouter accepts at most three. */
export function openRouterModels(setting?: string): string[] {
  const chosen = (setting ?? '').split(',').map((m) => m.trim()).filter(Boolean);
  return (chosen.length ? chosen : OPENROUTER_DEFAULT_MODELS).slice(0, 3);
}

/**
 * Asks the first model; OpenRouter moves on to the next one when a model is busy or down.
 * Returns null for an empty answer and throws when the request fails.
 */
export async function askOpenRouter(opts: {
  apiKey: string;
  models: string[];
  messages: ChatTurn[];
  baseUrl?: string;
  timeoutMs?: number;
}): Promise<{ text: string; model: string } | null> {
  const res = await fetch(`${opts.baseUrl ?? 'https://openrouter.ai/api/v1'}/chat/completions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${opts.apiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      models: opts.models,
      messages: opts.messages,
      max_tokens: 2500,
      // Some free models think before answering; keep that short and out of the answer.
      reasoning: { effort: 'low', exclude: true },
    }),
    signal: AbortSignal.timeout(opts.timeoutMs ?? 30_000),
  });
  const body = (await res.json().catch(() => null)) as {
    model?: string;
    choices?: { message?: { content?: string | null } }[];
    error?: { code?: number; message?: string };
  } | null;
  // A provider failure can arrive inside a 200 response, so check the body as well.
  if (!res.ok || body?.error) {
    throw new Error(`OpenRouter ${body?.error?.code ?? res.status}: ${body?.error?.message ?? 'request failed'}`);
  }
  const text = body?.choices?.[0]?.message?.content?.trim();
  return text ? { text, model: body?.model ?? opts.models[0] } : null;
}
