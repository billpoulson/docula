# Docula

AI-powered documentation health scanner. Detects stale, outdated, and broken documentation using LLM agents.

## Features

- **LLM Analysis** — Uses GPT-4o or Claude to detect outdated patterns, deprecated APIs, old version references, and inaccurate instructions
- **Dead Link Detection** — Verifies all URLs in your markdown files are still reachable
- **Git History Analysis** — Flags documentation that hasn't been updated in a long time relative to the rest of your codebase
- **Code Comparison** — Compares documentation claims against your actual source code to find mismatches
- **Multi-Provider Support** — Works with OpenAI and Anthropic; configure via the UI or environment variables
- **Docker-ready** — Ships as a self-contained image; mount any repo and scan

## Quick Start (Docker)

The fastest way to run Docula is with Docker Compose. Your repository is mounted read-only into the container at `/data`.

```bash
# Point SCAN_DIR at the repo you want to scan
SCAN_DIR=/path/to/your/repo  OPENAI_API_KEY=sk-...  docker compose up --build
```

Then open [http://localhost:3000](http://localhost:3000). The directory field defaults to `/data` — just hit **Scan Documentation**.

### Environment variables

| Variable | Required | Description |
|---|---|---|
| `SCAN_DIR` | No | Host path mounted into the container (defaults to `.`) |
| `OPENAI_API_KEY` | No | Default OpenAI key (can also be entered in the UI) |
| `ANTHROPIC_API_KEY` | No | Default Anthropic key (can also be entered in the UI) |

### Docker commands

```bash
# Build the image
docker build -t docula .

# Run standalone (mount a repo, pass an API key)
docker run --rm -p 3000:3000 \
  -v /path/to/repo:/data:ro \
  -e OPENAI_API_KEY=sk-... \
  docula
```

### Docker Stack / Swarm

```bash
docker stack deploy -c docker-compose.yml docula
```

## Local Development

### Prerequisites

- Node.js 18+
- An API key for OpenAI or Anthropic

### Installation

```bash
npm install
```

### Configuration

Copy `.env.example` to `.env` and add your API keys (optional — you can also enter them in the UI):

```bash
cp .env.example .env
```

### Running

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000), enter the path to a project directory, select your LLM provider, and click **Scan Documentation**.

To use **Cursor agent (CLI)** as the LLM, run the dev server with the startup script so the agent is found (it sets `CURSOR_CLI_PATH` from PATH or common install locations):

- **Windows:** Run `dev.cmd` (or `.\dev.ps1` from PowerShell). Use `dev.cmd 8081` for a different port. If you double-click `dev.ps1`, Windows may ask "open with" — use `dev.cmd` instead.
- **macOS/Linux:** `./dev.sh` or `./dev.sh 8081`

See [Using Agent in CLI](https://cursor.com/docs/cli/using) for Cursor CLI modes, non-interactive (`-p` / `--print`), and ACP.

## Cursor Agent (MCP)

Docula exposes an MCP server so the Cursor agent can scan documentation from chat.

### In the Docula repo

1. Ensure dependencies are installed (`npm install`).
2. Add your API key to `.cursor/mcp.json` (or set `OPENAI_API_KEY` / `ANTHROPIC_API_KEY` in your environment so Cursor picks it up):

```json
{
  "mcpServers": {
    "docula": {
      "command": "npx",
      "args": ["tsx", "src/mcp/server.ts"],
      "env": {
        "OPENAI_API_KEY": "sk-..."
      }
    }
  }
}
```

3. Restart Cursor or reload MCP. The **docula** server will show under Tools & MCP.
4. In chat, ask the agent to scan your docs, e.g. *“Scan the documentation in this project”* or *“Run a doc health check on the `docs` folder.”* The agent will use the `scan_documentation` tool with `directory_path` (e.g. `"."` for the repo root or `"docs"` for a docs folder).

### From another project

To use Docula’s MCP when working in a different repo, point Cursor at the Docula MCP script and pass an API key:

- **Global config** (`~/.cursor/mcp.json`): add a server entry whose `command` runs Docula’s MCP (e.g. `npx tsx /path/to/docula/src/mcp/server.ts`). Set `OPENAI_API_KEY` or `ANTHROPIC_API_KEY` in `env` or in your shell so the process can use it.
- The tool’s `directory_path` is resolved from the **current project’s** working directory (where Cursor opened the folder), so use `"."` to scan the current repo or a path like `"docs"` to scan a subfolder.

### Optional env for MCP

| Variable | Description |
|----------|-------------|
| `OPENAI_API_KEY` | Used when provider is OpenAI (default). |
| `ANTHROPIC_API_KEY` | Used when provider is Anthropic. |
| `DOCULA_PROVIDER` | `openai` or `anthropic` (default: `openai`). |
| `DOCULA_MODEL` | Model ID (default: first in the provider’s list). |

## How It Works

Docula uses an AI agent that autonomously:

1. Discovers all markdown files in the target directory
2. Reads each document and analyzes content for outdated information
3. Extracts and verifies all URLs
4. Checks git history to identify stale files
5. Searches the codebase for referenced functions/classes and compares against documentation
6. Reports issues with severity ratings and suggested fixes

Results stream to the dashboard in real time as the agent works.

## Project Structure

```
src/
  app/
    api/scan/route.ts   — Streaming scan API endpoint
    page.tsx            — Dashboard UI (config, agent log, results)
    layout.tsx          — Root layout
  lib/
    runScan.ts          — Shared scan runner (used by API and MCP server)
    tools.ts            — Agent tool definitions (file scan, git, links, code search)
    provider.ts        — Multi-LLM provider factory
    types.ts            — Shared TypeScript types
  mcp/
    server.ts           — MCP server for Cursor agent (scan_documentation tool)
.cursor/
  mcp.json              — Cursor MCP config (docula server)
Dockerfile              — Multi-stage production build
docker-compose.yml      — One-command deploy with volume + env
```
