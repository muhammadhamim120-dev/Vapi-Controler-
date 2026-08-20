# Vapi Controller AI

An AI assistant that controls [Vapi](https://vapi.ai) entirely through the Vapi
REST API. You type natural-language commands; it figures out the intent and
calls the correct endpoints for you.

```
vapi> create a customer support assistant named "Support Bot"
vapi> list assistants
vapi> update the prompt of "Support Bot" to "You are a friendly support agent."
vapi> start a call with "Support Bot" to +15551234567 from <phoneNumberId>
vapi> list calls
```

Built with **Node.js + TypeScript + Axios**, `async/await` throughout, strict
typing, centralized logging of every API request, and clean error handling.

---

## Quick start

```bash
# 1. Install dependencies
npm install

# 2. Configure your key
cp .env.example .env
#   then edit .env and set VAPI_API_KEY to your Vapi PRIVATE key

# 3a. Interactive mode (a REPL)
npm run cli

# 3b. One-shot mode
npm run cli -- "list assistants"
```

> Use your **private** Vapi API key (Dashboard → Account → API Keys). The app
> refuses to start if `VAPI_API_KEY` is missing.

### Scripts

| Script              | What it does                                  |
| ------------------- | --------------------------------------------- |
| `npm run cli`       | Run the CLI via ts-node (interactive or args) |
| `npm run dev`       | Alias for running `src/index.ts`              |
| `npm run build`     | Compile TypeScript to `dist/`                 |
| `npm start`         | Run the compiled app from `dist/`             |
| `npm run typecheck` | Type-check without emitting                   |

---

## Supported commands

Type `help` inside the CLI at any time. Names may be quoted (`"Support Bot"`)
or given as a Vapi id; the app resolves names to ids automatically.

**Assistants**
- `create a customer support assistant named "Support Bot"`
- `list assistants`
- `show assistant "Support Bot"`
- `delete assistant "Support Bot"`

**Prompts / voice / model**
- `update the prompt of "Support Bot" to "You are a friendly support agent."`
- `change the first message of "Support Bot" to "Hi, thanks for calling!"`
- `change voice of "Support Bot" to 11labs rachel`
- `change model of "Support Bot" to openai gpt-4o`

**Calls**
- `start a call with "Support Bot" to +15551234567 from <phoneNumberId>`
- `end call <callId>`
- `list calls`  (a.k.a. `call history`)
- `show call <callId>`

**Phone numbers**
- `list phone numbers`
- `assign +15551234567 to "Support Bot"`

**Tools**
- `list tools`
- `attach tool <toolId> to "Support Bot"`
- `remove tool <toolId> from "Support Bot"`

---

## Project structure

```
src/
├── config/index.ts              Loads & validates env (.env). Fails fast if the
│                                API key is missing. Single source of config.
├── utils/
│   ├── logger.ts                Leveled, colored logger used everywhere.
│   ├── presenter.ts             Formats API data for the terminal.
│   └── assistant-defaults.ts    Builds a complete assistant payload from a
│                                name + purpose (sensible model/voice/prompt).
├── types/
│   ├── common.ts                Shared error/provider types.
│   ├── assistant.ts             Assistant resource + create/update payloads.
│   ├── call.ts                  Call resource + start payload.
│   ├── phone-number.ts          Phone number resource + update payload.
│   ├── tool.ts                  Tool resource.
│   └── index.ts                 Barrel export for all types.
├── api/
│   ├── client.ts                Axios instance: auth header, request/response
│   │                            logging interceptors, error normalization
│   │                            (VapiApiError). Every call flows through here.
│   └── http.ts                  Typed get/post/patch/put/del helpers.
├── services/                    One module per Vapi resource. Pure API logic;
│   ├── assistant.service.ts     no console/CLI concerns.
│   ├── call.service.ts
│   ├── prompt.service.ts        Read-modify-write edits (system prompt, voice,
│   │                            model) since Vapi replaces nested blocks whole.
│   ├── phone-number.service.ts
│   ├── tool.service.ts
│   └── system.service.ts        Diagnostics: connection check + account summary
│                                (reuses the resource services above).
├── commands/                    Orchestration: take parsed args, call services,
│   ├── assistant.commands.ts    return a string to show the user. Resolve
│   ├── call.commands.ts         names → ids here.
│   ├── prompt.commands.ts
│   ├── phone-number.commands.ts
│   └── tool.commands.ts
├── nlp/
│   ├── parser.ts                Natural language → typed Command (rule-based,
│   │                            deterministic, fully unit-testable).
│   └── dispatcher.ts            Command → the right handler, with validation
│                                and the help text.
└── index.ts                     CLI entry point: one-shot + interactive REPL,
                                 centralized error rendering.
```

### Design principles

- **Layered & single-responsibility.** `nlp` understands language, `commands`
  orchestrate, `services` talk to Vapi, `api` handles transport. Each layer only
  knows about the one below it.
- **Every request is logged.** Logging lives in Axios interceptors, so no call
  can bypass it. Each request gets a correlation id and timing.
- **One error type.** All failures become a `VapiApiError` with `status`,
  `message`, and `details`; the CLI renders them uniformly.
- **Fail fast on config.** A missing key stops the app at boot with a clear
  message instead of a confusing 401 later.
- **Names, not ids.** You say "Support Bot"; the app looks up the id.

---

## Notes on specific Vapi behaviors

- **Ending a call** uses the call's live `monitor.controlUrl`
  (`POST { type: "end-call" }`), because Vapi ends active calls via that signed
  control URL rather than a plain REST verb.
- **Prompt / voice / model edits** re-send the full nested `model`/`voice`
  block, because Vapi's `PATCH` replaces nested objects wholesale instead of
  deep-merging.
- **Attaching tools** edits the assistant's `model.toolIds` array.

---

## Using it as an AI assistant (MCP) — Claude Code integration

Beyond the CLI, this project exposes every Vapi function as a **tool** over the
[Model Context Protocol](https://modelcontextprotocol.io), so **Claude Code can
call them directly**. You just talk to Claude:

> **You:** "Create a school receptionist assistant."
> **Claude:** *calls `vapi_create_assistant`* → "Created School Receptionist…"
>
> **You:** "List all assistants."
> **Claude:** *calls `vapi_list_assistants`*
>
> **You:** "Update the prompt of School Receptionist."
> **Claude:** *calls `vapi_update_system_prompt`*

### Install

One command installs deps, creates `.env`, and builds:

```bash
npm run setup
```

Then edit `.env` and set your **private** `VAPI_API_KEY`. (Manual equivalent:
`npm install` → `cp .env.example .env` → edit → `npm run build`.)

Sanity-check the server starts (Ctrl-C to stop):

```bash
npm run start:mcp
```

You should see, on **stderr**: `Vapi MCP server ready (stdio).`

### Register the server with Claude Code

Pick **one**:

**A. Project-scoped (recommended).** This repo ships a `.mcp.json`. Open the
folder in Claude Code — it discovers the server and asks you to approve it:

```jsonc
// .mcp.json
{
  "mcpServers": {
    "vapi-controller": { "command": "node", "args": ["dist/mcp/server.js"], "env": {} }
  }
}
```

**B. Global, via the Claude Code CLI** (available in every project):

```bash
claude mcp add vapi-controller -- node /ABSOLUTE/PATH/TO/dist/mcp/server.js
```

**C. Manual** — add the same `mcpServers` block to your user config. If you
prefer no build step, use the dev command instead:
`"command": "npx", "args": ["ts-node", "src/mcp/server.ts"]`.

After registering, confirm it loaded by asking Claude: *"Run a Vapi health
check."* → it calls `vapi_health_check` and reports the server status + tool
count.

> The MCP server logs to **stderr** (stdout is reserved for the JSON-RPC
> protocol) and validates `VAPI_API_KEY` at startup, so a bad/missing key fails
> fast with a clear message.

### MCP scripts

| Script                | What it does                                    |
| --------------------- | ----------------------------------------------- |
| `npm run setup`       | Install deps, create `.env`, build (dist/)      |
| `npm run start:mcp`   | Start the compiled MCP server (builds if needed)|
| `npm run mcp`         | Start the MCP server via ts-node (dev)          |
| `npm run mcp:start`   | Start the compiled MCP server (`dist/`)         |

### MCP tools (21)

| Category | Tools |
|----------|-------|
| **Assistants** | `vapi_create_assistant` · `vapi_list_assistants` · `vapi_get_assistant` · `vapi_update_assistant` · `vapi_delete_assistant` |
| **Prompt / voice / model** | `vapi_update_system_prompt` · `vapi_update_first_message` · `vapi_change_voice` · `vapi_change_model` |
| **Calls** | `vapi_start_call` · `vapi_end_call` · `vapi_list_calls` · `vapi_get_call` |
| **Phone numbers** | `vapi_list_phone_numbers` · `vapi_assign_phone_number` |
| **Tools** | `vapi_list_tools` · `vapi_attach_tool` · `vapi_remove_tool` |
| **System / diagnostics** | `vapi_health_check` · `vapi_check_connection` · `vapi_account_info` |

Every tool takes validated input (Zod) and returns typed `structuredContent`.

### Example prompts to type in Claude Code

Once registered, just talk to Claude — it picks the right tool and fills the
arguments. Try:

- "Run a Vapi **health check**." → `vapi_health_check`
- "**Check the connection** to Vapi / is my API key valid?" → `vapi_check_connection`
- "Show my Vapi **account info**." → `vapi_account_info`
- "Create a **school receptionist** assistant named Front Desk." → `vapi_create_assistant`
- "**List** all my assistants." → `vapi_list_assistants`
- "Show details for **Front Desk**." → `vapi_get_assistant`
- "Update the **prompt** of Front Desk to be warm and concise." → `vapi_update_system_prompt`
- "Change Front Desk's **first message** to 'Thanks for calling Lincoln High.'" → `vapi_update_first_message`
- "Switch Front Desk's **voice** to 11labs rachel." → `vapi_change_voice`
- "Change Front Desk's **model** to openai gpt-4o." → `vapi_change_model`
- "**List phone numbers**." → `vapi_list_phone_numbers`
- "**Assign** +15551234567 to Front Desk." → `vapi_assign_phone_number`
- "**Start a call** with Front Desk to +15551234567 from &lt;phoneNumberId&gt;." → `vapi_start_call`
- "Show my **call history**." → `vapi_list_calls`
- "**Delete** the assistant Front Desk." → `vapi_delete_assistant`

### Example conversations

**1) First-run sanity check**

> **You:** Is my Vapi setup working?
> **Claude:** *(calls `vapi_check_connection`)* Connected to Vapi at
> `https://api.vapi.ai` (142 ms, status 200). Your API key is valid. *(then
> `vapi_account_info`)* You're authenticated as `sk-1…a9f2` with 3 assistants,
> 1 phone number, and 2 tools.

**2) Create → verify → configure**

