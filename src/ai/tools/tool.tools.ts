import { z } from 'zod';
import { defineTool } from '../types';
import { toolService } from '../../services/tool.service';
import { resolveAssistant } from '../../commands/assistant.commands';
import { formatToolList } from '../../utils/presenter';
import { vapiToolListSchema, toolAttachmentResultSchema } from '../schemas';

/**
 * "Tool" tools — manage the Vapi tools (functions/capabilities) attached to an
 * assistant. Delegates to toolService, reusing the shared assistant resolver.
 * Named with a "vapi_*_tool" flavor to avoid confusion with the AI tools in
 * this registry.
 */

export const vapiToolTools = [
  defineTool({
    name: 'vapi_list_tools',
    description:
      'List the tools (functions/capabilities) available in the Vapi account that can ' +
      'be attached to assistants.',
    inputSchema: {},
    outputData: vapiToolListSchema,
    async handler() {
      const tools = await toolService.list();
      return { summary: formatToolList(tools), data: tools };
    },
  }),

  defineTool({
    name: 'vapi_attach_tool',
    description:
      'Attach a Vapi tool (by tool id) to an assistant so the assistant can use it ' +
      'during calls.',
    inputSchema: {
      assistant: z.string().min(1).describe('Assistant name or id.'),
      toolId: z.string().min(1).describe('The id of the Vapi tool to attach.'),
    },
    outputData: toolAttachmentResultSchema,
    async handler(input) {
      const assistant = await resolveAssistant(input.assistant);
      const updated = await toolService.attachToAssistant(assistant.id, input.toolId);
      const count = updated.model?.toolIds?.length ?? 0;
      return {
        summary: `Attached tool ${input.toolId} to "${assistant.name ?? assistant.id}" (now ${count} tool(s)).`,
        data: { assistantId: assistant.id, toolIds: updated.model?.toolIds ?? [] },
      };
    },
  }),

  defineTool({
    name: 'vapi_remove_tool',
    description: 'Remove/detach a Vapi tool (by tool id) from an assistant.',
    inputSchema: {
      assistant: z.string().min(1).describe('Assistant name or id.'),
      toolId: z.string().min(1).describe('The id of the Vapi tool to remove.'),
    },
    outputData: toolAttachmentResultSchema,
    async handler(input) {
      const assistant = await resolveAssistant(input.assistant);
      const updated = await toolService.detachFromAssistant(assistant.id, input.toolId);
      const count = updated.model?.toolIds?.length ?? 0;
      return {
        summary: `Removed tool ${input.toolId} from "${assistant.name ?? assistant.id}" (now ${count} tool(s)).`,
        data: { assistantId: assistant.id, toolIds: updated.model?.toolIds ?? [] },
      };
    },
  }),
];
