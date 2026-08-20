import { promptService } from '../services/prompt.service';
import { resolveAssistant } from './assistant.commands';
import { formatAssistantDetail } from '../utils/presenter';

/**
 * Command handlers for prompt/voice/model edits.
 * Each resolves the assistant by name or id, applies the change, and returns
 * the refreshed assistant detail so the user sees the effect immediately.
 */
export const promptCommands = {
  async updateSystemPrompt(idOrName: string, systemPrompt: string): Promise<string> {
    const assistant = await resolveAssistant(idOrName);
    const updated = await promptService.updateSystemPrompt(assistant.id, systemPrompt);
    return `Updated system prompt.\n${formatAssistantDetail(updated)}`;
  },

  async updateFirstMessage(idOrName: string, firstMessage: string): Promise<string> {
    const assistant = await resolveAssistant(idOrName);
    const updated = await promptService.updateFirstMessage(assistant.id, firstMessage);
    return `Updated first message.\n${formatAssistantDetail(updated)}`;
  },

  async changeVoice(idOrName: string, provider: string, voiceId: string): Promise<string> {
    const assistant = await resolveAssistant(idOrName);
    const updated = await promptService.changeVoice(assistant.id, provider, voiceId);
    return `Changed voice.\n${formatAssistantDetail(updated)}`;
  },

  async changeModel(idOrName: string, provider: string, model: string): Promise<string> {
    const assistant = await resolveAssistant(idOrName);
    const updated = await promptService.changeModel(assistant.id, provider, model);
    return `Changed model.\n${formatAssistantDetail(updated)}`;
  },
};
