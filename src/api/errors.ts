import { ApiErrorShape } from '../types';

/**
 * Shared base error for any upstream API (Vapi, GoHighLevel, …).
 *
 * The tool registry catches this single type to classify failures as
 * `kind: 'api'`, so every provider gets consistent, structured error handling
 * without the registry needing to know which provider failed. Each provider's
 * error subclass sets a human-readable `provider` label used in messages.
 */
export class ApiError extends Error implements ApiErrorShape {
  public readonly status: number;
  public readonly details?: unknown;
  public readonly provider: string;

  constructor(shape: ApiErrorShape, provider = 'API') {
    super(shape.message);
    this.name = 'ApiError';
    this.status = shape.status;
    this.details = shape.details;
    this.provider = provider;
  }
}
