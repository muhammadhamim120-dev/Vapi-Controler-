/**
 * Types describing Vapi Phone Number resources.
 * A phone number can be linked to an assistant so inbound calls are handled
 * by that assistant, and used as the caller id for outbound calls.
 */

export interface PhoneNumber {
  id: string;
  number?: string;
  name?: string;
  provider?: string;
  /** The assistant currently answering this number, if any. */
  assistantId?: string;
  createdAt?: string;
  updatedAt?: string;
  [key: string]: unknown;
}

/** Fields updatable on a phone number (PATCH /phone-number/:id). */
export interface UpdatePhoneNumberInput {
  assistantId?: string;
  name?: string;
  [key: string]: unknown;
}

export interface ListPhoneNumbersParams {
  limit?: number;
  [key: string]: unknown;
}
