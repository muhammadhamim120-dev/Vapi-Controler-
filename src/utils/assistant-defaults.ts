import { CreateAssistantInput } from '../types';

/**
 * Sensible, production-reasonable defaults for a new assistant.
 *
 * The natural-language layer often has only a name and a rough purpose
 * ("customer support assistant named Support Bot"). This builder fills in a
 * complete, valid create payload so the user doesn't have to specify a model,
 * voice, and system prompt every time — while still letting any field be
 * overridden.
 */

export interface BuildAssistantOptions {
  name: string;
  /** Free-text purpose used to tailor the default system prompt. */
  purpose?: string;
  systemPrompt?: string;
  firstMessage?: string;
  modelProvider?: string;
  model?: string;
  voiceProvider?: string;
  voiceId?: string;
}

// Defaults chosen to be widely available on Vapi accounts.
const DEFAULT_MODEL_PROVIDER = 'openai';
const DEFAULT_MODEL = 'gpt-4o';
const DEFAULT_VOICE_PROVIDER = '11labs';
const DEFAULT_VOICE_ID = 'burt';

export function buildAssistantInput(opts: BuildAssistantOptions): CreateAssistantInput {
  const purpose = opts.purpose?.trim() || 'a helpful assistant';

  const systemPrompt =
    opts.systemPrompt?.trim() ||
    `You are ${opts.name}, ${purpose}. ` +
      `Be concise, friendly, and professional. Keep responses short and ` +
      `natural since they will be spoken aloud. If you cannot help with ` +
      `something, say so honestly and offer an alternative.`;

  const firstMessage =
    opts.firstMessage?.trim() || `Hi, this is ${opts.name}. How can I help you today?`;

  return {
    name: opts.name,
    firstMessage,
    model: {
      provider: opts.modelProvider ?? DEFAULT_MODEL_PROVIDER,
      model: opts.model ?? DEFAULT_MODEL,
      messages: [{ role: 'system', content: systemPrompt }],
      temperature: 0.7,
    },
    voice: {
      provider: opts.voiceProvider ?? DEFAULT_VOICE_PROVIDER,
      voiceId: opts.voiceId ?? DEFAULT_VOICE_ID,
    },
  };
}
