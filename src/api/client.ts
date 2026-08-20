import axios, {
  AxiosInstance,
  AxiosError,
  AxiosResponse,
  InternalAxiosRequestConfig,
} from 'axios';
import { getConfig } from '../config';
import { logger } from '../utils/logger';
import { ApiErrorShape } from '../types';
import { ApiError } from './errors';
import { normalizeAxiosError } from './http-normalize';

/**
 * A typed error thrown by the Vapi API client for any failed request.
 * Extends the shared {@link ApiError} base so the registry can classify Vapi
 * and GoHighLevel failures uniformly. Services/handlers can `catch (e)` and
 * rely on this shape instead of digging through raw Axios internals.
 */
export class VapiApiError extends ApiError {
  constructor(shape: ApiErrorShape) {
    super(shape, 'Vapi');
    this.name = 'VapiApiError';
  }
}

// Monotonic counter used to correlate a request log line with its response.
let requestCounter = 0;

/**
 * Build a configured Axios instance pointed at the Vapi REST API.
 *
 * Responsibilities:
 *  - attach the Bearer auth header on every request
 *  - log every outgoing request and its result (the "log every API request"
 *    requirement lives here, in interceptors, so no call can bypass it)
 *  - normalize all failures into a single VapiApiError type
 */
function createHttpClient(): AxiosInstance {
  const config = getConfig();

  const instance = axios.create({
    baseURL: config.vapiBaseUrl,
    timeout: config.requestTimeoutMs,
    headers: {
      Authorization: `Bearer ${config.vapiApiKey}`,
      'Content-Type': 'application/json',
    },
  });

  // ---- Request logging ----
  instance.interceptors.request.use((req: InternalAxiosRequestConfig) => {
    const id = ++requestCounter;
    // Stash the id + start time so the response interceptor can report timing.
    (req as RequestWithMeta)._meta = { id, startedAt: Date.now() };

    const method = (req.method ?? 'GET').toUpperCase();
    logger.info(`→ [#${id}] ${method} ${req.url}`);
    if (req.params) logger.debug(`  [#${id}] query params`, req.params);
    if (req.data) logger.debug(`  [#${id}] request body`, req.data);
    return req;
  });

  // ---- Response + error logging / normalization ----
  instance.interceptors.response.use(
    (res: AxiosResponse) => {
      const meta = (res.config as RequestWithMeta)._meta;
      const id = meta?.id ?? '?';
      const ms = meta ? Date.now() - meta.startedAt : '?';
      logger.info(`← [#${id}] ${res.status} ${res.statusText} (${ms}ms)`);
      logger.debug(`  [#${id}] response body`, res.data);
      return res;
    },
    (error: AxiosError) => {
      const normalized = normalizeAxiosError(error);
      const meta = (error.config as RequestWithMeta | undefined)?._meta;
      const id = meta?.id ?? '?';
      logger.error(
        `✖ [#${id}] request failed: ${normalized.status} ${normalized.message}`,
        normalized.details,
      );
      return Promise.reject(new VapiApiError(normalized));
    },
  );

  return instance;
}

/** Extra metadata we attach to a request config for correlated logging. */
interface RequestWithMeta extends InternalAxiosRequestConfig {
  _meta?: { id: number; startedAt: number };
}

/**
 * Lazily-created singleton HTTP client. Created on first use so that merely
 * importing this module does not require a valid API key (helps testing).
 */
let httpClient: AxiosInstance | null = null;

export function getHttpClient(): AxiosInstance {
  if (!httpClient) {
    httpClient = createHttpClient();
  }
  return httpClient;
}
