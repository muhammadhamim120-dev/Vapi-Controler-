import { z } from 'zod';

/**
 * Output schemas — strongly-typed Zod descriptions of the STRUCTURED DATA each
 * tool returns. These power the per-tool MCP `outputSchema` (SDK best practice):
 * clients (and Claude) learn the exact shape of `data`, and the SDK validates
 * every success result against it.
 *
 * Two deliberate robustness choices so live Vapi responses always validate:
 *   1. `.catchall(z.unknown())` — tolerate any extra fields Vapi adds later.
 *   2. Optional descriptive fields use `.nullish()` (accept string | null |
 *      undefined) because Vapi frequently returns `null` for absent values, and
 *      a plain `.optional()` would reject `null` and fail validation.
 *
 * Fields we set ourselves (ids, `deleted`, `ended`, `toolIds`) stay strict.
 */

/** Object schema that tolerates unknown extra keys (forward-compatible). */
function loose(shape: z.ZodRawShape) {
  return z.object(shape).catchall(z.unknown());
}

// Convenience: a value that may be present, absent, or explicitly null.
const nstr = () => z.string().nullish();
const nnum = () => z.number().nullish();

// ---- Assistant ----
export const modelMessageSchema = loose({
  role: z.string(),
  content: z.string(),
});

export const assistantModelSchema = loose({
  provider: nstr(),
  model: nstr(),
  messages: z.array(modelMessageSchema).nullish(),
  temperature: nnum(),
  maxTokens: nnum(),
  toolIds: z.array(z.string()).nullish(),
});

export const assistantVoiceSchema = loose({
  provider: nstr(),
  voiceId: nstr(),
});

export const assistantSchema = loose({
  id: z.string(),
  name: nstr(),
  model: assistantModelSchema.nullish(),
  voice: assistantVoiceSchema.nullish(),
  firstMessage: nstr(),
  createdAt: nstr(),
  updatedAt: nstr(),
});

export const assistantListSchema = z.array(assistantSchema);

export const deleteAssistantResultSchema = loose({
  id: z.string(),
  name: nstr(),
  deleted: z.boolean(),
});

// ---- Call ----
export const callSchema = loose({
  id: z.string(),
  assistantId: nstr(),
  phoneNumberId: nstr(),
  customer: loose({ number: nstr(), name: nstr() }).nullish(),
  status: nstr(),
  type: nstr(),
  startedAt: nstr(),
  endedAt: nstr(),
  endedReason: nstr(),
  cost: nnum(),
});

export const callListSchema = z.array(callSchema);

export const endCallResultSchema = loose({
  callId: z.string(),
  ended: z.boolean(),
  status: nstr(),
});

// ---- Phone number ----
export const phoneNumberSchema = loose({
  id: z.string(),
  number: nstr(),
  name: nstr(),
  provider: nstr(),
  assistantId: nstr(),
  createdAt: nstr(),
  updatedAt: nstr(),
});

export const phoneNumberListSchema = z.array(phoneNumberSchema);

// ---- Vapi tool ----
export const vapiToolSchema = loose({
  id: z.string(),
  type: nstr(),
  function: loose({ name: nstr(), description: nstr() }).nullish(),
  createdAt: nstr(),
});

export const vapiToolListSchema = z.array(vapiToolSchema);

export const toolAttachmentResultSchema = loose({
  assistantId: z.string(),
  toolIds: z.array(z.string()),
});

// ---- System / diagnostics ----
export const healthCheckSchema = loose({
  status: z.string(),
  server: loose({ name: z.string(), version: z.string() }),
  toolCount: z.number(),
  uptimeSeconds: z.number(),
  config: loose({
    baseUrl: z.string(),
    apiKeyConfigured: z.boolean(),
    timeoutMs: z.number(),
    logLevel: z.string(),
  }),
  timestamp: z.string(),
});

export const connectionResultSchema = loose({
  reachable: z.boolean(),
  authenticated: z.boolean(),
  baseUrl: z.string(),
  status: z.number(),
  latencyMs: z.number(),
  checkedAt: z.string(),
  error: nstr(),
});

export const accountInfoSchema = loose({
  authenticated: z.boolean(),
  baseUrl: z.string(),
  apiKeyFingerprint: z.string(),
  counts: loose({
    assistants: z.number(),
    phoneNumbers: z.number(),
    tools: z.number(),
  }),
  checkedAt: z.string(),
});
