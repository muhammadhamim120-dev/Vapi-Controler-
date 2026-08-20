import { ghlGet, ghlPost } from '../../api/ghl-http';
import { logger } from '../../utils/logger';
import { GhlConversation, GhlMessageResult } from '../../types/ghl';
import { resolveContactId } from './contact.service';

// Conversation endpoints use the 2021-04-15 API version.
const CONV = { headers: { Version: '2021-04-15' } };

export interface SendMessageTarget {
  contactId?: string;
  contactEmail?: string;
  contactPhone?: string;
}

export const ghlConversationService = {
  /** Send an SMS to a contact. POST /conversations/messages */
  async sendSms(target: SendMessageTarget, message: string): Promise<GhlMessageResult> {
    const contactId = await resolveContactId(target);
    logger.info(`GHL: sending SMS to contact ${contactId}`);
    const data = await ghlPost<any>(
      '/conversations/messages',
      { type: 'SMS', contactId, message },
      CONV,
    );
    return data as GhlMessageResult;
  },

  /** Send an email to a contact. POST /conversations/messages */
  async sendEmail(
    target: SendMessageTarget,
    opts: { subject: string; html?: string; message?: string },
  ): Promise<GhlMessageResult> {
    const contactId = await resolveContactId(target);
    logger.info(`GHL: sending Email to contact ${contactId}`);
    const body: Record<string, unknown> = {
      type: 'Email',
      contactId,
      subject: opts.subject,
      html: opts.html ?? opts.message,
      message: opts.message ?? opts.html,
    };
    const data = await ghlPost<any>('/conversations/messages', body, CONV);
    return data as GhlMessageResult;
  },

  /** Get a conversation by id. GET /conversations/:id */
  async getConversation(conversationId: string): Promise<GhlConversation> {
    logger.info(`GHL: fetching conversation ${conversationId}`);
    const data = await ghlGet<any>(`/conversations/${conversationId}`, CONV);
    return (data.conversation ?? data) as GhlConversation;
  },
};
