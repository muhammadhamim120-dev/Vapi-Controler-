import { AxiosError } from 'axios';
import { ApiErrorShape } from '../types';

/**
 * Convert any Axios error into our normalized, serializable shape.
 * Shared by every provider's HTTP client (Vapi, GoHighLevel) so error handling
 * is consistent and defined in exactly one place.
 */
export function normalizeAxiosError(error: AxiosError): ApiErrorShape {
  // The server responded with a non-2xx status.
  if (error.response) {
    const body = error.response.data as Record<string, unknown> | undefined;
    const message =
      extractMessage(body) ?? `Request failed with status ${error.response.status}`;
    return { status: error.response.status, message, details: body };
  }

  // The request was made but no response was received (timeout / network).
  if (error.request) {
    const isTimeout = error.code === 'ECONNABORTED';
    return {
      status: 0,
      message: isTimeout
        ? 'Request timed out before the server responded.'
        : 'No response received (network error).',
      details: { code: error.code },
    };
  }

  // Something went wrong building the request.
  return { status: 0, message: error.message || 'Unknown request error.' };
}

/** Pull the most useful human-readable message out of an error body. */
export function extractMessage(body: unknown): string | undefined {
  if (!body || typeof body !== 'object') return undefined;
  const record = body as Record<string, unknown>;

  // Both Vapi and GHL commonly return { message: string | string[] } or
  // { error: string }. GHL sometimes nests under { message, error }.
  if (typeof record.message === 'string') return record.message;
  if (Array.isArray(record.message)) return record.message.join('; ');
  if (typeof record.error === 'string') return record.error;
  return undefined;
}
