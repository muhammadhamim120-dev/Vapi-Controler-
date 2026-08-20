import { z } from 'zod';

/**
 * Output schemas for the GoHighLevel tools — the GHL analog of ai/schemas.ts.
 * Same robustness rules: `.catchall(z.unknown())` to tolerate extra fields and
 * `.nullish()` for optional fields (LeadConnector returns null liberally), so
 * the SDK's output validation passes on real payloads. Only ids and values we
 * set ourselves are strict.
 */

function loose(shape: z.ZodRawShape) {
  return z.object(shape).catchall(z.unknown());
}
const nstr = () => z.string().nullish();
const nnum = () => z.number().nullish();
const nbool = () => z.boolean().nullish();

// ---- System ----
export const ghlLocationSchema = loose({
  id: z.string(),
  name: nstr(),
  timezone: nstr(),
  email: nstr(),
  companyId: nstr(),
});

export const ghlConnectionResultSchema = loose({
  reachable: z.boolean(),
  authenticated: z.boolean(),
  baseUrl: z.string(),
  locationId: z.string(),
  locationName: nstr(),
  status: z.number(),
  latencyMs: z.number(),
  error: nstr(),
});

export const ghlUserSchema = loose({
  id: z.string(),
  name: nstr(),
  firstName: nstr(),
  lastName: nstr(),
  email: nstr(),
});
export const ghlUserListSchema = z.array(ghlUserSchema);

// ---- Calendars ----
export const ghlCalendarSchema = loose({
  id: z.string(),
  name: nstr(),
  isActive: nbool(),
  calendarType: nstr(),
});
export const ghlCalendarListSchema = z.array(ghlCalendarSchema);

export const ghlAvailabilitySchema = loose({
  calendarId: z.string(),
  startDate: nstr(),
  endDate: nstr(),
  timezone: nstr(),
  slots: z.array(z.string()),
  slotCount: z.number(),
});

export const ghlAppointmentSchema = loose({
  id: z.string(),
  calendarId: nstr(),
  contactId: nstr(),
  locationId: nstr(),
  startTime: nstr(),
  endTime: nstr(),
  title: nstr(),
  appointmentStatus: nstr(),
});

// ---- Contacts ----
export const ghlContactSchema = loose({
  id: z.string(),
  firstName: nstr(),
  lastName: nstr(),
  name: nstr(),
  email: nstr(),
  phone: nstr(),
  locationId: nstr(),
  tags: z.array(z.string()).nullish(),
});
export const ghlContactListSchema = z.array(ghlContactSchema);

// ---- Conversations ----
export const ghlMessageResultSchema = loose({
  conversationId: nstr(),
  messageId: nstr(),
  messageIds: z.array(z.string()).nullish(),
});
export const ghlConversationSchema = loose({
  id: z.string(),
  contactId: nstr(),
  locationId: nstr(),
  lastMessageBody: nstr(),
});

// ---- Opportunities ----
export const ghlOpportunitySchema = loose({
  id: z.string(),
  name: nstr(),
  pipelineId: nstr(),
  pipelineStageId: nstr(),
  status: nstr(),
  monetaryValue: nnum(),
  contactId: nstr(),
});
export const ghlPipelineStageSchema = loose({ id: z.string(), name: nstr() });
export const ghlPipelineSchema = loose({
  id: z.string(),
  name: nstr(),
  stages: z.array(ghlPipelineStageSchema).nullish(),
});
export const ghlPipelineListSchema = z.array(ghlPipelineSchema);

// ---- Custom fields ----
export const ghlCustomFieldSchema = loose({
  id: z.string(),
  name: nstr(),
  fieldKey: nstr(),
  dataType: nstr(),
});
export const ghlCustomFieldListSchema = z.array(ghlCustomFieldSchema);

// ---- Shared result shapes ----
export const ghlDeleteResultSchema = loose({ id: z.string(), deleted: z.boolean() });

// ---- Booking orchestration result (success OR failure in one envelope) ----
export const ghlBookingSchema = loose({
  success: z.boolean(),
  contactId: nstr(),
  appointmentId: nstr(),
  startTime: nstr(),
  confirmationMessage: nstr(),
  contact: loose({ id: nstr(), name: nstr(), email: nstr(), phone: nstr() }).nullish(),
  calendar: loose({ id: nstr() }).nullish(),
  appointment: ghlAppointmentSchema.nullish(),
  stage: nstr(),
  error: nstr(),
  alternatives: z.array(z.string()).nullish(),
});
