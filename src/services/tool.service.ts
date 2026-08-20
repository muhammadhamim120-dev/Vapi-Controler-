import { get } from '../api/http';
import { assistantService, requireAssistantModel } from './assistant.service';
import { logger } from '../utils/logger';
import { Assistant, ListToolsParams, Tool } from '../types';

/**
 * ToolService — list org-level tools and attach/detach them on assistants.
 *
 * Attaching/detaching is a read-modify-write on the assistant's
 * `model.toolIds` array (Vapi replaces nested `model` wholesale on PATCH),
 * mirroring the pattern used by PromptService.
 */
export const toolService = {
  /** List all tools in the org. GET /tool */
  async list(params?: ListToolsParams): Promise<Tool[]> {
    logger.info('Listing tools');
    return get<Tool[]>('/tool', params);
  },

  /** Fetch a single tool. GET /tool/:id */
  async get(id: string): Promise<Tool> {
    logger.info(`Fetching tool ${id}`);
    return get<Tool>(`/tool/${id}`);
  },

  /** Attach a tool to an assistant (idempotent — no duplicate ids). */
  async attachToAssistant(assistantId: string, toolId: string): Promise<Assistant> {
    logger.info(`Attaching tool ${toolId} to assistant ${assistantId}`);
    const assistant = await assistantService.get(assistantId);
    const model = requireAssistantModel(assistant);
    const toolIds = addUnique(model.toolIds ?? [], toolId);
    return assistantService.update(assistantId, { model: { ...model, toolIds } });
  },

  /** Remove a tool from an assistant. No-op if it wasn't attached. */
  async detachFromAssistant(assistantId: string, toolId: string): Promise<Assistant> {
    logger.info(`Removing tool ${toolId} from assistant ${assistantId}`);
    const assistant = await assistantService.get(assistantId);
    const model = requireAssistantModel(assistant);
    const toolIds = (model.toolIds ?? []).filter((id) => id !== toolId);
    return assistantService.update(assistantId, { model: { ...model, toolIds } });
  },
};

/** Return a new array with `value` appended only if not already present. */
export function addUnique(list: string[], value: string): string[] {
  return list.includes(value) ? [...list] : [...list, value];
}
