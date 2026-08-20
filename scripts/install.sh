#!/usr/bin/env bash
#
# One-shot installer for the Vapi Controller AI MCP server.
#   - installs dependencies
#   - creates .env from the template if missing
#   - builds the TypeScript to dist/
#   - prints how to register the server with Claude Code
#
set -euo pipefail

# Always run from the project root (this script lives in scripts/).
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

echo "==> Checking Node.js"
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is required but was not found. Install Node 18+ and re-run." >&2
  exit 1
fi
echo "    node $(node --version)"

echo "==> Installing dependencies"
npm install

if [ ! -f .env ]; then
  echo "==> Creating .env from .env.example"
  cp .env.example .env
  echo "    IMPORTANT: edit .env and set VAPI_API_KEY before starting the server."
else
  echo "==> .env already exists (leaving it untouched)"
fi

echo "==> Building TypeScript (dist/)"
npm run build

cat <<EOF

============================================================
 Install complete.

 1) Set your key:   edit .env  ->  VAPI_API_KEY=sk-...
 2) Sanity check:   npm run mcp:start   (Ctrl-C to stop)
 3) Register with Claude Code (either option):

    A. Project-scoped (recommended): open this folder in Claude
       Code — it auto-discovers ./.mcp.json and prompts to approve.

    B. Global, via the CLI:
       claude mcp add vapi-controller -- node "$ROOT/dist/mcp/server.js"

============================================================
EOF
