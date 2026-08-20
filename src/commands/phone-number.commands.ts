import { phoneNumberService } from '../services/phone-number.service';
import { resolveAssistant } from './assistant.commands';
import { formatPhoneNumberLine, formatPhoneNumberList } from '../utils/presenter';
import { PhoneNumber } from '../types';

/**
 * Command handlers for phone numbers: listing and assigning an assistant.
 * The phone number can be referenced by its Vapi id or by its E.164 string;
 * the assistant by name or id.
 */
export const phoneNumberCommands = {
  async list(): Promise<string> {
    const numbers = await phoneNumberService.list();
    return formatPhoneNumberList(numbers);
  },

  async assign(phoneRef: string, assistantRef: string): Promise<string> {
    const phone = await resolvePhoneNumber(phoneRef);
    const assistant = await resolveAssistant(assistantRef);
    const updated = await phoneNumberService.assignAssistant(phone.id, assistant.id);
    return (
      `Assigned assistant "${assistant.name ?? assistant.id}" to ` +
      `${updated.number ?? updated.id}.\n${formatPhoneNumberLine(updated)}`
    );
  },
};

/** Resolve a phone number by id or by its E.164 number string. */
export async function resolvePhoneNumber(ref: string): Promise<PhoneNumber> {
  const value = ref.trim();

  // A leading "+" or all-digits string is treated as an E.164 number.
  if (value.startsWith('+') || /^\d[\d\s-]+$/.test(value)) {
    const byNumber = await phoneNumberService.findByNumber(value);
    if (byNumber) return byNumber;
  }

  // Otherwise assume it's an id and fetch directly.
  return phoneNumberService.get(value);
}
