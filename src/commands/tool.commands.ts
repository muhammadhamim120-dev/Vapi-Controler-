import { toolService } from '../services/tool.service';
import { resolveAssistant } from './assistant.commands';
import { formatToolList } from '../utils/presenter';

/**
 * Command handlers for tools: listing org tools and attaching/removing a tool
 * on an assistant (resolved by name or id).
 */
export const toolCommands = {
  async list(): Promise<string> {
    const tools = await toolService.list();
    return formatToolList(tools);
  },

  async attach(assistantRef: string, toolId: string): Promise<string> {
    const assistant = await resolveAssistant(assistantRef);
    const updated = await toolService.attachToAssistant(assistant.id, toolId);
    const count = updated.model?.toolIds?.length ?? 0;
    return `Attached tool ${toolId} to "${assistant.name ?? assistant.id}" (now ${count} tool(s)).`;
  },

  async remove(assistantRef: string, toolId: string): Promise<string> {
    const assistant = await resolveAssistant(assistantRef);
    const updated = await toolService.detachFromAssistant(assistant.id, toolId);
    const count = updated.model?.toolIds?.length ?? 0;
    return `Removed tool ${toolId} from "${assistant.name ?? assistant.id}" (now ${count} tool(s)).`;
  },
};
