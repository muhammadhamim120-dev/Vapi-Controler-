import { defineTool } from '../../types';
import { ghlSystemService } from '../../../services/ghl/system.service';
import {
  ghlConnectionResultSchema,
  ghlLocationSchema,
  ghlUserListSchema,
} from '../../ghl-schemas';

/**
 * GoHighLevel system / diagnostics tools. Mirror the Vapi system tools:
 * confirm the integration works before running real operations.
 */
export const ghlSystemTools = [
  defineTool({
    name: 'ghl_test_connection',
    description:
      'Test the GoHighLevel (LeadConnector) connection: performs one lightweight ' +
      'authenticated request (fetch the location) and reports reachable / ' +
      'authenticated / status / latency. Use to confirm the GHL API key + location ' +
      'are configured correctly.',
    inputSchema: {},
    outputData: ghlConnectionResultSchema,
    async handler() {
      const data = await ghlSystemService.checkConnection();
      const summary = data.authenticated
        ? `Connected to GoHighLevel (location "${data.locationName ?? data.locationId}", ${data.latencyMs}ms).`
        : data.reachable
          ? `GHL reachable but NOT authenticated (status ${data.status}): ${data.error}`
          : `Cannot use GoHighLevel: ${data.error}`;
      return { summary, data };
    },
  }),

  defineTool({
    name: 'ghl_get_location',
    description:
      'Get the authenticated GoHighLevel location (sub-account) — its name, timezone, ' +
      'and id. The location id comes from GHL_LOCATION_ID in .env.',
    inputSchema: {},
    outputData: ghlLocationSchema,
    async handler() {
      const data = await ghlSystemService.getLocation();
      return { summary: `Location: ${data.name ?? data.id} (${data.id})`, data };
    },
  }),

  defineTool({
    name: 'ghl_get_users',
    description:
      'List the users in the GoHighLevel location (name, email, id). Useful for ' +
      'assigning appointments/opportunities to a specific user.',
    inputSchema: {},
    outputData: ghlUserListSchema,
    async handler() {
      const data = await ghlSystemService.getUsers();
      return { summary: `Found ${data.length} user(s).`, data };
    },
  }),
];
