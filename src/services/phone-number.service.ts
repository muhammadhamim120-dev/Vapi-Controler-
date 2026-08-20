import { get, patch } from '../api/http';
import { logger } from '../utils/logger';
import {
  ListPhoneNumbersParams,
  PhoneNumber,
  UpdatePhoneNumberInput,
} from '../types';

/**
 * PhoneNumberService — Vapi "phone-number" REST operations used by this
 * controller: listing owned numbers and assigning an assistant to one.
 */
export const phoneNumberService = {
  /** List phone numbers. GET /phone-number */
  async list(params?: ListPhoneNumbersParams): Promise<PhoneNumber[]> {
    logger.info('Listing phone numbers');
    return get<PhoneNumber[]>('/phone-number', params);
  },

  /** Fetch a single phone number. GET /phone-number/:id */
  async get(id: string): Promise<PhoneNumber> {
    logger.info(`Fetching phone number ${id}`);
    return get<PhoneNumber>(`/phone-number/${id}`);
  },

  /** Update a phone number. PATCH /phone-number/:id */
  async update(id: string, input: UpdatePhoneNumberInput): Promise<PhoneNumber> {
    logger.info(`Updating phone number ${id}`);
    return patch<PhoneNumber>(`/phone-number/${id}`, input);
  },

  /** Assign an assistant to a phone number (a common special-case of update). */
  async assignAssistant(id: string, assistantId: string): Promise<PhoneNumber> {
    logger.info(`Assigning assistant ${assistantId} to phone number ${id}`);
    return this.update(id, { assistantId });
  },

  /** Find a phone number by its E.164 string (e.g. "+15551234567"). */
  async findByNumber(number: string): Promise<PhoneNumber | undefined> {
    const numbers = await this.list();
    const target = number.trim();
    return numbers.find((n) => n.number === target);
  },
};