> **You:** Create a school receptionist assistant called "Front Desk".
> **Claude:** *(calls `vapi_create_assistant` with `{name:"Front Desk",
> purpose:"a school receptionist"}`)* Created **Front Desk**
> (`id: 8f2a…c1`), model `openai/gpt-4o`, voice `11labs/burt`.
>
> **You:** Make its greeting "Thanks for calling Lincoln High, how can I help?"
> **Claude:** *(calls `vapi_update_first_message`)* Updated first message for
> Front Desk.
>
> **You:** Give it a warmer system prompt.
> **Claude:** *(calls `vapi_update_system_prompt`)* Updated system prompt.

**3) Operate**

> **You:** Assign +1 555 123 4567 to Front Desk, then place a test call to
> +1 555 987 6543.
> **Claude:** *(calls `vapi_assign_phone_number`)* Assigned Front Desk to
> +15551234567. *(then `vapi_start_call`)* Started call `call_7b…`, status
> `queued` → dialing +15559876543.
>
> **You:** How did recent calls go?
> **Claude:** *(calls `vapi_list_calls`)* 4 recent calls: 3 `ended`, 1
> `in-progress`. Most recent: `call_7b…` to +15559876543.

### The AI tool layer

The AI layer sits *on top of* the existing commands/services — nothing in the
service layer changed.

