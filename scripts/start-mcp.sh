#!/usr/bin/env bash
#
# Start the Vapi Controller AI MCP server (stdio).
# Builds first if dist/ is missing. Fails fast if .env is not configured.
#
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

if [ ! -f .env ]; then
  echo "Missing .env — copy .env.example to .env and set VAPI_API_KEY." >&2
  exit 1
fi

if [ ! -f dist/mcp/server.js ]; then
  echo "dist/ not found — building..." >&2
  npm run build
fi

exec node dist/mcp/server.js
