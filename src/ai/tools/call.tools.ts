import { z } from 'zod';
import { defineTool } from '../types';
import { callService } from '../../services/call.service';
import { resolveAssistant } from '../../commands/assistant.commands';
import { formatCallDetail, formatCallList } from '../../utils/presenter';
import { StartCallInput } from '../../types';
import { callSchema, callListSchema, endCallResultSchema } from '../schemas';

/**
 * Call tools — start/end calls and inspect call history. Delegates to
 * callService, resolving assistant names→ids via the shared resolver.
 */

export const callTools = [
  defineTool({
    name: 'vapi_start_call',
    description:
      'Start (place) a call using an assistant. For an outbound phone call, provide ' +
      'the assistant, a destination number (toNumber), and the Vapi phoneNumberId to ' +
      'call from. Use for "start a call", "make a test call with X".',
    inputSchema: {
      assistant: z.string().optional().describe('Assistant name or id to handle the call.'),
      toNumber: z.string().optional().describe('Destination phone number in E.164, e.g. "+15551234567".'),
      phoneNumberId: z.string().optional().describe('Vapi phone number id to call FROM.'),
      name: z.string().optional().describe('Optional label for the call.'),
    },
    outputData: callSchema,
    async handler(input) {
      const payload: StartCallInput = {};
      if (input.assistant) {
        const assistant = await resolveAssistant(input.assistant);
        payload.assistantId = assistant.id;
      }
      if (input.phoneNumberId) payload.phoneNumberId = input.phoneNumberId;
      if (input.toNumber) payload.customer = { number: input.toNumber };
      if (input.name) payload.name = input.name;

      const call = await callService.start(payload);
      return { summary: `Started call.\n${formatCallDetail(call)}`, data: call };
    },
  }),

  defineTool({
    name: 'vapi_end_call',
    description: 'End an in-progress call by its call id.',
    inputSchema: {
      callId: z.string().min(1).describe('The id of the call to end.'),
    },
    outputData: endCallResultSchema,
    async handler(input) {
      const result = await callService.end(input.callId);
      const summary = result.ended
        ? `Requested end of call ${input.callId} (was: ${result.status}).`
        : `Call ${input.callId} was already ended; nothing to do.`;
      return { summary, data: { callId: input.callId, ...result } };
    },
  }),

  defineTool({
    name: 'vapi_list_calls',
    description:
      'List recent calls (call history) with status, type, and destination. Use for ' +
      '"list calls", "show call history".',
    inputSchema: {},
    outputData: callListSchema,
    async handler() {
      const calls = await callService.list();
      return { summary: formatCallList(calls), data: calls };
    },
  }),

  defineTool({
    name: 'vapi_get_call',
    description: 'Get full details for a single call by its id.',
    inputSchema: {
      callId: z.string().min(1).describe('The id of the call to fetch.'),
    },
    outputData: callSchema,
    async handler(input) {
      const call = await callService.get(input.callId);
      return { summary: formatCallDetail(call), data: call };
    },
  }),
];