```
Claude Code ──MCP──▶ src/mcp/server.ts ──▶ ToolRegistry ──▶ commands ──▶ services ──▶ Vapi
              (transport)   (adapter)      (validate+route)  (reuse)     (reuse)     (REST)
```

- **`src/ai/types.ts`** — the `AiTool` contract and `defineTool()` helper.
- **`src/ai/registry.ts`** — the `ToolRegistry`: holds every tool and runs
  `execute(name, input)` with centralized Zod validation + error handling,
  returning a normalized outcome (`ok`, or `kind: not_found | validation | api |
  internal`).
- **`src/ai/tools/*.tools.ts`** — one file per domain; each tool is a thin
  adapter that declares a schema/description and delegates to an existing
  command handler.
- **`src/ai/index.ts`** — `buildRegistry()` assembles all tools.
- **`src/ai/schemas.ts`** — Zod schemas describing each tool's structured `data`
  (Assistant, Call, PhoneNumber, Tool, and list/result variants).
- **`src/mcp/adapter.ts`** — builds each tool's `outputSchema` envelope and
  translates a registry outcome → MCP result (unit-testable on its own).
- **`src/mcp/build-server.ts`** — `createMcpServer()`: registers every tool
  (input + output schema) on an `McpServer`. Reusable across transports/tests.
