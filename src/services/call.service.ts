import axios from 'axios';
import { get, post } from '../api/http';
import { getConfig } from '../config';
import { logger } from '../utils/logger';
import { Call, ListCallsParams, StartCallInput } from '../types';

/**
 * CallService — all Vapi "call" REST operations.
 *
 * Note on ending calls: Vapi does not "end" a live call via a normal REST
 * resource verb. Instead each active call exposes a signed `monitor.controlUrl`
 * to which you POST a control message (`{ type: 'end-call' }`). We fetch the
 * call, read that URL, and post to it. This keeps `end()` a first-class,
 * documented operation rather than a leaky abstraction.
 */
export const callService = {
  /** Start (create) a call. POST /call */
  async start(input: StartCallInput): Promise<Call> {
    logger.info('Starting call');
    return post<Call>('/call', input);
  },

  /** List calls. GET /call */
  async list(params?: ListCallsParams): Promise<Call[]> {
    logger.info('Listing calls');
    return get<Call[]>('/call', params);
  },

  /** Fetch a single call by id. GET /call/:id */
  async get(id: string): Promise<Call> {
    logger.info(`Fetching call ${id}`);
    return get<Call>(`/call/${id}`);
  },

  /**
   * End an in-progress call via its live control URL.
   * Throws a clear error if the call has already ended (no control URL).
   */
  async end(id: string): Promise<{ ended: boolean; status?: string }> {
    logger.info(`Ending call ${id}`);
    const call = await this.get(id);

    if (call.status === 'ended') {
      return { ended: false, status: 'ended' };
    }

    const controlUrl = call.monitor?.controlUrl;
    if (!controlUrl) {
      throw new Error(
        `Call ${id} has no control URL available; it may not be active yet ` +
          `or has already ended (status: ${call.status ?? 'unknown'}).`,
      );
    }

    // The controlUrl is a pre-signed URL on Vapi's live-control host — its
    // signature authorizes the request, so it needs NO auth header. We use a
    // bare axios call here (not the authenticated client) so the private API
    // key is never sent to that host. Log manually since we bypass the client
    // interceptors.
    logger.info(`→ POST (control) end-call for ${id}`);
    await axios.post(
      controlUrl,
      { type: 'end-call' },
      { timeout: getConfig().requestTimeoutMs },
    );
    return { ended: true, status: call.status };
  },
};
