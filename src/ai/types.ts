import { z } from 'zod';

/**
 * The AI tool layer.
 *
 * This layer sits ON TOP of the existing command/service layers and is what an
 * AI agent (e.g. Claude via MCP) actually calls. It is deliberately transport-
 * agnostic: it knows nothing about MCP, stdio, or Claude specifically. That
 * keeps the service layer untouched and lets us expose the same tools over any
 * future transport (HTTP, a different agent runtime, tests) without changes.
 *
 * A "tool" = a name + a description (how the model decides to use it) + an
 * input schema (a Zod raw shape, used for both validation and advertising the
 * parameters) + a handler that fulfills the request by delegating to existing
 * commands/services.
 */

/** A Zod "raw shape": a plain object mapping field names to Zod validators. */
export type ToolShape = z.ZodRawShape;

/** What a tool handler returns on success. */
export interface AiToolSuccess {
  /** Human-readable result the agent can relay to the user. */
  summary: string;
  /** Optional structured payload for programmatic use. */
  data?: unknown;
}

/** A single, self-contained tool definition. */
export interface AiTool<Shape extends ToolShape = ToolShape> {
  /** Unique, namespaced tool name, e.g. "vapi_create_assistant". */
  name: string;
  /**
   * Rich description shown to the model. This is the single most important
   * field for tool selection — it must clearly state WHAT the tool does and
   * WHEN to use it, because the model chooses tools primarily from this text.
   */
  description: string;
  /** Parameter schema as a Zod raw shape. */
  inputSchema: Shape;
  /**
   * Schema describing the structured `data` this tool returns on success.
   * REQUIRED: every tool must declare its own output schema — this is what the
   * tool's MCP `outputSchema` is built from (SDK best practice), so results are
   * advertised and validated. Making it required means a tool cannot be added
   * without a typed structured-output contract.
   */
  outputData: z.ZodTypeAny;
  /** Fulfills the request. Receives already-validated, typed input. */
  handler: (input: z.infer<z.ZodObject<Shape>>) => Promise<AiToolSuccess>;
}

/**
 * Shape-erased tool type used for collections and the registry.
 *
 * Individual tools are authored with precise per-field types (via defineTool),
 * but once collected into arrays/maps their differing handler signatures are
 * incompatible under structural typing. `AnyAiTool` is the common storage type;
 * the registry re-establishes safety at runtime by validating input with Zod
 * before invoking a handler.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyAiTool = AiTool<any>;

/**
 * Identity helper that preserves the shape generic so `input` inside `handler`
 * is fully typed from `inputSchema`. Use this to define every tool.
 */
export function defineTool<Shape extends ToolShape>(tool: AiTool<Shape>): AiTool<Shape> {
  return tool;
}

/** Why a tool call failed — lets callers react differently per class. */
export type AiToolErrorKind = 'not_found' | 'validation' | 'api' | 'internal';

/** Normalized outcome of executing a tool through the registry. */
export type AiToolOutcome =
  | { ok: true; tool: string; summary: string; data?: unknown }
  | {
      ok: false;
      tool: string;
      kind: AiToolErrorKind;
      error: string;
      details?: unknown;
    };
