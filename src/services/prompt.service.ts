import { assistantService, requireAssistantModel } from './assistant.service';
import { logger } from '../utils/logger';
import { Assistant, ModelMessage } from '../types';

/**
 * PromptService — higher-level edits to an assistant's "brain" and voice.
 *
 * Why a separate service? Vapi's PATCH replaces nested objects (`model`,
 * `voice`) wholesale rather than deep-merging. So changing *just* the system
 * prompt safely means: read the current assistant, mutate the relevant piece,
 * and send the complete nested block back. Centralizing that read-modify-write
 * here keeps every prompt operation correct and consistent.
 */
export const promptService = {
  /** Replace (or insert) the system prompt in the assistant's model. */
  async updateSystemPrompt(id: string, systemPrompt: string): Promise<Assistant> {
    logger.info(`Updating system prompt for assistant ${id}`);
    const current = await assistantService.get(id);
    const model = requireAssistantModel(current);

    const messages = replaceSystemMessage(model.messages ?? [], systemPrompt);
    return assistantService.update(id, { model: { ...model, messages } });
  },

  /** Update the assistant's first spoken message. */
  async updateFirstMessage(id: string, firstMessage: string): Promise<Assistant> {
    logger.info(`Updating first message for assistant ${id}`);
    return assistantService.update(id, { firstMessage });
  },

  /** Change the voice provider and/or voice id. */
  async changeVoice(id: string, provider: string, voiceId: string): Promise<Assistant> {
    logger.info(`Changing voice for assistant ${id} to ${provider}/${voiceId}`);
    return assistantService.update(id, { voice: { provider, voiceId } });
  },

  /**
   * Change the LLM provider and/or model, preserving the existing messages
   * (system prompt) and other model settings.
   */
  async changeModel(id: string, provider: string, model: string): Promise<Assistant> {
    logger.info(`Changing model for assistant ${id} to ${provider}/${model}`);
    const current = await assistantService.get(id);
    const existing = requireAssistantModel(current);
    return assistantService.update(id, {
      model: { ...existing, provider, model },
    });
  },
};

/**
 * Return a new messages array where the single system message is replaced
 * (or prepended if none exists). Non-system messages are preserved in order.
 */
export function replaceSystemMessage(
  messages: ModelMessage[],
  systemPrompt: string,
): ModelMessage[] {
  const withoutSystem = messages.filter((m) => m.role !== 'system');
  return [{ role: 'system', content: systemPrompt }, ...withoutSystem];
}
