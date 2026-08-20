import { callService } from '../services/call.service';
import { resolveAssistant } from './assistant.commands';
import { formatCallDetail, formatCallList } from '../utils/presenter';
import { StartCallInput } from '../types';

/**
 * Command handlers for calls.
 *
 * `start` accepts a human-friendly shape: an assistant *name or id*, an
 * optional phone-number id, and a destination number. It resolves the
 * assistant name to an id before calling the service, so the natural-language
 * layer can say "start a call with Support Bot to +1555...".
 */

export interface StartCallOptions {
  assistant?: string; // name or id of a saved assistant
  phoneNumberId?: string;
  toNumber?: string;
  name?: string;
}

export const callCommands = {
  async start(opts: StartCallOptions): Promise<string> {
    const input: StartCallInput = {};

    if (opts.assistant) {
      const assistant = await resolveAssistant(opts.assistant);
      input.assistantId = assistant.id;
    }
    if (opts.phoneNumberId) input.phoneNumberId = opts.phoneNumberId;
    if (opts.toNumber) input.customer = { number: opts.toNumber };
    if (opts.name) input.name = opts.name;

    const call = await callService.start(input);
    return `Started call.\n${formatCallDetail(call)}`;
  },

  async end(callId: string): Promise<string> {
    const result = await callService.end(callId);
    if (!result.ended) {
      return `Call ${callId} was already ended; nothing to do.`;
    }
    return `Requested end of call ${callId} (was: ${result.status}).`;
  },

  async list(): Promise<string> {
    const calls = await callService.list();
    return formatCallList(calls);
  },

  async get(callId: string): Promise<string> {
    const call = await callService.get(callId);
    return formatCallDetail(call);
  },
};
