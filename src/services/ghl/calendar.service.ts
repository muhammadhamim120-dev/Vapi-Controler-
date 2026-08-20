import { ghlGet, ghlPost, ghlPut, ghlDelete } from '../../api/ghl-http';
import { getGhlConfig } from '../../config';
import { logger } from '../../utils/logger';
import { GhlAppointment, GhlCalendar } from '../../types/ghl';
import { resolveContactId } from './contact.service';

// Calendar endpoints require a different API version than the client default.
const CAL = { headers: { Version: '2021-04-15' } };

export interface AvailabilityResult {
  calendarId: string;
  startDate?: string;
  endDate?: string;
  timezone?: string;
  slots: string[];
  slotCount: number;
}

export interface CreateAppointmentInput {
  calendarId?: string; // auto-resolved to the default calendar if omitted
  contactId?: string;
  contactEmail?: string;
  contactPhone?: string;
  startTime: string; // ISO 8601
  endTime?: string;
  title?: string;
  assignedUserId?: string; // auto-resolved to default user if omitted
  appointmentStatus?: string;
}

export const ghlCalendarService = {
  /** List calendars. GET /calendars/?locationId= */
  async listCalendars(): Promise<GhlCalendar[]> {
    const cfg = getGhlConfig();
    logger.info('GHL: listing calendars');
    const data = await ghlGet<any>('/calendars/', {
      params: { locationId: cfg.locationId },
      ...CAL,
    });
    return (data.calendars ?? []) as GhlCalendar[];
  },

  /** Get one calendar. GET /calendars/:id */
  async getCalendar(calendarId: string): Promise<GhlCalendar> {
    logger.info(`GHL: fetching calendar ${calendarId}`);
    const data = await ghlGet<any>(`/calendars/${calendarId}`, CAL);
    return (data.calendar ?? data) as GhlCalendar;
  },

  /** The default calendar id (first active, else first). Auto-ID helper. */
  async resolveDefaultCalendarId(): Promise<string> {
    const calendars = await this.listCalendars();
    const chosen = calendars.find((c) => c.isActive) ?? calendars[0];
    if (!chosen) throw new Error('No calendars found in this location.');
    return chosen.id;
  },

  /**
   * Free slots for a calendar between two epoch-millisecond timestamps.
   * GET /calendars/:id/free-slots. The response is keyed by date; we flatten
   * all `slots` arrays into a single sorted list for convenience.
   */
  async checkAvailability(opts: {
    calendarId?: string;
    startDate: number | string;
    endDate: number | string;
    timezone?: string;
  }): Promise<AvailabilityResult> {
    const calendarId = opts.calendarId ?? (await this.resolveDefaultCalendarId());
    logger.info(`GHL: checking availability for calendar ${calendarId}`);
    const data = await ghlGet<any>(`/calendars/${calendarId}/free-slots`, {
      params: { startDate: opts.startDate, endDate: opts.endDate, timezone: opts.timezone },
      ...CAL,
    });
    const slots: string[] = [];
    for (const value of Object.values(data ?? {})) {
      if (value && typeof value === 'object' && Array.isArray((value as any).slots)) {
        slots.push(...((value as any).slots as string[]));
      }
    }
    slots.sort();
    return {
      calendarId,
      startDate: String(opts.startDate),
      endDate: String(opts.endDate),
      timezone: opts.timezone,
      slots,
      slotCount: slots.length,
    };
  },

  /** Book an appointment. POST /calendars/events/appointments */
  async createAppointment(input: CreateAppointmentInput): Promise<GhlAppointment> {
    const cfg = getGhlConfig();
    const calendarId = input.calendarId ?? (await this.resolveDefaultCalendarId());
    const contactId = await resolveContactId(input);
    logger.info(`GHL: creating appointment on calendar ${calendarId} for contact ${contactId}`);

    const body: Record<string, unknown> = {
      calendarId,
      locationId: cfg.locationId,
      contactId,
      startTime: input.startTime,
    };
    if (input.endTime) body.endTime = input.endTime;
    if (input.title) body.title = input.title;
    if (input.assignedUserId) body.assignedUserId = input.assignedUserId;
    if (input.appointmentStatus) body.appointmentStatus = input.appointmentStatus;

    const data = await ghlPost<any>('/calendars/events/appointments', body, CAL);
    return (data.appointment ?? data) as GhlAppointment;
  },

  /** Read an appointment back. GET /calendars/events/appointments/:id */
  async getAppointment(appointmentId: string): Promise<GhlAppointment> {
    logger.info(`GHL: fetching appointment ${appointmentId}`);
    const data = await ghlGet<any>(
      `/calendars/events/appointments/${appointmentId}`,
      CAL,
    );
    return (data.appointment ?? data.event ?? data) as GhlAppointment;
  },

  /** Update an appointment. PUT /calendars/events/appointments/:id */
  async updateAppointment(
    appointmentId: string,
    input: Record<string, unknown>,
  ): Promise<GhlAppointment> {
    logger.info(`GHL: updating appointment ${appointmentId}`);
    const data = await ghlPut<any>(
      `/calendars/events/appointments/${appointmentId}`,
      input,
      CAL,
    );
    return (data.appointment ?? data) as GhlAppointment;
  },

  /** Delete an appointment/event. DELETE /calendars/events/:id */
  async deleteAppointment(appointmentId: string): Promise<{ id: string; deleted: boolean }> {
    logger.info(`GHL: deleting appointment ${appointmentId}`);
    await ghlDelete<unknown>(`/calendars/events/${appointmentId}`, CAL);
    return { id: appointmentId, deleted: true };
  },
};
