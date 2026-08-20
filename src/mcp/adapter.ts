import { z } from 'zod';
import type { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { AiToolOutcome, AnyAiTool } from '../ai';
import { ToolShape } from '../ai/types';

/**
 * MCP adapter: translate between the transport-agnostic registry outcome and
 * the MCP wire format. Kept in its own module (not server.ts) so it can be
 * unit-tested without spinning up the stdio server.
 *
 * Structured-output contract (MCP SDK best practice): every tool declares a
 * per-tool `outputSchema` (an envelope with a TYPED `data`), and every success
 * result returns matching `structuredContent`:
 *
 *   { ok: true, tool, summary, data: <typed per tool> }
 *
 * Failures are returned as MCP `isError` results with a text explanation
 * (`[kind] message`); the SDK skips output-schema validation for errors.
 */

/**
 * Build the MCP `outputSchema` (a Zod raw shape) for one tool: the shared
 * envelope wrapped around the tool's own `outputData` schema. Falls back to
 * `z.unknown()` for tools that have not declared a data schema.
 */
export function outputShapeFor(tool: AnyAiTool): ToolShape {
  return {
    ok: z.boolean(),
    tool: z.string(),
    summary: z.string(),
    data: tool.outputData,
  };
}

/** Convert a normalized registry outcome into an MCP tool result. */
export function toCallToolResult(outcome: AiToolOutcome): CallToolResult {
  if (outcome.ok) {
    const structuredContent = {
      ok: true as const,
      tool: outcome.tool,
      summary: outcome.summary,
      data: outcome.data ?? null,
    };
    // A text block is always included for clients that only render text; it
    // pairs the human summary with the structured JSON payload.
    const text =
      outcome.data !== undefined
        ? `${outcome.summary}\n\n${JSON.stringify(outcome.data, null, 2)}`
        : outcome.summary;
    return { structuredContent, content: [{ type: 'text', text }] };
  }

  // Errors: return an isError result so the model can correct and retry. Per
  // MCP best practice the failure detail lives in `content`; we do not emit
  // structuredContent that would not match the success outputSchema.
  return {
    isError: true,
    content: [{ type: 'text', text: `[${outcome.kind}] ${outcome.error}` }],
  };
}
