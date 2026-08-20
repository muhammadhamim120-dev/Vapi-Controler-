import { ModelProvider, VoiceProvider } from './common';

/**
 * Types describing Vapi Assistant resources and the payloads we send to
 * create/update them. These intentionally cover the fields this controller
 * uses; Vapi supports more, and `[key: string]` escape hatches let advanced
 * callers pass extra fields without fighting the type system.
 */

/** A single chat message used to seed an assistant's model context. */
export interface ModelMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

/** The LLM configuration block of an assistant. */
export interface AssistantModel {
  provider: ModelProvider;
  model: string;
  messages?: ModelMessage[];
  temperature?: number;
  maxTokens?: number;
  /** Tool ids attached to this assistant's model. */
  toolIds?: string[];
  [key: string]: unknown;
}

/** The voice/TTS configuration block of an assistant. */
export interface AssistantVoice {
  provider: VoiceProvider;
  voiceId: string;
  [key: string]: unknown;
}

/** A full assistant resource as returned by the Vapi API. */
export interface Assistant {
  id: string;
  name?: string;
  model?: AssistantModel;
  voice?: AssistantVoice;
  firstMessage?: string;
  createdAt?: string;
  updatedAt?: string;
  [key: string]: unknown;
}

/** Payload for creating an assistant (POST /assistant). */
export interface CreateAssistantInput {
  name?: string;
  model?: AssistantModel;
  voice?: AssistantVoice;
  firstMessage?: string;
  [key: string]: unknown;
}

/** Payload for updating an assistant (PATCH /assistant/:id) — all optional. */
export type UpdateAssistantInput = Partial<CreateAssistantInput>;

/** Optional query parameters when listing assistants (GET /assistant). */
export interface ListAssistantsParams {
  limit?: number;
  createdAtGe?: string;
  createdAtLe?: string;
  [key: string]: unknown;
}
