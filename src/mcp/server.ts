import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { getConfig } from '../config';
import { logger } from '../utils/logger';
import { createMcpServer } from './build-server';

/**
 * MCP server entry point — exposes the Vapi tools to Claude Code over stdio.
 *
 * Server construction lives in ./build-server (createMcpServer) so it can be
 * reused/tested with other transports. This file only handles process concerns:
 * config validation, logging destination, and the stdio transport.
 *
 * IMPORTANT: on an MCP stdio server, stdout carries the JSON-RPC protocol, so
 * ALL logging is routed to stderr (logger.setStderr) to avoid corrupting it.
 */
async function main(): Promise<void> {
  logger.setStderr(true);

  // Validate configuration up front so a missing key fails clearly at startup.
  let config;
  try {
    config = getConfig();
  } catch (err) {
    logger.error(`Cannot start MCP server: ${(err as Error).message}`);
    process.exit(1);
  }
  logger.setLevel(config.logLevel);

  const server = createMcpServer();
  logger.info('Vapi MCP server ready (stdio).');

  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  logger.setStderr(true);
  logger.error('Fatal MCP server error', err instanceof Error ? err.message : err);
  process.exit(1);
});
