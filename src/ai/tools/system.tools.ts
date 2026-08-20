import { defineTool } from '../types';
import { getConfig } from '../../config';
import { systemService } from '../../services/system.service';
import { allTools } from '../index';
import { healthCheckSchema, connectionResultSchema, accountInfoSchema } from '../schemas';

const SERVER_NAME = 'vapi-controller';
const SERVER_VERSION = '1.0.0';

/**
 * System / diagnostics tools — the "is everything working?" toolkit:
 *   - vapi_health_check    : server-side liveness (no API call)
 *   - vapi_check_connection: verifies the Vapi API is reachable + the key works
 *   - vapi_account_info    : summarizes the authenticated account
 *
 * These make the server usable in the real world: a user (or Claude) can
 * confirm setup before running real operations.
 */

export const systemTools = [
  defineTool({
    name: 'vapi_health_check',
    description:
      'Health check for the MCP server itself (no Vapi API call). Returns server ' +
      'name/version, number of registered tools, uptime, and whether the API key is ' +
      'configured. Use to confirm the server is running and wired correctly.',
    inputSchema: {},
    outputData: healthCheckSchema,
    async handler() {
      // Robust: never throw. If config is somehow unavailable, report "degraded".
      let config: ReturnType<typeof getConfig> | undefined;
      try {
        config = getConfig();
      } catch {
        config = undefined;
      }
      const data = {
        status: config ? 'ok' : 'degraded',
        server: { name: SERVER_NAME, version: SERVER_VERSION },
        toolCount: allTools.length,
        uptimeSeconds: Math.round(process.uptime()),
        config: {
          baseUrl: config?.vapiBaseUrl ?? 'unknown',
          apiKeyConfigured: Boolean(config?.vapiApiKey),
          timeoutMs: config?.requestTimeoutMs ?? 0,
          logLevel: config?.logLevel ?? 'unknown',
        },
        timestamp: new Date().toISOString(),
      };
      return {
        summary: `Server ${data.status} — ${data.toolCount} tools, uptime ${data.uptimeSeconds}s, API key ${data.config.apiKeyConfigured ? 'configured' : 'MISSING'}.`,
        data,
      };
    },
  }),

  defineTool({
    name: 'vapi_check_connection',
    description:
      'Verify the connection to the Vapi API: performs one lightweight authenticated ' +
      'request and reports whether the API is reachable, whether the API key is valid, ' +
      'the HTTP status, and the round-trip latency. Use to diagnose setup/auth issues.',
    inputSchema: {},
    outputData: connectionResultSchema,
    async handler() {
      const data = await systemService.checkConnection();
      const summary = data.authenticated
        ? `Connected to Vapi at ${data.baseUrl} (${data.latencyMs}ms, status ${data.status}).`
        : data.reachable
          ? `Vapi reachable but NOT authenticated (status ${data.status}): ${data.error}`
          : `Cannot reach Vapi at ${data.baseUrl}: ${data.error}`;
      return { summary, data };
    },
  }),

  defineTool({
    name: 'vapi_account_info',
    description:
      'Return information about the currently authenticated Vapi account: which key is ' +
      'in use (masked), the API base URL, and how many assistants, phone numbers, and ' +
      'tools the account has. (Vapi has no dedicated account endpoint, so this is ' +
      'composed from authenticated calls.)',
    inputSchema: {},
    outputData: accountInfoSchema,
    async handler() {
      const data = await systemService.getAccountInfo();
      return {
        summary:
          `Authenticated as ${data.apiKeyFingerprint} @ ${data.baseUrl} — ` +
          `${data.counts.assistants} assistant(s), ${data.counts.phoneNumbers} phone number(s), ` +
          `${data.counts.tools} tool(s).`,
        data,
      };
    },
  }),
];
