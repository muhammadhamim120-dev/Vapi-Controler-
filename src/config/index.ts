import dotenv from 'dotenv';

// Load variables from `.env` into process.env as early as possible.
dotenv.config();

/**
 * Strongly-typed application configuration.
 *
 * Everything the app needs from the environment is read, validated, and
 * frozen here — so the rest of the codebase never touches `process.env`
 * directly and can rely on values already being present and well-typed.
 */
export interface AppConfig {
  readonly vapiApiKey: string;
  readonly vapiBaseUrl: string;
  readonly requestTimeoutMs: number;
  readonly logLevel: LogLevel;
}

export type LogLevel = 'error' | 'warn' | 'info' | 'debug';

const VALID_LOG_LEVELS: LogLevel[] = ['error', 'warn', 'info', 'debug'];

/**
 * Read a required environment variable or throw a clear, actionable error.
 * Fail-fast is intentional: a missing API key should stop the app at boot,
 * not surface as a confusing 401 deep inside an API call.
 */
function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value || value.trim() === '') {
    throw new Error(
      `Missing required environment variable "${name}". ` +
        `Copy .env.example to .env and fill it in.`,
    );
  }
  return value.trim();
}

/** Read an optional variable, falling back to a default. */
function optionalEnv(name: string, fallback: string): string {
  const value = process.env[name];
  return value && value.trim() !== '' ? value.trim() : fallback;
}

function parseLogLevel(raw: string): LogLevel {
  const normalized = raw.toLowerCase() as LogLevel;
  return VALID_LOG_LEVELS.includes(normalized) ? normalized : 'info';
}

function buildConfig(): AppConfig {
  const timeoutRaw = optionalEnv('VAPI_TIMEOUT_MS', '30000');
  const timeout = Number.parseInt(timeoutRaw, 10);

  return Object.freeze({
    vapiApiKey: requireEnv('VAPI_API_KEY'),
    vapiBaseUrl: optionalEnv('VAPI_BASE_URL', 'https://api.vapi.ai').replace(/\/+$/, ''),
    requestTimeoutMs: Number.isFinite(timeout) && timeout > 0 ? timeout : 30000,
    logLevel: parseLogLevel(optionalEnv('LOG_LEVEL', 'info')),
  });
}

/**
 * Singleton config. Built lazily on first access so that importing a module
 * for its types (e.g. in tests) doesn't force the presence of a real API key.
 */
let cached: AppConfig | null = null;

export function getConfig(): AppConfig {
  if (!cached) {
    cached = buildConfig();
  }
  return cached;
}

// ============================================================
// GoHighLevel (LeadConnector) configuration
// ============================================================

/**
 * GoHighLevel credentials + endpoint settings, read only from `.env`.
 *
 * This is intentionally separate and lazy: the Vapi server boots without GHL
 * credentials, and GHL config is validated only when a GHL tool actually runs
 * (via requireGhlConfig), so adding GHL never affects the Vapi paths.
 */
export interface GhlConfig {
  /** Private Integration Token (PIT) or API key, sent as a Bearer token. */
  readonly apiToken: string;
  /** LeadConnector Location (sub-account) id — required for most endpoints. */
  readonly locationId: string;
  readonly baseUrl: string;
  /** LeadConnector API version date header (e.g. 2021-07-28). */
  readonly apiVersion: string;
  readonly requestTimeoutMs: number;
}

let ghlCached: GhlConfig | null = null;

function buildGhlConfig(): GhlConfig {
  // Accept either GHL_PRIVATE_INTEGRATION_TOKEN or GHL_API_KEY (same Bearer use).
  const token = (
    optionalEnv('GHL_PRIVATE_INTEGRATION_TOKEN', '') || optionalEnv('GHL_API_KEY', '')
  ).trim();
  const locationId = optionalEnv('GHL_LOCATION_ID', '').trim();

  if (!token) {
    throw new Error(
      'Missing GoHighLevel credentials. Set GHL_API_KEY (or ' +
        'GHL_PRIVATE_INTEGRATION_TOKEN) in .env.',
    );
  }
  if (!locationId) {
    throw new Error(
      'Missing GHL_LOCATION_ID. Set your LeadConnector Location (sub-account) ' +
        'id in .env.',
    );
  }

  const timeout = Number.parseInt(optionalEnv('GHL_TIMEOUT_MS', '30000'), 10);
  return Object.freeze({
    apiToken: token,
    locationId,
    baseUrl: optionalEnv('GHL_BASE_URL', 'https://services.leadconnectorhq.com').replace(
      /\/+$/,
      '',
    ),
    apiVersion: optionalEnv('GHL_API_VERSION', '2021-07-28'),
    requestTimeoutMs: Number.isFinite(timeout) && timeout > 0 ? timeout : 30000,
  });
}

/**
 * Return the GHL config, building it on first use. Throws a clear error if
 * credentials are missing — call this from GHL services so the failure is a
 * clean, actionable message rather than a confusing 401.
 */
export function getGhlConfig(): GhlConfig {
  if (!ghlCached) {
    ghlCached = buildGhlConfig();
  }
  return ghlCached;
}
