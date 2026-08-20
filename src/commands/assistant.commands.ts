import { assistantService } from '../services/assistant.service';
import { buildAssistantInput, BuildAssistantOptions } from '../utils/assistant-defaults';
import {
  formatAssistantDetail,
  formatAssistantList,
} from '../utils/presenter';
import { UpdateAssistantInput } from '../types';

/**
 * Command handlers for assistants.
 *
 * A "handler" orchestrates: it takes already-parsed arguments (from the CLI or
 * the natural-language layer), calls the service, and returns a string ready
 * to show the user. Handlers never format HTTP details — that's the service's
 * job — and never parse language — that's the router's job.
 *
 * Errors are allowed to propagate; the top-level CLI catches and renders them
 * once, so we don't scatter try/catch noise through every handler.
 */
export const assistantCommands = {
  /** Create an assistant from a name + optional persona/overrides. */
  async create(opts: BuildAssistantOptions): Promise<string> {
    const payload = buildAssistantInput(opts);
    const created = await assistantService.create(payload);
    return `Created assistant.\n${formatAssistantDetail(created)}`;
  },

  /** List all assistants. */
  async list(): Promise<string> {
    const assistants = await assistantService.list();
    return formatAssistantList(assistants);
  },

  /** Show details for one assistant, resolved by id or name. */
  async get(idOrName: string): Promise<string> {
    const assistant = await resolveAssistant(idOrName);
    return formatAssistantDetail(assistant);
  },

  /** Apply an arbitrary update to an assistant resolved by id or name. */
  async update(idOrName: string, changes: UpdateAssistantInput): Promise<string> {
    const assistant = await resolveAssistant(idOrName);
    const updated = await assistantService.update(assistant.id, changes);
    return `Updated assistant.\n${formatAssistantDetail(updated)}`;
  },

  /** Delete an assistant resolved by id or name. */
  async remove(idOrName: string): Promise<string> {
    const assistant = await resolveAssistant(idOrName);
    await assistantService.remove(assistant.id);
    return `Deleted assistant "${assistant.name ?? assistant.id}" (${assistant.id}).`;
  },
};

/**
 * Resolve a user-supplied identifier to a concrete assistant.
 * Accepts either a Vapi id or a human name ("Support Bot"). This is what lets
 * commands read naturally while still hitting id-based endpoints.
 */
export async function resolveAssistant(idOrName: string) {
  const value = idOrName.trim();

  // Heuristic: Vapi ids are UUIDs. If it looks like one, try a direct fetch.
  if (looksLikeId(value)) {
    return assistantService.get(value);
  }

  const byName = await assistantService.findByName(value);
  if (!byName) {
    throw new Error(
      `No assistant found matching "${value}". ` +
        `Use its exact name or id (try the "list assistants" command).`,
    );
  }
  return byName;
}

/** Cheap UUID-ish check to decide whether to treat input as an id. */
function looksLikeId(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}
