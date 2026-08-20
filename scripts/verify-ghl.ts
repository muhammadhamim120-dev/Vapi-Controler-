/**
 * verify-ghl.ts — connect the MCP server to a REAL GoHighLevel account and
 * verify end to end. Drives the actual MCP GHL tools in-process (as Claude Code
 * would). Safe to run repeatedly.
 *
 * Security: GHL credentials are read ONLY from .env; the token is never printed
 * (only a masked fingerprint). This script performs safe reads plus one
 * idempotent contact upsert — it does NOT send SMS/email or book appointments
 * (those have real-world side effects; use the tools directly for those).
 */
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { getGhlConfig } from '../src/config';
import { logger } from '../src/utils/logger';
import { createMcpServer } from '../src/mcp/build-server';
import { maskSecret } from '../src/services/system.service';

const TEST_EMAIL = 'mcp-ghl-test@example.com';

/** Soft call: never throws — returns { ok, data, error } so one failing check
 *  (e.g. a missing token scope) doesn't abort the whole verification run. */
async function tryCall(
  client: Client,
  name: string,
  args: Record<string, unknown> = {},
): Promise<{ ok: boolean; data?: any; error?: string }> {
  try {
    const res: any = await client.callTool({ name, arguments: args });
    if (res.isError) return { ok: false, error: res.content?.[0]?.text ?? 'unknown error' };
    return { ok: true, data: res.structuredContent?.data };
  } catch (e: any) {
    return { ok: false, error: String(e?.message ?? e) };
  }
}

async function main() {
  logger.setLevel('warn');

  let cfg;
  try {
    cfg = getGhlConfig();
  } catch (err) {
    console.error(`\n✖ ${(err as Error).message}`);
    console.error('  → Set GHL_API_KEY and GHL_LOCATION_ID in .env, then re-run: npm run verify:ghl');
    process.exit(1);
  }
  if (/your_ghl|_here$/i.test(cfg.apiToken) || /your_ghl|_here$/i.test(cfg.locationId)) {
    console.error('\n✖ GHL_API_KEY / GHL_LOCATION_ID are still placeholders in .env.');
    console.error('  → Replace them with your real values, then re-run: npm run verify:ghl');
    process.exit(1);
  }

  console.log(`\n[setup] GHL config loaded from .env`);
  console.log(`        base URL   : ${cfg.baseUrl}`);
  console.log(`        location   : ${cfg.locationId}`);
  console.log(`        token      : ${maskSecret(cfg.apiToken)} (masked — full token never shown)`);

  const server = createMcpServer();
  const [ctx, stx] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'verify-ghl', version: '1.0.0' });
  await Promise.all([server.connect(stx), client.connect(ctx)]);

  const report: Array<{ check: string; pass: boolean; detail: string }> = [];
  const mark = (check: string, pass: boolean, detail: string) => {
    report.push({ check, pass, detail });
    console.log(`  ${pass ? '✓ PASS' : '✗ FAIL'}  ${check.padEnd(14)} ${detail}`);
  };

  // 1) connection (the only fatal check — auth must work)
  console.log('\nRunning live checks against your account:\n');
  const conn = await tryCall(client, 'ghl_test_connection');
  if (!conn.ok || !conn.data?.authenticated) {
    console.error(`\n✖ Authentication FAILED: ${conn.error ?? conn.data?.error}`);
    console.error('  Fix: check GHL_API_KEY (a Private Integration Token) and GHL_LOCATION_ID in .env.');
    process.exit(1);
  }
  mark('Authentication', true, `token valid (${conn.data.latencyMs}ms)`);

  // 2) location
  const loc = await tryCall(client, 'ghl_get_location');
  mark('Location', loc.ok, loc.ok ? `"${loc.data.name ?? loc.data.id}"` : scopeHint(loc.error, 'locations.readonly'));

  // 3) calendars + default (auto-ID)
  const cals = await tryCall(client, 'ghl_list_calendars');
  const defaultCal = cals.ok ? (cals.data.find((c: any) => c.isActive) ?? cals.data[0]) : null;
  mark('Calendars', cals.ok, cals.ok ? `${cals.data.length} found; default=${defaultCal?.id}` : scopeHint(cals.error, 'calendars.readonly'));

  // 4) users (auto-ID for assignment)
  const users = await tryCall(client, 'ghl_get_users');
  mark('Users', users.ok, users.ok ? `${users.data.length} found` : scopeHint(users.error, 'users.readonly'));

  // 5) pipelines + stages (auto-ID for opportunities)
  const pipes = await tryCall(client, 'ghl_list_pipelines');
  const p0 = pipes.ok ? pipes.data[0] : null;
  mark('Pipelines', pipes.ok, pipes.ok ? `${pipes.data.length} found; default stage=${p0?.stages?.[0]?.id ?? '(none)'}` : scopeHint(pipes.error, 'opportunities.readonly'));

  // 6) custom fields
  const fields = await tryCall(client, 'ghl_list_custom_fields');
  mark('CustomFields', fields.ok, fields.ok ? `${fields.data.length} found` : scopeHint(fields.error, 'locations/customFields.readonly'));

  // 7) idempotent contact upsert (safe write) — only if contacts are readable
  const existing = await tryCall(client, 'ghl_search_contacts', { query: TEST_EMAIL });
  if (existing.ok) {
    const match = (existing.data as any[]).find((c) => (c.email ?? '').toLowerCase() === TEST_EMAIL);
    if (match) {
      mark('Contact upsert', true, `exists (${match.id})`);
    } else {
      const created = await tryCall(client, 'ghl_create_contact', { firstName: 'MCP', lastName: 'GHL Test', email: TEST_EMAIL });
      mark('Contact upsert', created.ok, created.ok ? `created ${created.data.id}` : (created.error ?? ''));
    }
  } else {
    mark('Contact upsert', false, scopeHint(existing.error, 'contacts.readonly'));
  }

  await client.close();

  const failed = report.filter((r) => !r.pass);
  console.log('\n============================================================');
  if (failed.length === 0) {
    console.log(' ✅ ALL CHECKS PASSED — MCP server is fully connected to GoHighLevel.');
  } else {
    console.log(` ⚠️  ${report.length - failed.length}/${report.length} checks passed. ${failed.length} need attention:`);
    for (const f of failed) console.log(`     • ${f.check}: ${f.detail}`);
    console.log('\n Most failures are missing PIT scopes — add them in GHL:');
    console.log('   Settings → Private Integrations → your token → Scopes, then re-run.');
  }
  console.log('============================================================');
}

/** Turn a raw tool error into a short, actionable hint. */
function scopeHint(error: string | undefined, scope: string): string {
  if (error && /scope/i.test(error)) return `missing PIT scope "${scope}"`;
  return error ?? 'failed';
}

main().catch((e) => {
  console.error(`\n✖ Unexpected error: ${String(e?.message ?? e)}`);
  process.exit(1);
});
