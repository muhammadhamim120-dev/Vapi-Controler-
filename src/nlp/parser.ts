/**
 * Natural-language command parser.
 *
 * This is the "AI assistant" front door: it turns a free-text instruction
 * ("Create a customer support assistant named \"Support Bot\"") into a typed,
 * unambiguous `Command` that the dispatcher can execute.
 *
 * Design choice: a deterministic, rule-based parser rather than an external
 * LLM. Benefits — zero extra API keys/cost, instant, and fully unit-testable
 * offline. The matchers are ordered from most-specific to least-specific so
 * that, e.g., "update the first message" is not swallowed by "update ...".
 *
 * The parser is intentionally isolated from services/HTTP so it can be tested
 * in complete isolation.
 */

export type Command =
  | { type: 'help' }
  | { type: 'assistant.create'; name: string; purpose?: string }
  | { type: 'assistant.list' }
  | { type: 'assistant.get'; ref: string }
  | { type: 'assistant.delete'; ref: string }
  | { type: 'prompt.system'; ref: string; prompt: string }
  | { type: 'prompt.firstMessage'; ref: string; message: string }
  | { type: 'prompt.voice'; ref: string; provider: string; voiceId: string }
  | { type: 'prompt.model'; ref: string; provider: string; model: string }
  | { type: 'call.start'; assistant?: string; toNumber?: string; phoneNumberId?: string }
  | { type: 'call.end'; id: string }
  | { type: 'call.list' }
  | { type: 'call.get'; id: string }
  | { type: 'phone.list' }
  | { type: 'phone.assign'; phoneRef: string; assistantRef: string }
  | { type: 'tool.list' }
  | { type: 'tool.attach'; assistantRef: string; toolId: string }
  | { type: 'tool.remove'; assistantRef: string; toolId: string }
  | { type: 'unknown'; input: string };

/** Pull the first quoted substring ("..", '..', or smart quotes). */
function firstQuoted(text: string): string | undefined {
  const m = text.match(/["'“”‘’]([^"'“”‘’]+)["'“”‘’]/);
  return m ? m[1].trim() : undefined;
}

/**
 * Extract an entity reference that may be quoted or bare.
 * `after` is a keyword like "of" / "for" / "named"; we grab the quoted string
 * if present, otherwise the run of words following the keyword.
 */
function refAfter(text: string, keywords: string[]): string | undefined {
  const quoted = firstQuoted(text);
  if (quoted) return quoted;
  for (const kw of keywords) {
    const re = new RegExp(`\\b${kw}\\s+(.+)$`, 'i');
    const m = text.match(re);
    if (m) return stripTrailingClause(m[1]).trim();
  }
  return undefined;
}

/** Cut a bare reference off before a following clause (to/with/from/...). */
function stripTrailingClause(text: string): string {
  return text.replace(/\s+\b(to|with|from|into|as)\b.*$/i, '').trim();
}

/** Grab a phone number (E.164-ish) if one appears in the text. */
function findPhoneNumber(text: string): string | undefined {
  const m = text.match(/\+?\d[\d\s()\-]{6,}\d/);
  return m ? m[0].replace(/[\s()\-]/g, '') : undefined;
}

