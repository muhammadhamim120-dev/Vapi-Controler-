/**
 * Types describing Vapi Call resources and the payloads used to start calls.
 */

export type CallStatus =
  | 'queued'
  | 'ringing'
  | 'in-progress'
  | 'forwarding'
  | 'ended'
  | (string & {});

export type CallType =
  | 'inboundPhoneCall'
  | 'outboundPhoneCall'
  | 'webCall'
  | (string & {});

/** The person/number being called. */
export interface CallCustomer {
  number?: string;
  name?: string;
  extension?: string;
  [key: string]: unknown;
}

/** Live-control endpoints Vapi attaches to an active call. */
export interface CallMonitor {
  listenUrl?: string;
  controlUrl?: string;
}

/** A call resource as returned by the Vapi API. */
export interface Call {
  id: string;
  assistantId?: string;
  phoneNumberId?: string;
  customer?: CallCustomer;
  status?: CallStatus;
  type?: CallType;
  startedAt?: string;
  endedAt?: string;
  endedReason?: string;
  cost?: number;
  monitor?: CallMonitor;
  [key: string]: unknown;
}

/**
 * Payload for starting a call (POST /call).
 *
 * For an outbound phone call you generally need an `assistantId`, a
 * `phoneNumberId` (the Vapi number you dial *from*), and a `customer.number`
 * (the number you dial *to*). A web/test call can omit phone fields.
 */
export interface StartCallInput {
  assistantId?: string;
  /** Inline assistant config as an alternative to a saved assistantId. */
  assistant?: Record<string, unknown>;
  phoneNumberId?: string;
  customer?: CallCustomer;
  name?: string;
  [key: string]: unknown;
}

/** Optional query parameters when listing calls (GET /call). */
export interface ListCallsParams {
  limit?: number;
  assistantId?: string;
  createdAtGe?: string;
  createdAtLe?: string;
  [key: string]: unknown;
}
