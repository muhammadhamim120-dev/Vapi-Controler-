import { logger } from '../../utils/logger';
import { ApiError } from '../../api/errors';
import { ghlContactService } from './contact.service';
import { ghlCalendarService } from './calendar.service';
import { GhlAppointment, GhlContact } from '../../types/ghl';

/**
 * Booking orchestration — the single flow a Vapi assistant triggers to book an
 * appointment in GoHighLevel. It composes the existing GHL services and
 * resolves every required id automatically (calendar, contact) so the caller
 * (a voice agent) never has to supply a Calendar ID or Contact ID.
 *
 * Flow: find/create contact → default calendar → availability → pick slot →
 * book → confirmation. Fully logged; returns a structured success/failure
 * result rather than throwing, so the webhook can always speak something useful.
 */

export interface BookingInput {
  // Caller identity (email or phone strongly recommended so we can dedupe).
  name?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  // Scheduling preference (all optional — the flow auto-selects if omitted).
  startTime?: string; // exact ISO 8601 desired start
  preferredDate?: string; // "YYYY-MM-DD" — first available slot that day
  calendarId?: string; // defaults to the location's primary calendar
  timezone?: string;
  title?: string;
  // How far ahead to look for availability (days).
  searchWindowDays?: number;
}

export type BookingResult =
  | {
      success: true;
      contactId: string;
      appointmentId: string;
      contact: { id: string; name?: string; email?: string; phone?: string };
      calendar: { id: string };
      appointment: GhlAppointment;
      startTime: string;
      confirmationMessage: string;
    }
  | {
      success: false;
      stage: 'contact' | 'calendar' | 'availability' | 'booking';
      error: string;
      alternatives?: string[];
    };

let bookingSeq = 0;

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

/** Format an offset-local ISO slot as a caller-friendly, speakable phrase. */
function speakableTime(iso: string): string {
  const m = iso.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
  if (!m) return iso;
  const [, y, mo, d, h, mi] = m;
  const hour = Number.parseInt(h, 10);
  const ampm = hour >= 12 ? 'PM' : 'AM';
  const h12 = ((hour + 11) % 12) + 1;
  return `${MONTHS[Number.parseInt(mo, 10) - 1]} ${Number.parseInt(d, 10)}, ${y} at ${h12}:${mi} ${ampm}`;
}

function displayName(c: GhlContact, input: BookingInput): string {
  const fromContact = c.name || [c.firstName, c.lastName].filter(Boolean).join(' ');
  const fromInput = input.name || [input.firstName, input.lastName].filter(Boolean).join(' ');
  return fromContact || fromInput || 'there';
}

export const ghlBookingService = {
  async bookAppointment(input: BookingInput): Promise<BookingResult> {
    const id = ++bookingSeq;
    const tag = `[booking #${id}]`;
    logger.info(
      `${tag} start — contact=${input.email ?? input.phone ?? input.name ?? '(unknown)'} ` +
        `startTime=${input.startTime ?? '(auto)'} preferredDate=${input.preferredDate ?? '(auto)'}`,
    );

    // 1) Find or create the contact.
    let contact: GhlContact;
    try {
      const existing = await ghlContactService.findByEmailOrPhone({
        email: input.email,
        phone: input.phone,
      });
      if (existing) {
        contact = existing;
        logger.info(`${tag} matched existing contact ${contact.id}`);
      } else {
        contact = await ghlContactService.create({
          firstName: input.firstName,
          lastName: input.lastName,
          name: input.name,
          email: input.email,
          phone: input.phone,
          source: 'Vapi voice booking',
        });
        logger.info(`${tag} created contact ${contact.id}`);
      }
    } catch (err) {
      return fail('contact', err, tag);
    }

    // 2) Auto-resolve the default calendar.
    let calendarId: string;
    try {
      calendarId = input.calendarId ?? (await ghlCalendarService.resolveDefaultCalendarId());
      logger.info(`${tag} using calendar ${calendarId}`);
    } catch (err) {
      return fail('calendar', err, tag);
    }

    // 3) Check availability across the search window.
    let slots: string[];
    try {
      const days = input.searchWindowDays ?? 21;
      const now = Date.now();
      const availability = await ghlCalendarService.checkAvailability({
        calendarId,
        startDate: now,
        endDate: now + days * 24 * 60 * 60 * 1000,
        timezone: input.timezone,
      });
      slots = availability.slots;
      logger.info(`${tag} ${slots.length} free slot(s) in next ${days} days`);
    } catch (err) {
      return fail('availability', err, tag);
    }

    // 4) Pick a slot: exact requested time, else preferred date, else first free.
    let chosen: string | undefined;
    if (input.startTime) {
      const wanted = Date.parse(input.startTime);
      chosen = slots.find((s) => Date.parse(s) === wanted);
    } else if (input.preferredDate) {
      chosen = slots.find((s) => s.slice(0, 10) === input.preferredDate);
    } else {
      chosen = slots[0];
    }

    if (!chosen) {
      const alternatives = slots.slice(0, 5);
      logger.warn(`${tag} requested time unavailable; offering ${alternatives.length} alternatives`);
      return {
        success: false,
        stage: 'availability',
        error: input.startTime || input.preferredDate
          ? 'The requested time is not available.'
          : 'No availability found in the search window.',
        alternatives,
      };
    }

    // 5) Book the appointment (contact + calendar already resolved).
    let appointment: GhlAppointment;
    try {
      appointment = await ghlCalendarService.createAppointment({
        calendarId,
        contactId: contact.id,
        startTime: chosen,
        title: input.title ?? `Appointment — ${displayName(contact, input)}`,
      });
      logger.info(`${tag} booked appointment ${appointment.id} @ ${chosen}`);
    } catch (err) {
      return fail('booking', err, tag);
    }

    // 6) Build the spoken confirmation for the Vapi assistant.
    const when = speakableTime(appointment.startTime ?? chosen);
    const confirmationMessage =
      `You're all set, ${displayName(contact, input)}. ` +
      `Your appointment is booked for ${when}. ` +
      `You'll receive a confirmation shortly. Is there anything else I can help you with?`;

    logger.info(`${tag} done — appointment=${appointment.id} contact=${contact.id}`);
    return {
      success: true,
      contactId: contact.id,
      appointmentId: appointment.id,
      contact: {
        id: contact.id,
        name: displayName(contact, input),
        email: contact.email ?? input.email,
        phone: contact.phone ?? input.phone,
      },
      calendar: { id: calendarId },
      appointment,
      startTime: appointment.startTime ?? chosen,
      confirmationMessage,
    };
  },
};

/** Build a structured failure result and log the cause. */
function fail(stage: 'contact' | 'calendar' | 'availability' | 'booking', err: unknown, tag: string): BookingResult {
  const message =
    err instanceof ApiError
      ? `${err.provider} API error (${err.status}): ${err.message}`
      : err instanceof Error
        ? err.message
        : String(err);
  logger.error(`${tag} failed at stage "${stage}": ${message}`);
  return { success: false, stage, error: message };
}
