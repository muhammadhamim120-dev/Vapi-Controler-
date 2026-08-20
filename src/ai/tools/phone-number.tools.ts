import { z } from 'zod';
import { defineTool } from '../types';
import { phoneNumberService } from '../../services/phone-number.service';
import { resolvePhoneNumber } from '../../commands/phone-number.commands';
import { resolveAssistant } from '../../commands/assistant.commands';
import { formatPhoneNumberLine, formatPhoneNumberList } from '../../utils/presenter';
import { phoneNumberSchema, phoneNumberListSchema } from '../schemas';

/**
 * Phone number tools — list owned numbers and assign an assistant to one.
 * Delegates to phoneNumberService, reusing the shared phone/assistant resolvers.
 */

export const phoneNumberTools = [
  defineTool({
    name: 'vapi_list_phone_numbers',
    description:
      'List the phone numbers in the Vapi account, including which assistant (if any) ' +
      'each is assigned to. Use for "list phone numbers" or to find a phoneNumberId.',
    inputSchema: {},
    outputData: phoneNumberListSchema,
    async handler() {
      const numbers = await phoneNumberService.list();
      return { summary: formatPhoneNumberList(numbers), data: numbers };
    },
  }),

  defineTool({
    name: 'vapi_assign_phone_number',
    description:
      'Assign an assistant to a phone number so that number is answered by that ' +
      'assistant. Identify the number by its E.164 string or id, and the assistant by ' +
      'name or id.',
    inputSchema: {
      phone: z.string().min(1).describe('Phone number in E.164 (e.g. "+15551234567") or its Vapi id.'),
      assistant: z.string().min(1).describe('Assistant name or id to assign.'),
    },
    outputData: phoneNumberSchema,
    async handler(input) {
      const phone = await resolvePhoneNumber(input.phone);
      const assistant = await resolveAssistant(input.assistant);
      const updated = await phoneNumberService.assignAssistant(phone.id, assistant.id);
      return {
        summary:
          `Assigned assistant "${assistant.name ?? assistant.id}" to ` +
          `${updated.number ?? updated.id}.\n${formatPhoneNumberLine(updated)}`,
        data: updated,
      };
    },
  }),
];