- **`src/mcp/server.ts`** — stdio entry point (config + transport only).

### Structured responses (typed, per MCP SDK best practice)

Every tool declares a **per-tool `outputSchema`** — an envelope wrapping a
**typed `data`** — so Claude and any MCP client know the exact result shape, and
the SDK validates every success against it:

```jsonc
// success  (structuredContent, validated against the tool's outputSchema)
{ "ok": true, "tool": "vapi_get_assistant", "summary": "Assistant: …",
  "data": { "id": "…", "name": "…", "model": { … }, "voice": { … } } }

// failure  (MCP isError result; detail in the text content)
// content: "[api] Vapi API error (401): …"    kind ∈ not_found|validation|api|internal
```

`data` is the real Vapi object/array because tool handlers call the **service
layer** directly (reusing the shared name→id resolvers, defaults builder, and
presenter — no business logic duplicated).

**Enforced contract.** Every tool MUST declare `outputData` (a Zod schema) — it
is a required field on `AiTool`, so a tool cannot be added without a typed
output contract. The MCP SDK actively validates each success result against that
schema: if `structuredContent` does not match, the SDK returns an `isError`
result (`"Output validation error: … at data.<field>"`). Because a schema that
is too strict would turn a *successful* Vapi operation into an error, the data
schemas are intentionally robust: only ids (and fields we set ourselves) are
required; all other fields are `.nullish()` (accept value, `null`, or absent)
and objects use `.catchall(z.unknown())` to tolerate new Vapi fields.

### Adding a new Vapi function (3 steps, nothing else changes)

1. **Service** (if the API call is new): add a method in the relevant
   `src/services/*.service.ts`.
2. **Command** (optional): add a handler in `src/commands/*.commands.ts` that
   resolves names→ids and formats output.
3. **Tool**: add a `defineTool({...})` to the matching `src/ai/tools/*.tools.ts`
   with a clear `name`, `description`, and Zod `inputSchema`, delegating to the
   service/command.

That's it — `buildRegistry()` picks it up, and it's instantly available to the
CLI-adjacent code, the MCP server, and Claude. No transport or wiring changes.

---

## GoHighLevel (LeadConnector) integration

The MCP server controls **both Vapi and GoHighLevel**. The GHL layer mirrors the
Vapi architecture exactly — its own config loader, HTTP client, service layer,
Zod-validated tools, and per-tool `outputSchema` — and plugs into the *same*
registry, adapter, logging, and error handling. No Vapi code was rewritten; the
shared `ApiError` base lets the registry classify Vapi and GHL failures
identically.

### Setup

1. Add credentials to `.env` (read only from there — never hardcoded):
   ```bash
   GHL_API_KEY=<your Private Integration Token>   # or GHL_PRIVATE_INTEGRATION_TOKEN
   GHL_LOCATION_ID=<your LeadConnector location/sub-account id>
   ```
   Create a Private Integration Token in GHL: **Settings → Private Integrations**
   (grant the scopes for contacts, calendars, conversations, opportunities).
2. Verify the live connection (drives the real MCP tools; masks the token):
   ```bash
   npm run verify:ghl
   ```

### GHL tools (23)

