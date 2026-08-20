import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { logger } from '../utils/logger';
import { buildRegistry } from '../ai';
import { outputShapeFor, toCallToolResult } from './adapter';

/**
 * Build a fully-configured MCP server from the tool registry.
 *
 * Extracted from server.ts so it can be constructed in tests (e.g. with an
 * in-memory transport) without touching stdio. The stdio entry point
 * (server.ts) and any test harness share this exact wiring.
 */
export function createMcpServer(): McpServer {
  const registry = buildRegistry();

  const server = new McpServer({
    name: 'vapi-controller',
    version: '1.0.0',
  });

  // Register every tool:
  //  - inputSchema : the tool's Zod raw shape (advertised + validated by the SDK)
  //  - outputSchema: the per-tool response envelope with a TYPED `data`, so the
  //                  SDK advertises and validates the structured result
  //  - handler     : routed through the registry (centralized validation + error
  //                  handling), then translated to MCP by the adapter
  for (const tool of registry.list()) {
    server.registerTool(
      tool.name,
      {
        description: tool.description,
        inputSchema: tool.inputSchema,
        outputSchema: outputShapeFor(tool),
      },
      async (args: Record<string, unknown>) => toCallToolResult(await registry.execute(tool.name, args)),
    );
  }

  logger.info(`Vapi MCP server built with ${registry.size} tools.`);
  return server;
}
