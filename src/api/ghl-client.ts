import axios, {
  AxiosInstance,
  AxiosError,
  AxiosResponse,
  InternalAxiosRequestConfig,
} from 'axios';
import { getGhlConfig } from '../config';
import { logger } from '../utils/logger';
import { ApiErrorShape } from '../types';
import { ApiError } from './errors';
import { normalizeAxiosError } from './http-normalize';

/**
 * GoHighLevel (LeadConnector) HTTP client — a direct parallel to the Vapi
 * client. Same responsibilities, different upstream:
 *  - attach the Bearer token + required `Version` header on every request
 *  - log every request/response through the shared logger (correlated ids)
 *  - normalize failures into a single GhlApiError (extends the shared ApiError,
 *    so the tool registry classifies it as kind:'api' just like Vapi errors)
 */
export class GhlApiError extends ApiError {
  constructor(shape: ApiErrorShape) {
    super(shape, 'GoHighLevel');
    this.name = 'GhlApiError';
  }
}

let requestCounter = 0;

interface RequestWithMeta extends InternalAxiosRequestConfig {
  _meta?: { id: number; startedAt: number };
}

function createGhlClient(): AxiosInstance {
  const cfg = getGhlConfig();

  const instance = axios.create({
    baseURL: cfg.baseUrl,
    timeout: cfg.requestTimeoutMs,
    headers: {
      Authorization: `Bearer ${cfg.apiToken}`,
      Version: cfg.apiVersion,
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
  });

  instance.interceptors.request.use((req: InternalAxiosRequestConfig) => {
    const id = ++requestCounter;
    (req as RequestWithMeta)._meta = { id, startedAt: Date.now() };
    const method = (req.method ?? 'GET').toUpperCase();
    logger.info(`→ [GHL #${id}] ${method} ${req.url}`);
    if (req.params) logger.debug(`  [GHL #${id}] query params`, req.params);
    if (req.data) logger.debug(`  [GHL #${id}] request body`, req.data);
    return req;
  });

  instance.interceptors.response.use(
    (res: AxiosResponse) => {
      const meta = (res.config as RequestWithMeta)._meta;
      const id = meta?.id ?? '?';
      const ms = meta ? Date.now() - meta.startedAt : '?';
      logger.info(`← [GHL #${id}] ${res.status} ${res.statusText} (${ms}ms)`);
      logger.debug(`  [GHL #${id}] response body`, res.data);
      return res;
    },
    (error: AxiosError) => {
      const normalized = normalizeAxiosError(error);
      const meta = (error.config as RequestWithMeta | undefined)?._meta;
      const id = meta?.id ?? '?';
      logger.error(
        `✖ [GHL #${id}] request failed: ${normalized.status} ${normalized.message}`,
        normalized.details,
      );
      return Promise.reject(new GhlApiError(normalized));
    },
  );

  return instance;
}

let ghlClient: AxiosInstance | null = null;

export function getGhlClient(): AxiosInstance {
  if (!ghlClient) {
    ghlClient = createGhlClient();
  }
  return ghlClient;
}
