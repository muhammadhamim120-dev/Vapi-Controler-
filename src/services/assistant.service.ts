import { del, get, patch, post } from '../api/http';
import { logger } from '../utils/logger';
import {
  Assistant,
  AssistantModel,
  CreateAssistantInput,
  ListAssistantsParams,
  UpdateAssistantInput,
} from '../types';

/**
 * AssistantService — all Vapi "assistant" REST operations in one place.
 *
 * Each method maps 1:1 to a Vapi endpoint. Services deliberately contain no
 * CLI/console concerns; they take typed input, call the API, and return typed
 * data. Logging of the HTTP call itself happens in the client interceptors;
 * here we add a short, human-friendly line describing the *intent*.
 */
export const assistantService = {
  /** Create a new assistant. POST /assistant */
  async create(input: CreateAssistantInput): Promise<Assistant> {
    logger.info(`Creating assistant "${input.name ?? '(unnamed)'}"`);
    return post<Assistant>('/assistant', input);
  },

  /** List assistants. GET /assistant */
  async list(params?: ListAssistantsParams): Promise<Assistant[]> {
    logger.info('Listing assistants');
    return get<Assistant[]>('/assistant', params);
  },

  /** Fetch a single assistant by id. GET /assistant/:id */
  async get(id: string): Promise<Assistant> {
    logger.info(`Fetching assistant ${id}`);
    return get<Assistant>(`/assistant/${id}`);
  },

  /** Update an assistant. PATCH /assistant/:id */
  async update(id: string, input: UpdateAssistantInput): Promise<Assistant> {
    logger.info(`Updating assistant ${id}`);
    return patch<Assistant>(`/assistant/${id}`, input);
  },

  /** Delete an assistant. DELETE /assistant/:id */
  async remove(id: string): Promise<Assistant> {
    logger.info(`Deleting assistant ${id}`);
    return del<Assistant>(`/assistant/${id}`);
  },

  /**
   * Convenience helper: find an assistant by its (case-insensitive) name.
   * The natural-language layer needs this because users say "update Support
   * Bot", not "update assistant 3f2a...". Returns undefined if not found.
   */
  async findByName(name: string): Promise<Assistant | undefined> {
    const assistants = await this.list();
    const target = name.trim().toLowerCase();
    return assistants.find((a) => (a.name ?? '').toLowerCase() === target);
  },
};

/**
 * Return an assistant's model block or throw a clear error if it has none.
 * Shared by the prompt and tool services, both of which read-modify-write the
 * nested `model` object (Vapi replaces it wholesale on PATCH).
 */
export function requireAssistantModel(assistant: Assistant): AssistantModel {
  if (!assistant.model) {
    throw new Error(`Assistant ${assistant.id} has no model configuration to modify.`);
  }
  return assistant.model;
}
