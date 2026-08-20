import { z } from 'zod';
import { defineTool } from '../../types';
import { ghlCalendarService } from '../../../services/ghl/calendar.service';
import {
  ghlCalendarSchema,
  ghlCalendarListSchema,
  ghlAvailabilitySchema,
  ghlAppointmentSchema,
  ghlDeleteResultSchema,
} from '../../ghl-schemas';

export const ghlCalendarTools = [
  defineTool({
    name: 'ghl_list_calendars',
    description:
      'List all GoHighLevel calendars in the location (name, id, active status). Use ' +
      'to see calendars or to find the default calendar id. (Also serves as "get ' +
      'calendars".)',
    inputSchema: {},
    outputData: ghlCalendarListSchema,
    async handler() {
      const data = await ghlCalendarService.listCalendars();
      return { summary: `Found ${data.length} calendar(s).`, data };
    },
  }),

  defineTool({
    name: 'ghl_get_calendar',
    description: 'Get a single GoHighLevel calendar by id.',
    inputSchema: {
      calendarId: z.string().min(1).describe('The calendar id.'),
    },
    outputData: ghlCalendarSchema,
    async handler(input) {
      const data = await ghlCalendarService.getCalendar(input.calendarId);
      return { summary: `Calendar: ${data.name ?? data.id} (${data.id})`, data };
    },
  }),

  defineTool({
    name: 'ghl_check_availability',
    description:
      'Get free appointment slots for a calendar between two dates. If calendarId is ' +
      'omitted, the default calendar is used automatically. Dates are epoch ' +
      'milliseconds. Returns a flat list of available ISO start times.',
    inputSchema: {
      calendarId: z.string().optional().describe('Calendar id; defaults to the primary calendar.'),
      startDate: z.number().describe('Range start as epoch milliseconds.'),
      endDate: z.number().describe('Range end as epoch milliseconds.'),
      timezone: z.string().optional().describe('IANA timezone, e.g. "America/New_York".'),
    },
    outputData: ghlAvailabilitySchema,
    async handler(input) {
      const data = await ghlCalendarService.checkAvailability(input);
      return { summary: `${data.slotCount} free slot(s) on calendar ${data.calendarId}.`, data };
    },
  }),

  defineTool({
    name: 'ghl_create_appointment',
    description:
      'Book an appointment. calendarId defaults to the primary calendar if omitted. ' +
      'Identify the contact by contactId OR contactEmail/contactPhone (it will be ' +
      'looked up automatically). startTime is ISO 8601.',
    inputSchema: {
      startTime: z.string().min(1).describe('Appointment start, ISO 8601 (e.g. "2026-08-01T15:00:00-04:00").'),
      endTime: z.string().optional().describe('Appointment end, ISO 8601 (optional; calendar duration used otherwise).'),
      calendarId: z.string().optional().describe('Calendar id; defaults to the primary calendar.'),
      contactId: z.string().optional().describe('Contact id (or use contactEmail/contactPhone).'),
      contactEmail: z.string().optional().describe('Contact email to look up the contact.'),
      contactPhone: z.string().optional().describe('Contact phone to look up the contact.'),
      title: z.string().optional().describe('Appointment title.'),
      assignedUserId: z.string().optional().describe('User id to assign; defaults to first user.'),
    },
    outputData: ghlAppointmentSchema,
    async handler(input) {
      const data = await ghlCalendarService.createAppointment(input);
      return { summary: `Booked appointment ${data.id} (${data.startTime ?? input.startTime}).`, data };
    },
  }),

  defineTool({
    name: 'ghl_get_appointment',
    description: 'Read a single appointment back from GoHighLevel by its id.',
    inputSchema: {
      appointmentId: z.string().min(1).describe('The appointment/event id.'),
    },
    outputData: ghlAppointmentSchema,
    async handler(input) {
      const data = await ghlCalendarService.getAppointment(input.appointmentId);
      return { summary: `Appointment ${data.id ?? input.appointmentId} (${data.startTime ?? 'n/a'}).`, data };
    },
  }),

  defineTool({
    name: 'ghl_update_appointment',
    description:
      'Update an appointment by id (e.g. reschedule startTime/endTime, change status).',
    inputSchema: {
      appointmentId: z.string().min(1).describe('The appointment/event id.'),
      startTime: z.string().optional().describe('New start, ISO 8601.'),
      endTime: z.string().optional().describe('New end, ISO 8601.'),
      title: z.string().optional().describe('New title.'),
      appointmentStatus: z.string().optional().describe('e.g. "confirmed", "cancelled".'),
    },
    outputData: ghlAppointmentSchema,
    async handler(input) {
      const { appointmentId, ...changes } = input;
      const data = await ghlCalendarService.updateAppointment(appointmentId, changes);
      return { summary: `Updated appointment ${appointmentId}.`, data };
    },
  }),

  defineTool({
    name: 'ghl_delete_appointment',
    description: 'Delete/cancel an appointment by id.',
    inputSchema: {
      appointmentId: z.string().min(1).describe('The appointment/event id to delete.'),
    },
    outputData: ghlDeleteResultSchema,
    async handler(input) {
      const data = await ghlCalendarService.deleteAppointment(input.appointmentId);
      return { summary: `Deleted appointment ${data.id}.`, data };
    },
  }),
];
