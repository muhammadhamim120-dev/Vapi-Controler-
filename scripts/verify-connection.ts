/**
 * verify-connection.ts — connect the MCP server to a REAL Vapi account and
 * verify end to end. Safe to run repeatedly (idempotent).
 *
 * It drives the actual MCP server (in-process, over the SDK's InMemory
 * transport) exactly as Claude Code would, so this proves the server itself
 * works against your account — not just the underlying services.
 *
 * Security:
 *  - the API key is read ONLY from .env (via the app config loader)
 *  - the key is never printed; only a masked fingerprint is shown
 *
 * Steps: check connection → list assistants → create "MCP Connection Test"
 * (only if missing) → verify it appears.
 */
import { Client } from '@modelcontextprotocol/sdk/client/index.js';
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js';
import { getConfig } from '../src/config';
import { logger } from '../src/utils/logger';
import { createMcpServer } from '../src/mcp/build-server';
import { maskSecret } from '../src/services/system.service';

const TEST_ASSISTANT_NAME = 'MCP Connection Test';

function line(step: string, msg: string) {
  console.log(`\n[${step}] ${msg}`);
}

async function callData(client: Client, name: string, args: Record<string, unknown> = {}) {
  const res: any = await client.callTool({ name, arguments: args });
  if (res.isError) {
    const text = res.content?.[0]?.text ?? 'unknown error';
    throw new Error(`Tool "${name}" failed: ${text}`);
  }
  return res.structuredContent?.data;
}

async function main() {
  // Keep this script's own logs quiet; we print explicit step output instead.
  logger.setLevel('warn');

  // --- Config (Task 1 & security): key comes only from .env ---
  let config;
  try {
    config = getConfig();
  } catch (err) {
    console.error(`\n✖ ${(err as Error).message}`);
    console.error('  → Edit .env and set VAPI_API_KEY to your Vapi PRIVATE key, then re-run: npm run verify');
    process.exit(1);
  }
  line('setup', `Config loaded from .env`);
  console.log(`        API base : ${config.vapiBaseUrl}`);
  console.log(`        API key  : ${maskSecret(config.vapiApiKey)} (masked — full key never shown)`);

  // Guard against the template placeholder still being in place.
  if (/your_vapi|placeholder|_here$/i.test(config.vapiApiKey)) {
    console.error('\n✖ VAPI_API_KEY is still the placeholder from .env.example.');
    console.error('  → Replace it in .env with your real Vapi private key, then re-run: npm run verify');
    process.exit(1);
  }

  // --- Bring up the real MCP server in-process ---
  const server = createMcpServer();
  const [ctx, stx] = InMemoryTransport.createLinkedPair();
  const client = new Client({ name: 'verify-connection', version: '1.0.0' });
  await Promise.all([server.connect(stx), client.connect(ctx)]);

  // --- Task 3: verify connection via a lightweight endpoint ---
  line('1/4', 'Verifying Vapi API connection (vapi_check_connection)…');
  const conn = await callData(client, 'vapi_check_connection');
  console.log(`        reachable=${conn.reachable}  authenticated=${conn.authenticated}  status=${conn.status}  latency=${conn.latencyMs}ms`);
  if (!conn.authenticated) {
    console.error('\n✖ Authentication failed.');
    if (!conn.reachable) {
      console.error(`  Cause: cannot reach Vapi at ${conn.baseUrl} (network/DNS/proxy). Detail: ${conn.error}`);
    } else if (conn.status === 401 || conn.status === 403) {
      console.error(`  Cause: the API key was rejected (HTTP ${conn.status}). Detail: ${conn.error}`);
      console.error('  Fix: ensure VAPI_API_KEY in .env is your PRIVATE key (Dashboard → Org Settings → API Keys), not the public key.');
    } else {
      console.error(`  Cause: unexpected status ${conn.status}. Detail: ${conn.error}`);
    }
    process.exit(1);
  }
  console.log('        ✓ Connected and authenticated.');

  // --- Task 4: list all existing assistants ---
  line('2/4', 'Listing existing assistants (vapi_list_assistants)…');
  const before: any[] = (await callData(client, 'vapi_list_assistants')) ?? [];
  console.log(`        ${before.length} assistant(s) found:`);
  for (const a of before) console.log(`          • ${a.name ?? '(unnamed)'}  [${a.id}]`);

  // --- Task 5: create the test assistant only if it does not already exist ---
  line('3/4', `Ensuring "${TEST_ASSISTANT_NAME}" exists…`);
  const existing = before.find((a) => (a.name ?? '') === TEST_ASSISTANT_NAME);
  if (existing) {
    console.log(`        ✓ Already exists — id ${existing.id}. Skipping creation (idempotent).`);
  } else {
    console.log('        Not found → creating it (vapi_create_assistant)…');
    const created = await callData(client, 'vapi_create_assistant', {
      name: TEST_ASSISTANT_NAME,
      purpose: 'a test assistant created to verify MCP ↔ Vapi connectivity',
    });
    console.log(`        ✓ Created — id ${created.id}, model ${created.model?.provider}/${created.model?.model}.`);
  }

  // --- Task 6: verify it appears in the account (fresh list from Vapi) ---
  line('4/4', 'Verifying the assistant now appears in your account…');
  const after: any[] = (await callData(client, 'vapi_list_assistants')) ?? [];
  const found = after.find((a) => (a.name ?? '') === TEST_ASSISTANT_NAME);
  if (!found) {
    console.error('\n✖ Verification failed: the assistant was not present in a fresh list.');
    process.exit(1);
  }
  console.log(`        ✓ Confirmed present: "${found.name}" [${found.id}]`);
  console.log(`        Account now has ${after.length} assistant(s).`);

  await client.close();
  console.log('\n============================================================');
  console.log(' ✅ SUCCESS — MCP server is connected to your live Vapi account.');
  console.log('============================================================');
}

main().catch((e) => {
  console.error(`\n✖ Unexpected error: ${String(e?.message ?? e)}`);
  process.exit(1);
});
