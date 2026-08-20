import { ghlGet, ghlPut } from '../../api/ghl-http';
import { getGhlConfig } from '../../config';
import { logger } from '../../utils/logger';
import { GhlCustomField } from '../../types/ghl';

/**
 * GHL custom-field definitions for the location.
 * List:   GET /locations/:locationId/customFields
 * Update: PUT /locations/:locationId/customFields/:id
 */
export const ghlCustomFieldService = {
  async list(): Promise<GhlCustomField[]> {
    const cfg = getGhlConfig();
    logger.info('GHL: listing custom fields');
    const data = await ghlGet<any>(`/locations/${cfg.locationId}/customFields`);
    return (data.customFields ?? []) as GhlCustomField[];
  },

  async update(fieldId: string, input: Record<string, unknown>): Promise<GhlCustomField> {
    const cfg = getGhlConfig();
    logger.info(`GHL: updating custom field ${fieldId}`);
    const data = await ghlPut<any>(
      `/locations/${cfg.locationId}/customFields/${fieldId}`,
      input,
    );
    return (data.customField ?? data) as GhlCustomField;
  },
};
