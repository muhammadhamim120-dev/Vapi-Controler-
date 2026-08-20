#!/usr/bin/env node
/**
 * Executable entry point for the Vapi MCP server.
 *
 * This thin wrapper (with a shebang) lets the server be launched as a command
 * — via the package "bin", `npx`, or a Claude Code MCP config — while the real
 * implementation stays in the compiled TypeScript output.
 *
 * Requires a prior build: `npm run build` (produces dist/).
 */
require('../dist/mcp/server.js');
