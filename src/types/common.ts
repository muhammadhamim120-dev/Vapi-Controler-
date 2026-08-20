/**
 * Shared, domain-agnostic types.
 * Domain-specific types (assistants, calls, etc.) live in their own files
 * and are re-exported from `types/index.ts`.
 */

/** Standard shape for a normalized error coming out of the API client. */
export interface ApiErrorShape {
  /** HTTP status code, or 0 for network/timeout errors. */
  status: number;
  /** Human-readable message extracted from the API or the transport layer. */
  message: string;
  /** The raw error body returned by Vapi, if any. */
  details?: unknown;
}

/** Common Vapi voice provider identifiers (non-exhaustive but typed for DX). */
export type VoiceProvider =
  | '11labs'
  | 'playht'
  | 'openai'
  | 'azure'
  | 'deepgram'
  | 'rime-ai'
  | 'cartesia'
  | (string & {}); // allow future providers without losing autocomplete

/** Common Vapi model provider identifiers. */
export type ModelProvider =
  | 'openai'
  | 'anthropic'
  | 'google'
  | 'groq'
  | 'together-ai'
  | (string & {});
