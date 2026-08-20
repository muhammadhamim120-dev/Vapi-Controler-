import { ghlGet, ghlPost, ghlPut, ghlDelete } from '../../api/ghl-http';
import { getGhlConfig } from '../../config';
import { logger } from '../../utils/logger';
import { GhlContact, GhlContactInput } from '../../types/ghl';

/**
 * GHL Contact service. Contacts endpoints use the default API version
 * (2021-07-28). LeadConnector wraps single resources as { contact: {...} } and
 * lists as { contacts: [...] }; we unwrap defensively so callers get plain
 * objects/arrays.
 */
export const ghlContactService = {
  /** Create a contact. POST /contacts/ (locationId injected from config). */
  async create(input: GhlContactInput): Promise<GhlContact> {
    const cfg = getGhlConfig();
    logger.info('GHL: creating contact');
    const data = await ghlPost<any>('/contacts/', { locationId: cfg.locationId, ...input });
    return (data.contact ?? data) as GhlContact;
  },

  /** Update a contact. PUT /contacts/:id */
  async update(contactId: string, input: GhlContactInput): Promise<GhlContact> {
    logger.info(`GHL: updating contact ${contactId}`);
    const data = await ghlPut<any>(`/contacts/${contactId}`, input);
    return (data.contact ?? data) as GhlContact;
  },

  /** Get a contact by id. GET /contacts/:id */
  async get(contactId: string): Promise<GhlContact> {
    logger.info(`GHL: fetching contact ${contactId}`);
    const data = await ghlGet<any>(`/contacts/${contactId}`);
    return (data.contact ?? data) as GhlContact;
  },

  /** Delete a contact. DELETE /contacts/:id */
  async remove(contactId: string): Promise<{ id: string; deleted: boolean }> {
    logger.info(`GHL: deleting contact ${contactId}`);
    await ghlDelete<unknown>(`/contacts/${contactId}`);
    return { id: contactId, deleted: true };
  },

  /** Free-text search within the location. GET /contacts/?locationId=&query= */
  async search(query: string): Promise<GhlContact[]> {
    const cfg = getGhlConfig();
    logger.info(`GHL: searching contacts "${query}"`);
    const data = await ghlGet<any>('/contacts/', {
      params: { locationId: cfg.locationId, query },
    });
    return (data.contacts ?? []) as GhlContact[];
  },

  /**
   * Look up a single contact by email or phone (used to auto-resolve a
   * contactId when the caller only provides contact details). Uses the
   * duplicate-check endpoint; returns undefined if none found.
   */
  async findByEmailOrPhone(opts: {
    email?: string;
    phone?: string;
  }): Promise<GhlContact | undefined> {
    const cfg = getGhlConfig();
    const params: Record<string, unknown> = { locationId: cfg.locationId };
    if (opts.email) params.email = opts.email;
    else if (opts.phone) params.number = opts.phone;
    else return undefined;
    try {
      const data = await ghlGet<any>('/contacts/search/duplicate', { params });
      return (data.contact ?? undefined) as GhlContact | undefined;
    } catch {
      return undefined; // "not found" should not blow up the caller
    }
  },
};

/**
 * Resolve a concrete contactId from flexible input: an explicit id, or an
 * email/phone to look up. Shared by the calendar, conversation, and
 * opportunity services so contact resolution lives in exactly one place.
 */
export async function resolveContactId(opts: {
  contactId?: string;
  contactEmail?: string;
  contactPhone?: string;
}): Promise<string> {
  if (opts.contactId) return opts.contactId;
  if (opts.contactEmail || opts.contactPhone) {
    const found = await ghlContactService.findByEmailOrPhone({
      email: opts.contactEmail,
      phone: opts.contactPhone,
    });
    if (found?.id) return found.id;
    throw new Error(
      `No contact found for ${opts.contactEmail ?? opts.contactPhone}. Create the contact first.`,
    );
  }
  throw new Error('A contactId (or contactEmail/contactPhone) is required.');
}
