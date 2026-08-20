/**
 * GoHighLevel (LeadConnector) resource types.
 *
 * Like the Vapi types, these are intentionally permissive: known fields are
 * typed, unknown fields are allowed via `[key: string]: unknown`, since the
 * LeadConnector API returns large, evolving payloads.
 */

export interface GhlLocation {
  id: string;
  name?: string;
  timezone?: string;
  [key: string]: unknown;
}

export interface GhlUser {
  id: string;
  name?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  [key: string]: unknown;
}

export interface GhlCalendar {
  id: string;
  name?: string;
  isActive?: boolean;
  calendarType?: string;
  [key: string]: unknown;
}

export interface GhlContact {
  id: string;
  firstName?: string;
  lastName?: string;
  name?: string;
  email?: string;
  phone?: string;
  locationId?: string;
  tags?: string[];
  [key: string]: unknown;
}

/** Input for creating/updating a contact. */
export interface GhlContactInput {
  firstName?: string;
  lastName?: string;
  name?: string;
  email?: string;
  phone?: string;
  tags?: string[];
  source?: string;
  [key: string]: unknown;
}

export interface GhlAppointment {
  id: string;
  calendarId?: string;
  contactId?: string;
  locationId?: string;
  startTime?: string;
  endTime?: string;
  title?: string;
  appointmentStatus?: string;
  [key: string]: unknown;
}

export interface GhlFreeSlots {
  /** LeadConnector returns slots keyed by date, plus a traceId etc. */
  [key: string]: unknown;
}

export interface GhlOpportunity {
  id: string;
  name?: string;
  pipelineId?: string;
  pipelineStageId?: string;
  status?: string;
  monetaryValue?: number;
  contactId?: string;
  [key: string]: unknown;
}

export interface GhlPipeline {
  id: string;
  name?: string;
  stages?: Array<{ id: string; name?: string; [key: string]: unknown }>;
  [key: string]: unknown;
}

export interface GhlCustomField {
  id: string;
  name?: string;
  fieldKey?: string;
  dataType?: string;
  [key: string]: unknown;
}

export interface GhlMessageResult {
  conversationId?: string;
  messageId?: string;
  [key: string]: unknown;
}

export interface GhlConversation {
  id: string;
  contactId?: string;
  locationId?: string;
  lastMessageBody?: string;
  [key: string]: unknown;
}