| Category | Tools |
|----------|-------|
| **System** | `ghl_test_connection` · `ghl_get_location` · `ghl_get_users` |
| **Contacts** | `ghl_create_contact` · `ghl_update_contact` · `ghl_search_contacts` · `ghl_get_contact` · `ghl_delete_contact` |
| **Calendar** | `ghl_list_calendars` · `ghl_get_calendar` · `ghl_check_availability` · `ghl_create_appointment` · `ghl_update_appointment` · `ghl_delete_appointment` |
| **Conversations** | `ghl_send_sms` · `ghl_send_email` · `ghl_get_conversation` |
| **Opportunities** | `ghl_list_pipelines` · `ghl_create_opportunity` · `ghl_update_opportunity` · `ghl_move_opportunity_stage` |
| **Custom fields** | `ghl_list_custom_fields` · `ghl_update_custom_field` |

### IDs are resolved automatically (you rarely supply them)

To keep commands natural, the services fetch required IDs from GHL instead of
asking you:

| ID | How it's obtained automatically |
|----|--------------------------------|
| **Location ID** | From `GHL_LOCATION_ID` in `.env`; injected into every call. |
| **Calendar ID** | `ghl_check_availability` / `ghl_create_appointment` default to the first **active** calendar (`GET /calendars`) when `calendarId` is omitted. |
| **Contact ID** | Appointments, messages, and opportunities accept `contactEmail`/`contactPhone` and look the contact up via the duplicate-search endpoint. |
| **User ID** | Appointment assignment defaults to the first user (`GET /users`). |
| **Pipeline ID + Stage ID** | `ghl_create_opportunity` defaults to the first pipeline and its first stage (`GET /opportunities/pipelines`). |

You can always pass an explicit id to override any default.

### Example commands (spoken to Claude Code)

- "Test my GoHighLevel connection." → `ghl_test_connection`
- "Show my calendars." → `ghl_list_calendars`
- "Find my default calendar ID." → `ghl_list_calendars` (returns the active calendar's id)
- "Create a contact named Jane Doe, jane@x.com." → `ghl_create_contact`
- "Book an appointment for jane@x.com tomorrow at 3pm." → `ghl_check_availability` → `ghl_create_appointment` (calendar/contact auto-resolved)
- "Send an SMS to +15551234567 saying 'You're confirmed'." → `ghl_send_sms`
- "Move opportunity o_123 to the Won stage." → `ghl_list_pipelines` → `ghl_move_opportunity_stage`

---

## Vapi → GoHighLevel booking bridge

When a **Vapi voice assistant** decides to book, it calls a function tool whose
`server.url` points at this project's **webhook**; the webhook runs one GHL
orchestration that resolves everything automatically and returns a spoken
confirmation.

```
Caller → Vapi Voice Agent → (function tool) → Webhook → GoHighLevel → Appointment
                                   ▲                                        │
                                   └──────── spoken confirmation ◀──────────┘
```

- **Orchestration** — `src/services/ghl/booking.service.ts`: find/create contact
  → **auto default calendar** → check availability → pick slot (exact
  `startTime`, else `preferredDate`, else first free) → book → confirmation.
  No Calendar ID or Contact ID is ever requested; both are resolved from GHL.
- **MCP tool** — `ghl_book_appointment`: the same flow as a single tool, so
  Claude Code (or any agent) can book directly.
- **Webhook** — `src/integrations/vapi-webhook.ts`: parses Vapi's tool-call
  message (`toolCalls`/`toolCallList`, args as object or JSON string; caller's
  number used as a fallback contact), runs the booking, and replies with
  `{ results: [{ toolCallId, result }] }` (plus a `bookings` array carrying the
  appointment/contact ids for observability — Vapi ignores unknown fields).

### Run the webhook

```bash
npm run webhook          # ts-node (dev)   — listens on http://localhost:3000
npm run webhook:start    # compiled (dist)
```

It needs only the GHL credentials (it calls GHL, not the Vapi API).

### Wire it to Vapi (production)

1. Expose the webhook publicly (a tunnel like ngrok, or deploy it).
2. On your Vapi assistant, add a **function tool** named `book_appointment` with
   parameters (name, email, phone, preferredDate/startTime) and set its
   **Server URL** to the public webhook URL.
3. In the assistant's system prompt, tell it to call `book_appointment` once it
   has the caller's name + email/phone and a desired time.

That's it — the caller speaks, Vapi calls the tool, the webhook books in GHL, and
the assistant reads back the confirmation.

---

## Security

- `.env` is git-ignored. Never commit your real API key.
- The key is masked in logs (only the first/last 4 characters are shown).
- The MCP server routes logs to stderr so secrets/logs never leak into the
  protocol stream.
```
