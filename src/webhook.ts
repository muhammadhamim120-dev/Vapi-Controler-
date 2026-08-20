import { logger } from './utils/logger';
import { getGhlConfig } from './config';
import { createWebhookServer } from './integrations/vapi-webhook';

/**
 * Entry point for the Vapi→GoHighLevel booking webhook server.
 *
 * Point a Vapi function tool's `server.url` at this server (via a public URL /
 * tunnel in production). It only needs GoHighLevel credentials — it calls GHL,
 * not the Vapi API — so it fails fast if those are missing.
 */
try {
  getGhlConfig();
} catch (err) {
  logger.error(`Cannot start webhook: ${(err as Error).message}`);
  process.exit(1);
}

createWebhookServer();
