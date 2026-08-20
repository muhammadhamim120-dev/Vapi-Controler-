import { z } from 'zod';
import { ApiError } from '../api/errors';
import { logger } from '../utils/logger';
import { AiTool, AiToolOutcome, AnyAiTool, ToolShape } from './types';

/**
 * ToolRegistry — the central catalog of every callable Vapi function.
 *
 * Responsibilities:
 *  - hold all registered tools (so "every Vapi function is a tool")
 *  - expose metadata for advertising tools to an agent
 *  - execute a tool by name with **centralized validation and error handling**,
 *    so no individual tool or transport has to reimplement either
 *
 * Adding a new capability later means writing one AiTool and registering it —
 * nothing else in the system needs to change.
 */
export class ToolRegistry {
  private readonly tools = new Map<string, AnyAiTool>();

  /** Register a tool. Throws on duplicate names to catch wiring mistakes. */
  register<Shape extends ToolShape>(tool: AiTool<Shape>): this {
    if (this.tools.has(tool.name)) {
      throw new Error(`Duplicate tool registration: "${tool.name}"`);
    }
    this.tools.set(tool.name, tool);
    return this;
  }

  /** Register many tools at once. */
  registerAll(tools: AnyAiTool[]): this {
    for (const tool of tools) this.register(tool);
    return this;
  }

  /** Look up a single tool by name. */
  get(name: string): AnyAiTool | undefined {
    return this.tools.get(name);
  }

  /** All tools, for advertising to an agent/transport. */
  list(): AnyAiTool[] {
    return [...this.tools.values()];
  }

  /** Number of registered tools. */
  get size(): number {
    return this.tools.size;
  }

  /**
   * Execute a tool by name with a raw (untrusted) input object.
   *
   * The flow — and every failure mode — is normalized here:
   *   1. unknown tool           → { ok:false, kind:'not_found' }
   *   2. input fails validation → { ok:false, kind:'validation', details:issues }
   *   3. handler throws VapiApiError → { ok:false, kind:'api' }
   *   4. handler throws anything else → { ok:false, kind:'internal' }
   *   5. success                → { ok:true, summary, data }
   */
  async execute(name: string, rawInput: unknown): Promise<AiToolOutcome> {
    const tool = this.tools.get(name);
    if (!tool) {
      return {
        ok: false,
        tool: name,
        kind: 'not_found',
        error: `Unknown tool "${name}". Known tools: ${this.list().map((t) => t.name).join(', ')}`,
      };
    }

    // Validate input against the tool's schema (built from its raw shape).
    const schema = z.object(tool.inputSchema);
    const parsed = schema.safeParse(rawInput ?? {});
    if (!parsed.success) {
      return {
        ok: false,
        tool: name,
        kind: 'validation',
        error: `Invalid arguments for "${name}": ${formatIssues(parsed.error)}`,
        details: parsed.error.issues,
      };
    }

    logger.info(`AI tool → ${name}`);
    try {
      const result = await tool.handler(parsed.data);
      return { ok: true, tool: name, summary: result.summary, data: result.data };
    } catch (err) {
      if (err instanceof ApiError) {
        return {
          ok: false,
          tool: name,
          kind: 'api',
          error: `${err.provider} API error (${err.status}): ${err.message}`,
          details: err.details,
        };
      }
      return {
        ok: false,
        tool: name,
        kind: 'internal',
        error: err instanceof Error ? err.message : 'Unknown internal error',
      };
    }
  }
}

/** Turn a ZodError into a compact, human-readable string. */
function formatIssues(error: z.ZodError): string {
  return error.issues
    .map((i) => {
      const path = i.path.length ? i.path.join('.') : '(root)';
      return `${path}: ${i.message}`;
    })
    .join('; ');
}
