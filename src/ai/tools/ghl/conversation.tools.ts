import { z } from 'zod';
import { defineTool } from '../../types';
import { ghlConversationService } from '../../../services/ghl/conversation.service';
import { ghlMessageResultSchema, ghlConversationSchema } from '../../ghl-schemas';

export const ghlConversationTools = [
  defineTool({
    name: 'ghl_send_sms',
    description:
      'Send an SMS to a GoHighLevel contact. Identify the contact by contactId OR ' +
      'contactEmail/contactPhone (looked up automatically).',
    inputSchema: {
      message: z.string().min(1).describe('The SMS text to send.'),
      contactId: z.string().optional().describe('Contact id (or use contactEmail/contactPhone).'),
      contactEmail: z.string().optional().describe('Contact email to look up.'),
      contactPhone: z.string().optional().describe('Contact phone to look up.'),
    },
    outputData: ghlMessageResultSchema,
    async handler(input) {
      const { message, ...target } = input;
      const data = await ghlConversationService.sendSms(target, message);
      return { summary: `SMS sent (conversation ${data.conversationId ?? 'n/a'}).`, data };
    },
  }),

  defineTool({
    name: 'ghl_send_email',
    description:
      'Send an email to a GoHighLevel contact. Identify the contact by contactId OR ' +
      'contactEmail/contactPhone. Provide a subject and body (html or plain message).',
    inputSchema: {
      subject: z.string().min(1).describe('Email subject.'),
      message: z.string().optional().describe('Plain-text body (used if html not given).'),
      html: z.string().optional().describe('HTML body.'),
      contactId: z.string().optional().describe('Contact id (or use contactEmail/contactPhone).'),
      contactEmail: z.string().optional().describe('Contact email to look up.'),
      contactPhone: z.string().optional().describe('Contact phone to look up.'),
    },
    outputData: ghlMessageResultSchema,
    async handler(input) {
      const { subject, message, html, ...target } = input;
      const data = await ghlConversationService.sendEmail(target, { subject, message, html });
      return { summary: `Email sent (conversation ${data.conversationId ?? 'n/a'}).`, data };
    },
  }),

  defineTool({
    name: 'ghl_get_conversation',
    description: 'Get a GoHighLevel conversation by its id.',
    inputSchema: {
      conversationId: z.string().min(1).describe('The conversation id.'),
    },
    outputData: ghlConversationSchema,
    async handler(input) {
      const data = await ghlConversationService.getConversation(input.conversationId);
      return { summary: `Conversation ${data.id}.`, data };
    },
  }),
];
