import { z } from 'zod';
import { defineTool } from '../../types';
import { ghlBookingService } from '../../../services/ghl/booking.service';
import { ghlBookingSchema } from '../../ghl-schemas';

/**
 * High-level booking tool — the single action a Vapi assistant (or Claude)
 * triggers to book an appointment end to end. It finds/creates the contact,
 * auto-resolves the default calendar, checks availability, and books — no
 * Calendar ID or Contact ID needs to be supplied.
 */
export const ghlBookingTools = [
  defineTool({
    name: 'ghl_book_appointment',
    description:
      'Book a GoHighLevel appointment in one step from booking details. Finds or ' +
      'creates the contact (by email/phone), auto-selects the default calendar, checks ' +
      'availability, and books. Provide the caller\'s name and email or phone, and ' +
      'optionally a desired time (startTime ISO) or preferredDate (YYYY-MM-DD). If the ' +
      'requested time is unavailable it returns alternative slots instead of booking. ' +
      'This is the tool a Vapi voice assistant should call to book.',
    inputSchema: {
      name: z.string().optional().describe("Caller's full name."),
      firstName: z.string().optional(),
      lastName: z.string().optional(),
      email: z.string().optional().describe('Caller email (used to find/create the contact).'),
      phone: z.string().optional().describe('Caller phone in E.164 (used to find/create the contact).'),
      startTime: z.string().optional().describe('Exact desired start, ISO 8601.'),
      preferredDate: z.string().optional().describe('Preferred day as "YYYY-MM-DD" (first free slot that day).'),
      calendarId: z.string().optional().describe('Calendar id; defaults to the primary calendar.'),
      timezone: z.string().optional().describe('IANA timezone for availability.'),
      title: z.string().optional().describe('Appointment title.'),
    },
    outputData: ghlBookingSchema,
    async handler(input) {
      const data = await ghlBookingService.bookAppointment(input);
      const summary = data.success
        ? data.confirmationMessage
        : `Could not book (${data.stage}): ${data.error}` +
          (data.alternatives?.length ? ` Alternatives: ${data.alternatives.join(', ')}` : '');
      return { summary, data };
    },
  }),
];
