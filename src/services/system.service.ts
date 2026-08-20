import { get } from '../api/http';
import { getConfig } from '../config';
import { logger } from '../utils/logger';
import { VapiApiError } from '../api/client';
import { assistantService } from './assistant.service';
import { phoneNumberService } from './phone-number.service';
import { toolService } from './tool.service';

/**
 * SystemService — operational/diagnostic operations that sit alongside the
 * resource services. Used by the health-check, connection-check, and account
 * tools. Reuses the existing resource services (no business logic duplicated).
 *
 * Note: Vapi exposes no dedicated account/org/`/me` endpoint, so account info
 * is composed from authenticated calls (it both proves the key works and
 * summarizes what the account contains).
 */

export interface ConnectionResult {
  /** The server responded at all (any HTTP status) — i.e. network + endpoint OK. */
  reachable: boolean;
  /** The credentials were accepted (a 2xx response). */
  authenticated: boolean;
  baseUrl: string;
  /** HTTP status observed (0 for network/timeout errors). */
  status: number;
  latencyMs: number;
  checkedAt: string;
  /** Present when the check did not fully succeed. */
  error?: string;
}

export interface AccountSummary {
  authenticated: boolean;
  baseUrl: string;
  /** Masked key fingerprint — confirms which key is in use without leaking it. */
  apiKeyFingerprint: string;
  counts: {
    assistants: number;
    phoneNumbers: number;
    tools: number;
  };
  checkedAt: string;
}

export const systemService = {
  /**
   * Verify connectivity + authentication with a single lightweight call.
   * Never throws: it always returns a structured result describing the outcome,
   * so the diagnostic tool can report status cleanly instead of erroring.
   */
  async checkConnection(): Promise<ConnectionResult> {
    const cfg = getConfig();
    const startedAt = Date.now();
    logger.info('Checking Vapi API connection');
    try {
      await get('/assistant', { limit: 1 });
      return {
        reachable: true,
        authenticated: true,
        baseUrl: cfg.vapiBaseUrl,
        status: 200,
        latencyMs: Date.now() - startedAt,
        checkedAt: new Date().toISOString(),
      };
    } catch (err) {
      const status = err instanceof VapiApiError ? err.status : 0;
      return {
        reachable: status > 0, // any HTTP status means the server responded
        authenticated: false,
        baseUrl: cfg.vapiBaseUrl,
        status,
        latencyMs: Date.now() - startedAt,
        checkedAt: new Date().toISOString(),
        error: err instanceof Error ? err.message : String(err),
      };
    }
  },

  /**
   * Summarize the authenticated account by aggregating authenticated calls.
   * Throws (→ surfaced as a tool error) if the key is invalid, since account
   * info cannot be produced without authentication.
   */
  async getAccountInfo(): Promise<AccountSummary> {
    const cfg = getConfig();
    logger.info('Fetching account summary');
    const [assistants, phoneNumbers, tools] = await Promise.all([
      assistantService.list(),
      phoneNumberService.list(),
      toolService.list(),
    ]);
    return {
      authenticated: true,
      baseUrl: cfg.vapiBaseUrl,
      apiKeyFingerprint: maskSecret(cfg.vapiApiKey),
      counts: {
        assistants: assistants.length,
        phoneNumbers: phoneNumbers.length,
        tools: tools.length,
      },
      checkedAt: new Date().toISOString(),
    };
  },
};

/** Mask a secret so it can be shown for confirmation without leaking it. */
export function maskSecret(secret: string): string {
  if (secret.length <= 8) return '****';
  return `${secret.slice(0, 4)}…${secret.slice(-4)}`;
}