/** The main entry point: text → Command. */
export function parseCommand(raw: string): Command {
  const input = raw.trim();
  const text = input.toLowerCase();

  if (!input) return { type: 'unknown', input };
  if (/^(help|\?|commands|usage)$/.test(text)) return { type: 'help' };

  // ---- Tools (check before generic assistant verbs) ----
  if (/\b(list|show|get)\b.*\btools?\b/.test(text) && !/assistant/.test(text)) {
    return { type: 'tool.list' };
  }
  if (/\battach\b.*\btool\b/.test(text)) {
    // Shape: "attach tool <toolId> to <assistant>"
    const m = input.match(/\btool\s+(\S+)\s+\bto\b\s+(.+)$/i);
    const toolId = m ? firstToken(m[1]) : '';
    const assistantRef = m ? unquoteRef(m[2]) : '';
    return { type: 'tool.attach', assistantRef, toolId };
  }
  if (/\b(remove|detach)\b.*\btool\b/.test(text)) {
    // Shape: "remove tool <toolId> from <assistant>"
    const m = input.match(/\btool\s+(\S+)\s+\bfrom\b\s+(.+)$/i);
    const toolId = m ? firstToken(m[1]) : '';
    const assistantRef = m ? unquoteRef(m[2]) : '';
    return { type: 'tool.remove', assistantRef, toolId };
  }

  // ---- Phone numbers ----
  if (/\b(list|show|get)\b.*\bphone numbers?\b/.test(text)) {
    return { type: 'phone.list' };
  }
  if (/\bassign\b.*\b(phone|number)\b/.test(text) || /\bassign\b.*\bto\b/.test(text)) {
    const assistantRef = refAfter(input, ['to']) ?? '';
    const phoneRef = findPhoneNumber(input) ?? matchAfter(input, ['number', 'phone']) ?? '';
    return { type: 'phone.assign', phoneRef: firstToken(phoneRef), assistantRef };
  }

  // ---- Calls ----
  if (/\b(call history|list calls|show calls|get calls)\b/.test(text)) {
    return { type: 'call.list' };
  }
  if (/\bend\b.*\bcall\b/.test(text)) {
    const id = matchAfter(input, ['call']) ?? '';
    return { type: 'call.end', id: firstToken(id) };
  }
  if (/\b(get|show|details of)\b.*\bcall\b/.test(text)) {
    const id = matchAfter(input, ['call']) ?? '';
    return { type: 'call.get', id: firstToken(id) };
  }
  if (/\b(start|make|place|begin)\b.*\bcall\b/.test(text)) {
    const assistant = refAfter(input, ['with', 'using']) ?? undefined;
    const toNumber = findPhoneNumber(input);
    const phoneNumberId = matchAfter(input, ['from']);
    return {
      type: 'call.start',
      assistant: assistant ? stripTrailingClause(assistant) : undefined,
      toNumber,
      phoneNumberId: phoneNumberId ? firstToken(phoneNumberId) : undefined,
    };
  }

  // ---- Prompt management (specific updates before generic) ----
  if (/\bfirst message\b/.test(text) && /\b(update|change|set)\b/.test(text)) {
    const ref = refBeforeTo(input, ['of', 'for']);
    const message = valueAfterTo(input);
    return { type: 'prompt.firstMessage', ref, message };
  }
  if (/\b(voice)\b/.test(text) && /\b(change|update|set)\b/.test(text)) {
    const ref = refBeforeTo(input, ['of', 'for']);
    const { provider, id } = parseProviderPair(valueAfterTo(input));
    return { type: 'prompt.voice', ref, provider, voiceId: id };
  }
  if (/\b(model)\b/.test(text) && /\b(change|update|set|switch)\b/.test(text)) {
    const ref = refBeforeTo(input, ['of', 'for']);
    const { provider, id } = parseProviderPair(valueAfterTo(input));
    return { type: 'prompt.model', ref, provider, model: id };
  }
  if (/\b(prompt|system prompt|instructions?)\b/.test(text) && /\b(update|change|set)\b/.test(text)) {
    const ref = refBeforeTo(input, ['of', 'for']);
    const prompt = valueAfterTo(input);
    return { type: 'prompt.system', ref, prompt };
  }

  // ---- Assistants ----
  if (/\b(create|make|add|new)\b.*\bassistant\b/.test(text)) {
    const name = refAfter(input, ['named', 'called']) ?? firstQuoted(input) ?? '';
    const purpose = extractPurpose(text);
    return { type: 'assistant.create', name: unquoteRef(name), purpose };
  }
  if (/\b(list|show all|get all)\b.*\bassistants\b/.test(text) || /^assistants$/.test(text)) {
    return { type: 'assistant.list' };
  }
  if (/\b(delete|remove|destroy)\b.*\bassistant\b/.test(text)) {
    const ref = refAfter(input, ['assistant', 'named', 'called']) ?? '';
    return { type: 'assistant.delete', ref: unquoteRef(ref) };
  }
  if (/\b(get|show|details of|describe)\b.*\bassistant\b/.test(text)) {
    const ref = refAfter(input, ['assistant', 'named', 'called']) ?? '';
    return { type: 'assistant.get', ref: unquoteRef(ref) };
  }

  return { type: 'unknown', input };
}

// ---- small text helpers ----

/** Text following a keyword, quoted value preferred. */
function matchAfter(text: string, keywords: string[]): string | undefined {
  const quoted = firstQuoted(text);
  for (const kw of keywords) {
    const re = new RegExp(`\\b${kw}\\s+(.+)$`, 'i');
    const m = text.match(re);
    if (m) {
      const rest = m[1].trim();
      // If the remainder starts with a quote, prefer the quoted chunk.
      const q = firstQuoted(rest);
      return q ?? stripTrailingClause(rest);
    }
  }
  return quoted;
}

/** The reference that sits between a keyword ("of"/"for") and "to". */
function refBeforeTo(text: string, keywords: string[]): string {
  const quoted = firstQuoted(text);
  if (quoted) return quoted;
  for (const kw of keywords) {
    const re = new RegExp(`\\b${kw}\\s+(.+?)\\s+\\bto\\b`, 'i');
    const m = text.match(re);
    if (m) return m[1].trim();
  }
  return '';
}

/** Everything after the last " to " — the new value being set. */
function valueAfterTo(text: string): string {
  // Prefer a quoted value if present (lets prompts contain the word "to").
  const quotedAll = text.match(/["'“”‘’]([^"'“”‘’]+)["'“”‘’]\s*$/);
  if (quotedAll) return quotedAll[1].trim();
  const m = text.match(/\bto\b\s+(.+)$/i);
  return m ? m[1].trim().replace(/^["'“”‘’]|["'“”‘’]$/g, '') : '';
}

/** Parse "openai gpt-4o" or "11labs/rachel" into provider + id. */
function parseProviderPair(value: string): { provider: string; id: string } {
  const cleaned = value.trim();
  const parts = cleaned.split(/[\s/]+/).filter(Boolean);
  if (parts.length >= 2) return { provider: parts[0], id: parts.slice(1).join(' ') };
  return { provider: '', id: cleaned };
}

/** Extract an adjective purpose like "customer support" from a create phrase. */
function extractPurpose(text: string): string | undefined {
  const m = text.match(/\b(?:create|make|add|new)\s+(?:a|an)\s+(.+?)\s+assistant\b/i);
  const purpose = m ? m[1].trim() : undefined;
  return purpose && purpose !== '' ? `a ${purpose} assistant` : undefined;
}

/** First whitespace-delimited token (used for ids). */
function firstToken(text: string): string {
  return text.trim().split(/\s+/)[0] ?? '';
}

/** Strip surrounding quotes from a reference. */
function unquoteRef(text: string): string {
  return text.trim().replace(/^["'“”‘’]|["'“”‘’]$/g, '').trim();
}
