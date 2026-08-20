import { ghlGet } from '../../api/ghl-http';
import { getGhlConfig } from '../../config';
import { logger } from '../../utils/logger';
import { GhlApiError } from '../../api/ghl-client';
import { GhlLocation, GhlUser } from '../../types/ghl';

export interface GhlConnectionResult {
  reachable: boolean;
  authenticated: boolean;
  baseUrl: string;
  locationId: string;
  locationName?: string | null;
  status: number;
  latencyMs: number;
  error?: string;
}

/**
 * GHL system/diagnostics service: location, users, and a connection check.
 * These double as the "auto-ID" sources — the authenticated location comes from
 * config, and getUsers() backs default-user resolution for appointments.
 */
export const ghlSystemService = {
  /** The authenticated location. GET /locations/:id */
  async getLocation(): Promise<GhlLocation> {
    const cfg = getGhlConfig();
    logger.info('GHL: fetching location');
    const data = await ghlGet<any>(`/locations/${cfg.locationId}`);
    return (data.location ?? data) as GhlLocation;
  },

  /** Users in the location. GET /users/?locationId= */
  async getUsers(): Promise<GhlUser[]> {
    const cfg = getGhlConfig();
    logger.info('GHL: fetching users');
    const data = await ghlGet<any>('/users/', { params: { locationId: cfg.locationId } });
    return (data.users ?? data ?? []) as GhlUser[];
  },

  /** Default user id (first user) — used to assign appointments when none given. */
  async resolveDefaultUserId(): Promise<string | undefined> {
    const users = await this.getUsers();
    return users[0]?.id;
  },

  /**
   * Verify connectivity + authentication with one lightweight call (fetch the
   * location). Never throws — always returns a structured result, including the
   * case where GHL credentials are not configured at all.
   */
  async checkConnection(): Promise<GhlConnectionResult> {
    let cfg;
    try {
      cfg = getGhlConfig();
    } catch (err) {
      return {
        reachable: false,
        authenticated: false,
        baseUrl: '(unset)',
        locationId: '(unset)',
        status: 0,
        latencyMs: 0,
        error: err instanceof Error ? err.message : String(err),
      };
    }

    const startedAt = Date.now();
    try {
      const loc = await this.getLocation();
      return {
        reachable: true,
        authenticated: true,
        baseUrl: cfg.baseUrl,
        locationId: cfg.locationId,
        locationName: loc.name ?? null,
        status: 200,
        latencyMs: Date.now() - startedAt,
      };
    } catch (err) {
      const status = err instanceof GhlApiError ? err.status : 0;
      const message = err instanceof Error ? err.message : String(err);

      // A 401 "not authorized for this scope" means the token IS valid and was
      // accepted by GHL — it simply lacks the `locations.readonly` scope. An
      // *invalid* token returns a different 401 (e.g. "Invalid JWT"). So a scope
      // error should be reported as authenticated (token works), just with the
      // location name unavailable — not as an auth failure.
      if (status === 401 && /scope/i.test(message)) {
        return {
          reachable: true,
          authenticated: true,
          baseUrl: cfg.baseUrl,
          locationId: cfg.locationId,
          locationName: null,
          status,
          latencyMs: Date.now() - startedAt,
          error:
            "Token is valid but lacks the 'locations.readonly' scope, so the " +
            'location name could not be read.',
        };
      }

      return {
        reachable: status > 0,
        authenticated: false,
        baseUrl: cfg.baseUrl,
        locationId: cfg.locationId,
        status,
        latencyMs: Date.now() - startedAt,
        error: message,
      };
    }
  },
};
