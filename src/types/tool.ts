/**
 * Types describing Vapi Tool resources.
 *
 * A "tool" is a capability (a function call, call transfer, etc.) that an
 * assistant can invoke mid-conversation. Tools are created at the org level
 * and then *attached* to assistants via the assistant's `model.toolIds`.
 */

export type ToolType =
  | 'function'
  | 'transferCall'
  | 'endCall'
  | 'dtmf'
  | (string & {});

/** The function schema of a `function`-type tool. */
export interface ToolFunction {
  name: string;
  description?: string;
  parameters?: Record<string, unknown>;
}

/** A tool resource as returned by the Vapi API. */
export interface Tool {
  id: string;
  type?: ToolType;
  function?: ToolFunction;
  createdAt?: string;
  [key: string]: unknown;
}

export interface ListToolsParams {
  limit?: number;
  [key: string]: unknown;
}
