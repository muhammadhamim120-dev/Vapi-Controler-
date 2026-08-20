import { z } from 'zod';
import { defineTool } from '../types';
import { promptService } from '../../services/prompt.service';
import { resolveAssistant } from '../../commands/assistant.commands';
import { formatAssistantDetail } from '../../utils/presenter';
import { assistantSchema } from '../schemas';

/**
 * Prompt / voice / model tools — edits to an assistant's behavior and delivery.
 * Delegates to promptService (which safely read-modify-writes the assistant's
 * nested model/voice blocks) after resolving the assistant by name or id.
 * Returns the refreshed assistant as structured data.
 */

export const promptTools = [
  defineTool({
    name: 'vapi_update_system_prompt',
    description:
      "Replace an assistant's system prompt (its core instructions/persona). Use for " +
      '"update the prompt of X", "change what X says/does", "make X behave like ...".',
    inputSchema: {
      assistant: z.string().min(1).describe('Assistant name or id.'),
      prompt: z.string().min(1).describe('The new full system prompt text.'),
    },
    outputData: assistantSchema,
    async handler(input) {
      const assistant = await resolveAssistant(input.assistant);
      const updated = await promptService.updateSystemPrompt(assistant.id, input.prompt);
      return { summary: `Updated system prompt.\n${formatAssistantDetail(updated)}`, data: updated };
    },
  }),

  defineTool({
    name: 'vapi_update_first_message',
    description:
      "Change the first message an assistant speaks when a call starts (its greeting).",
    inputSchema: {
      assistant: z.string().min(1).describe('Assistant name or id.'),
      message: z.string().min(1).describe('The new first message / greeting.'),
    },
    outputData: assistantSchema,
    async handler(input) {
      const assistant = await resolveAssistant(input.assistant);
      const updated = await promptService.updateFirstMessage(assistant.id, input.message);
      return { summary: `Updated first message.\n${formatAssistantDetail(updated)}`, data: updated };
    },
  }),

  defineTool({
    name: 'vapi_change_voice',
    description:
      "Change an assistant's voice (TTS provider + voice id), e.g. switch to a " +
      'different 11labs voice.',
    inputSchema: {
      assistant: z.string().min(1).describe('Assistant name or id.'),
      provider: z.string().min(1).describe('Voice provider, e.g. "11labs", "playht".'),
      voiceId: z.string().min(1).describe('Voice id for the chosen provider, e.g. "rachel".'),
    },
    outputData: assistantSchema,
    async handler(input) {
      const assistant = await resolveAssistant(input.assistant);
      const updated = await promptService.changeVoice(assistant.id, input.provider, input.voiceId);
      return { summary: `Changed voice.\n${formatAssistantDetail(updated)}`, data: updated };
    },
  }),

  defineTool({
    name: 'vapi_change_model',
    description:
      "Change an assistant's LLM (model provider + model id), preserving its system " +
      'prompt. E.g. switch from gpt-4o to a different model.',
    inputSchema: {
      assistant: z.string().min(1).describe('Assistant name or id.'),
      provider: z.string().min(1).describe('Model provider, e.g. "openai", "anthropic".'),
      model: z.string().min(1).describe('Model id, e.g. "gpt-4o".'),
    },
    outputData: assistantSchema,
    async handler(input) {
      const assistant = await resolveAssistant(input.assistant);
      const updated = await promptService.changeModel(assistant.id, input.provider, input.model);
      return { summary: `Changed model.\n${formatAssistantDetail(updated)}`, data: updated };
    },
  }),
];
