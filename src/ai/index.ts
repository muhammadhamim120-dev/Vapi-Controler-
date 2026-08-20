import { ToolRegistry } from './registry';
import { AnyAiTool } from './types';
import { assistantTools } from './tools/assistant.tools';
import { promptTools } from './tools/prompt.tools';
import { callTools } from './tools/call.tools';
import { phoneNumberTools } from './tools/phone-number.tools';
import { vapiToolTools } from './tools/tool.tools';
import { systemTools } from './tools/system.tools';
import { ghlSystemTools } from './tools/ghl/system.tools';
import { ghlContactTools } from './tools/ghl/contact.tools';
import { ghlCalendarTools } from './tools/ghl/calendar.tools';
import { ghlConversationTools } from './tools/ghl/conversation.tools';
import { ghlOpportunityTools } from './tools/ghl/opportunity.tools';
import { ghlCustomFieldTools } from './tools/ghl/custom-field.tools';
import { ghlBookingTools } from './tools/ghl/booking.tools';

/**
 * Public entry point for the AI tool layer.
 *
 * `buildRegistry()` returns a fully-populated ToolRegistry containing every
 * Vapi capability as a tool. Any transport (the MCP server, tests, a future
 * HTTP endpoint) calls this once and then uses the registry — it never needs to
 * know how tools are grouped or defined.
 *
 * To add a new capability, create a tool with defineTool(), add it to one of
 * the groups below (or a new group), and it is automatically available
 * everywhere. Nothing else changes.
 */

/** All tool groups, flattened. Order only affects listing/advertising order. */
export const allTools: AnyAiTool[] = [
  ...assistantTools,
  ...promptTools,
  ...callTools,
  ...phoneNumberTools,
  ...vapiToolTools,
  ...systemTools,
  // --- GoHighLevel (LeadConnector) ---
  ...ghlSystemTools,
  ...ghlContactTools,
  ...ghlCalendarTools,
  ...ghlConversationTools,
  ...ghlOpportunityTools,
  ...ghlCustomFieldTools,
  ...ghlBookingTools,
];

export function buildRegistry(): ToolRegistry {
  return new ToolRegistry().registerAll(allTools);
}

export { ToolRegistry } from './registry';
export * from './types';
