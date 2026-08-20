import { z } from 'zod';
import { defineTool } from '../../types';
import { ghlContactService } from '../../../services/ghl/contact.service';
import {
  ghlContactSchema,
  ghlContactListSchema,
  ghlDeleteResultSchema,
} from '../../ghl-schemas';

export const ghlContactTools = [
  defineTool({
    name: 'ghl_create_contact',
    description:
      'Create a GoHighLevel contact. The locationId is added automatically from ' +
      'config — you only provide the person\'s details. Provide at least a name and ' +
      'an email or phone.',
    inputSchema: {
      firstName: z.string().optional().describe('First name.'),
      lastName: z.string().optional().describe('Last name.'),
      name: z.string().optional().describe('Full name (if not giving first/last).'),
      email: z.string().optional().describe('Email address.'),
      phone: z.string().optional().describe('Phone number in E.164, e.g. "+15551234567".'),
      tags: z.array(z.string()).optional().describe('Tags to apply to the contact.'),
      source: z.string().optional().describe('Contact source label.'),
    },
    outputData: ghlContactSchema,
    async handler(input) {
      const data = await ghlContactService.create(input);
      return { summary: `Created contact ${data.name ?? data.email ?? data.id} (${data.id}).`, data };
    },
  }),

  defineTool({
    name: 'ghl_update_contact',
    description: 'Update a GoHighLevel contact by id.',
    inputSchema: {
      contactId: z.string().min(1).describe('The contact id to update.'),
      firstName: z.string().optional(),
      lastName: z.string().optional(),
      name: z.string().optional(),
      email: z.string().optional(),
      phone: z.string().optional(),
      tags: z.array(z.string()).optional(),
    },
    outputData: ghlContactSchema,
    async handler(input) {
      const { contactId, ...changes } = input;
      const data = await ghlContactService.update(contactId, changes);
      return { summary: `Updated contact ${data.id}.`, data };
    },
  }),

  defineTool({
    name: 'ghl_search_contacts',
    description:
      'Search GoHighLevel contacts in the location by a free-text query (name, email, ' +
      'or phone). Use to find a contact and its id.',
    inputSchema: {
      query: z.string().min(1).describe('Search text — a name, email, or phone number.'),
    },
    outputData: ghlContactListSchema,
    async handler(input) {
      const data = await ghlContactService.search(input.query);
      return { summary: `Found ${data.length} contact(s) matching "${input.query}".`, data };
    },
  }),

  defineTool({
    name: 'ghl_get_contact',
    description: 'Get a single GoHighLevel contact by id.',
    inputSchema: {
      contactId: z.string().min(1).describe('The contact id.'),
    },
    outputData: ghlContactSchema,
    async handler(input) {
      const data = await ghlContactService.get(input.contactId);
      return { summary: `Contact: ${data.name ?? data.email ?? data.id} (${data.id})`, data };
    },
  }),

  defineTool({
    name: 'ghl_delete_contact',
    description: 'Delete a GoHighLevel contact by id. Use only when explicitly requested.',
    inputSchema: {
      contactId: z.string().min(1).describe('The contact id to delete.'),
    },
    outputData: ghlDeleteResultSchema,
    async handler(input) {
      const data = await ghlContactService.remove(input.contactId);
      return { summary: `Deleted contact ${data.id}.`, data };
    },
  }),
];
