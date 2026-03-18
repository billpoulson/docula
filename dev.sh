#!/usr/bin/env bash
# Start Docula dev server with Cursor agent path set so "Cursor agent (CLI)" works.
# Usage: ./dev.sh [port]
# Optional: set CURSOR_CLI_PATH or CURSOR_AGENT_PATH yourself before running to override.

PORT=${1:-3000}
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

find_agent() {
  # 1. Explicit env (user override)
  if [ -n "$CURSOR_CLI_PATH" ] && [ -f "$CURSOR_CLI_PATH" ]; then
    echo "$CURSOR_CLI_PATH"
    return
  fi

  # 2. On PATH
  if command -v agent &>/dev/null; then
    command -v agent
    return
  fi

  # 3. Common install locations (macOS/Linux)
  for candidate in \
    "$HOME/.cursor/bin/agent" \
    "$HOME/.local/bin/agent" \
    "/usr/local/bin/agent"; do
    if [ -f "$candidate" ]; then
      echo "$candidate"
      return
    fi
  done
}

AGENT_PATH=$(find_agent)
if [ -n "$AGENT_PATH" ]; then
  export CURSOR_CLI_PATH="$AGENT_PATH"
  echo "  CURSOR_CLI_PATH = $AGENT_PATH"
else
  echo "  Cursor agent not found on PATH or in common locations."
  echo "  Set CURSOR_CLI_PATH or CURSOR_AGENT_PATH to use Cursor agent (CLI)."
fi

echo ""
echo "  Docula - Dev server"
echo "  UI: http://localhost:$PORT"
echo ""

cd "$SCRIPT_DIR"
export PORT="$PORT"
exec npm run dev
