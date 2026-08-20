import http from 'http';
import { logger } from '../utils/logger';
import { ghlBookingService, BookingInput, BookingResult } from '../services/ghl/booking.service';

/**
 * Vapi → GoHighLevel booking webhook.
 *
 * A Vapi assistant books by calling a custom **function tool** whose
 * `server.url` points here. During a call Vapi POSTs a tool-call message; this
 * server runs the GHL booking orchestration and returns a spoken confirmation
 * in Vapi's expected shape:  { results: [{ toolCallId, result }] }.
 *
 * The `result` string is what the assistant speaks back to the caller. We also
 * include a non-standard `bookings` array (appointment/contact ids + details)
 * for observability — Vapi ignores unknown fields.
 */

export interface VapiToolCall {
  id: string;
  name: string;
  args: Record<string, unknown>;
}

export interface WebhookResponse {
  results: Array<{ toolCallId: string; result: string }>;
  bookings: BookingResult[];
}

/**
 * Extract tool calls from a Vapi server message, tolerating the format
 * variations across Vapi versions (`toolCalls` vs `toolCallList`, and
 * `function.arguments` as an object or a JSON string). The caller's phone
 * number (from the call's customer) is used as a fallback contact identifier.
 */
export function extractToolCalls(body: any): VapiToolCall[] {
  const msg = body?.message ?? body ?? {};
  const list: any[] = msg.toolCalls ?? msg.toolCallList ?? body?.toolCalls ?? [];
  const customerNumber: string | undefined = msg?.customer?.number ?? body?.customer?.number;

  return (Array.isArray(list) ? list : []).map((tc: any) => {
    let args = tc?.function?.arguments ?? tc?.arguments ?? {};
    if (typeof args === 'string') {
      try {
        args = JSON.parse(args);
      } catch {
        args = {};
      }
    }
    if (customerNumber && !args.phone) args.phone = customerNumber;
    return {
      id: tc?.id ?? tc?.toolCallId ?? 'unknown',
      name: tc?.function?.name ?? tc?.name ?? 'unknown',
      args: args ?? {},
    };
  });
}

/** Run every tool call in a Vapi message and build the Vapi-format response. */
export async function handleVapiToolCall(body: any): Promise<WebhookResponse> {
  const calls = extractToolCalls(body);
  logger.info(`[vapi-webhook] received ${calls.length} tool call(s): ${calls.map((c) => c.name).join(', ') || '(none)'}`);

  const results: WebhookResponse['results'] = [];
  const bookings: BookingResult[] = [];

  for (const call of calls) {
    let spoken: string;
    try {
      const outcome = await ghlBookingService.bookAppointment(call.args as BookingInput);
      bookings.push(outcome);
      if (outcome.success) {
        spoken = outcome.confirmationMessage;
      } else if (outcome.alternatives?.length) {
        spoken =
          `I couldn't book that exact time. The nearest available options are ` +
          `${outcome.alternatives.slice(0, 3).join(', ')}. Which one works for you?`;
      } else {
        spoken = `I'm sorry, I wasn't able to complete the booking: ${outcome.error}`;
      }
    } catch (err) {
      logger.error(`[vapi-webhook] tool "${call.name}" threw`, err instanceof Error ? err.message : err);
      spoken =
        'I ran into a problem booking that appointment. Let me take your details and have someone follow up.';
      bookings.push({ success: false, stage: 'booking', error: err instanceof Error ? err.message : String(err) });
    }
    results.push({ toolCallId: call.id, result: spoken });
  }

  return { results, bookings };
}

/** Start the HTTP webhook server. POST any path = tool call; GET /health = ok. */
export function createWebhookServer(
  port = Number(process.env.WEBHOOK_PORT ?? 3000),
): http.Server {
  const server = http.createServer((req, res) => {
    if (req.method === 'GET' && req.url === '/health') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ status: 'ok', service: 'vapi-ghl-booking-webhook' }));
      return;
    }
    if (req.method === 'POST') {
      let raw = '';
      req.on('data', (chunk) => {
        raw += chunk;
        if (raw.length > 1_000_000) req.destroy(); // basic guard against huge bodies
      });
      req.on('end', async () => {
        try {
          const body = raw ? JSON.parse(raw) : {};
          const out = await handleVapiToolCall(body);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(out));
        } catch (err) {
          logger.error('[vapi-webhook] bad request', err instanceof Error ? err.message : err);
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: 'Invalid request body' }));
        }
      });
      return;
    }
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not found' }));
  });

  server.listen(port, () => {
    logger.info(`Vapi→GHL booking webhook listening on http://localhost:${port}  (POST /)`);
  });
  return server;
}
