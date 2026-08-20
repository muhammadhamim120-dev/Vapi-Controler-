import { z } from 'zod';
import { defineTool } from '../../types';
import { ghlCustomFieldService } from '../../../services/ghl/custom-field.service';
import { ghlCustomFieldSchema, ghlCustomFieldListSchema } from '../../ghl-schemas';

export const ghlCustomFieldTools = [
  defineTool({
    name: 'ghl_list_custom_fields',
    description:
      'List the GoHighLevel custom field definitions for the location (name, key, ' +
      'data type, id).',
    inputSchema: {},
    outputData: ghlCustomFieldListSchema,
    async handler() {
      const data = await ghlCustomFieldService.list();
      return { summary: `Found ${data.length} custom field(s).`, data };
    },
  }),

  defineTool({
    name: 'ghl_update_custom_field',
    description:
      'Update a GoHighLevel custom field definition by id (e.g. rename it or change ' +
      'options).',
    inputSchema: {
      fieldId: z.string().min(1).describe('The custom field id.'),
      name: z.string().optional().describe('New display name.'),
      placeholder: z.string().optional().describe('New placeholder text.'),
    },
    outputData: ghlCustomFieldSchema,
    async handler(input) {
      const { fieldId, ...changes } = input;
      const data = await ghlCustomFieldService.update(fieldId, changes);
      return { summary: `Updated custom field ${fieldId}.`, data };
    },
  }),
];
