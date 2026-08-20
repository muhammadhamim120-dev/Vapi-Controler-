import { z } from 'zod';
import { defineTool } from '../types';
import { assistantService } from '../../services/assistant.service';
import { resolveAssistant } from '../../commands/assistant.commands';
import { buildAssistantInput } from '../../utils/assistant-defaults';
import { formatAssistantDetail, formatAssistantList } from '../../utils/presenter';
import { UpdateAssistantInput } from '../../types';
import { assistantSchema, assistantListSchema, deleteAssistantResultSchema } from '../schemas';

/**
 * Assistant tools.
 *
 * Each tool declares a schema/description for the agent, then delegates to the
 * EXISTING service layer for the actual work — reusing the shared name→id
 * resolver (resolveAssistant), the defaults builder, and the presenter. No
 * business logic is reimplemented here.
 *
 * Every handler returns BOTH:
 *   - `summary`: a human-readable string (for Claude to relay), and
 *   - `data`: the real, structured Vapi object/array (for programmatic use).
 */

export const assistantTools = [
  defineTool({
    name: 'vapi_create_assistant',
    description:
      'Create a new Vapi voice assistant. Use when the user wants to make/add a new ' +
      'assistant (e.g. "create a school receptionist assistant named Front Desk"). ' +
      'Only "name" is required; sensible defaults are applied for model, voice, and ' +
      'system prompt unless overridden.',
    inputSchema: {
      name: z.string().min(1).describe('Display name for the assistant, e.g. "School Receptionist".'),
      purpose: z
        .string()
        .optional()
        .describe('Short description of the assistant\'s role, used to tailor the default system prompt.'),
      systemPrompt: z.string().optional().describe('Full system prompt; overrides the generated default.'),
      firstMessage: z.string().optional().describe('The first line the assistant speaks.'),
      modelProvider: z.string().optional().describe('LLM provider, e.g. "openai", "anthropic".'),
      model: z.string().optional().describe('Model id, e.g. "gpt-4o".'),
      voiceProvider: z.string().optional().describe('Voice/TTS provider, e.g. "11labs".'),
      voiceId: z.string().optional().describe('Voice id for the chosen provider.'),
    },
    outputData: assistantSchema,
    async handler(input) {
      const assistant = await assistantService.create(buildAssistantInput(input));
      return { summary: `Created assistant.\n${formatAssistantDetail(assistant)}`, data: assistant };
    },
  }),

  defineTool({
    name: 'vapi_list_assistants',
    description:
      'List all Vapi assistants in the account, with their ids, model, and voice. ' +
      'Use when the user asks to see/list/show their assistants, or when you need an ' +
      'assistant id before another operation.',
    inputSchema: {},
    outputData: assistantListSchema,
    async handler() {
      const assistants = await assistantService.list();
      return { summary: formatAssistantList(assistants), data: assistants };
    },
  }),

  defineTool({
    name: 'vapi_get_assistant',
    description:
      'Get full details for one assistant, identified by its name or id. Use when the ' +
      'user asks about a specific assistant ("show me School Receptionist").',
    inputSchema: {
      assistant: z.string().min(1).describe('Assistant name (e.g. "School Receptionist") or its Vapi id.'),
    },
    outputData: assistantSchema,
    async handler(input) {
      const assistant = await resolveAssistant(input.assistant);
      return { summary: formatAssistantDetail(assistant), data: assistant };
    },
  }),

  defineTool({
    name: 'vapi_update_assistant',
    description:
      'Update basic fields of an assistant (its display name and/or first message). ' +
      'For prompt, voice, or model changes use the dedicated tools instead.',
    inputSchema: {
      assistant: z.string().min(1).describe('Assistant name or id to update.'),
      name: z.string().optional().describe('New display name.'),
      firstMessage: z.string().optional().describe('New first spoken message.'),
    },
    outputData: assistantSchema,
    async handler(input) {
      const changes: UpdateAssistantInput = {};
      if (input.name !== undefined) changes.name = input.name;
      if (input.firstMessage !== undefined) changes.firstMessage = input.firstMessage;
      if (Object.keys(changes).length === 0) {
        throw new Error('Provide at least one field to update (name or firstMessage).');
      }
      const assistant = await resolveAssistant(input.assistant);
      const updated = await assistantService.update(assistant.id, changes);
      return { summary: `Updated assistant.\n${formatAssistantDetail(updated)}`, data: updated };
    },
  }),

  defineTool({
    name: 'vapi_delete_assistant',
    description:
      'Permanently delete an assistant, identified by name or id. Use only when the ' +
      'user explicitly asks to delete/remove an assistant.',
    inputSchema: {
      assistant: z.string().min(1).describe('Assistant name or id to delete.'),
    },
    outputData: deleteAssistantResultSchema,
    async handler(input) {
      const assistant = await resolveAssistant(input.assistant);
      await assistantService.remove(assistant.id);
      return {
        summary: `Deleted assistant "${assistant.name ?? assistant.id}" (${assistant.id}).`,
        data: { id: assistant.id, name: assistant.name ?? null, deleted: true },
      };
    },
  }),
];
