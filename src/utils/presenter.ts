import { Assistant, Call, PhoneNumber, Tool } from '../types';

/**
 * Presentation helpers.
 *
 * Services return raw data; command handlers use these to render that data
 * for a human in the terminal. Keeping formatting here (not in services)
 * preserves the separation between "talk to the API" and "show the user".
 */

/** Render a compact one-line summary of an assistant. */
export function formatAssistantLine(a: Assistant): string {
  const model = a.model ? `${a.model.provider}/${a.model.model}` : 'no-model';
  const voice = a.voice ? `${a.voice.provider}/${a.voice.voiceId}` : 'no-voice';
  return `• ${a.name ?? '(unnamed)'}  [${a.id}]  ${model}  ${voice}`;
}

/** Render a full, multi-line detail view of an assistant. */
export function formatAssistantDetail(a: Assistant): string {
  const systemPrompt =
    a.model?.messages?.find((m) => m.role === 'system')?.content ?? '(none)';
  const lines = [
    `Assistant: ${a.name ?? '(unnamed)'}`,
    `  id:            ${a.id}`,
    `  model:         ${a.model ? `${a.model.provider} / ${a.model.model}` : '(none)'}`,
    `  voice:         ${a.voice ? `${a.voice.provider} / ${a.voice.voiceId}` : '(none)'}`,
    `  firstMessage:  ${a.firstMessage ?? '(none)'}`,
    `  systemPrompt:  ${truncate(systemPrompt, 200)}`,
    `  createdAt:     ${a.createdAt ?? '(unknown)'}`,
  ];
  return lines.join('\n');
}

/** Render a list of assistants, or a friendly empty-state message. */
export function formatAssistantList(items: Assistant[]): string {
  if (items.length === 0) return 'No assistants found.';
  const header = `Found ${items.length} assistant(s):`;
  return [header, ...items.map(formatAssistantLine)].join('\n');
}

/** Render a compact one-line summary of a call. */
export function formatCallLine(c: Call): string {
  const to = c.customer?.number ?? '(no number)';
  const status = c.status ?? 'unknown';
  const type = c.type ?? 'unknown';
  return `• ${c.id}  ${status}  ${type}  →${to}`;
}

/** Render a full, multi-line detail view of a call. */
export function formatCallDetail(c: Call): string {
  const lines = [
    `Call: ${c.id}`,
    `  status:       ${c.status ?? '(unknown)'}`,
    `  type:         ${c.type ?? '(unknown)'}`,
    `  assistantId:  ${c.assistantId ?? '(none)'}`,
    `  phoneNumber:  ${c.phoneNumberId ?? '(none)'}`,
    `  customer:     ${c.customer?.number ?? '(none)'}`,
    `  startedAt:    ${c.startedAt ?? '(n/a)'}`,
    `  endedAt:      ${c.endedAt ?? '(n/a)'}`,
    `  endedReason:  ${c.endedReason ?? '(n/a)'}`,
    `  cost:         ${c.cost != null ? `$${c.cost}` : '(n/a)'}`,
  ];
  return lines.join('\n');
}

/** Render a list of calls, or a friendly empty-state message. */
export function formatCallList(items: Call[]): string {
  if (items.length === 0) return 'No calls found.';
  const header = `Found ${items.length} call(s):`;
  return [header, ...items.map(formatCallLine)].join('\n');
}

/** Render a compact one-line summary of a phone number. */
export function formatPhoneNumberLine(p: PhoneNumber): string {
  const assigned = p.assistantId ? `assistant=${p.assistantId}` : 'unassigned';
  return `• ${p.number ?? '(no number)'}  [${p.id}]  ${assigned}`;
}

/** Render a list of phone numbers, or a friendly empty-state message. */
export function formatPhoneNumberList(items: PhoneNumber[]): string {
  if (items.length === 0) return 'No phone numbers found.';
  const header = `Found ${items.length} phone number(s):`;
  return [header, ...items.map(formatPhoneNumberLine)].join('\n');
}

/** Render a compact one-line summary of a tool. */
export function formatToolLine(t: Tool): string {
  const name = t.function?.name ?? '(no name)';
  return `• ${name}  [${t.id}]  type=${t.type ?? 'unknown'}`;
}

/** Render a list of tools, or a friendly empty-state message. */
export function formatToolList(items: Tool[]): string {
  if (items.length === 0) return 'No tools found.';
  const header = `Found ${items.length} tool(s):`;
  return [header, ...items.map(formatToolLine)].join('\n');
}

/** Truncate long strings for compact display. */
export function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1)}…`;
}
