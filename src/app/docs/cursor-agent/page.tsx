"use client";

import { useState } from "react";
import Link from "next/link";

const MCP_CONFIG_SNIPPET = `{
  "mcpServers": {
    "docula": {
      "command": "npx",
      "args": ["tsx", "src/mcp/server.ts"],
      "env": {}
    }
  }
}`;

function IconCopy({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
      <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
    </svg>
  );
}

export default function CursorAgentDocsPage() {
  const [copied, setCopied] = useState(false);

  async function copyConfig() {
    try {
      await navigator.clipboard.writeText(MCP_CONFIG_SNIPPET);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* ignore */
    }
  }

  return (
    <div className="min-h-screen px-4 py-8 sm:px-6 lg:px-8 max-w-3xl mx-auto">
      <div className="mb-8 flex gap-4">
        <Link
          href="/docs"
          className="text-zinc-400 hover:text-zinc-200 text-sm transition-colors"
        >
          ← Docs
        </Link>
        <Link
          href="/"
          className="text-zinc-400 hover:text-zinc-200 text-sm transition-colors"
        >
          Scanner
        </Link>
      </div>

      <header className="mb-10">
        <h1 className="text-3xl font-bold tracking-tight">Cursor Agent setup</h1>
        <p className="text-zinc-400 text-lg mt-1">
          Use Docula from Cursor chat via the MCP server.
        </p>
      </header>

      <section className="bg-zinc-900 rounded-2xl border border-zinc-800 p-6 mb-8">
        <h2 className="text-lg font-semibold mb-3">MCP server configuration</h2>
        <p className="text-zinc-400 text-sm mb-4">
          Add the MCP server below so the Cursor agent can run{" "}
          <code className="bg-zinc-800 px-1.5 py-0.5 rounded text-indigo-300">
            scan_documentation
          </code>{" "}
          and report issues. Put this in{" "}
          <code className="bg-zinc-800 px-1.5 py-0.5 rounded text-indigo-300">
            .cursor/mcp.json
          </code>{" "}
          (project) or{" "}
          <code className="bg-zinc-800 px-1.5 py-0.5 rounded text-indigo-300">
            ~/.cursor/mcp.json
          </code>{" "}
          (global). Set{" "}
          <code className="bg-zinc-800 px-1.5 py-0.5 rounded text-indigo-300">
            env.OPENAI_API_KEY
          </code>{" "}
          or{" "}
          <code className="bg-zinc-800 px-1.5 py-0.5 rounded text-indigo-300">
            env.ANTHROPIC_API_KEY
          </code>{" "}
          in the server config if needed.
        </p>
        <div className="relative">
          <pre className="bg-zinc-950 rounded-lg p-4 text-sm text-zinc-300 overflow-x-auto pr-24">
            <code>{MCP_CONFIG_SNIPPET}</code>
          </pre>
          <button
            type="button"
            onClick={copyConfig}
            className="absolute top-3 right-3 px-3 py-1.5 bg-zinc-700 hover:bg-zinc-600 rounded-lg text-xs font-medium text-zinc-200 flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <IconCopy className="w-3.5 h-3.5" />
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      </section>

      <section className="bg-zinc-900 rounded-2xl border border-zinc-800 p-6">
        <h2 className="text-lg font-semibold mb-3">Using the Cursor agent in the app</h2>
        <p className="text-zinc-400 text-sm mb-2">
          In the scanner, choose <strong>Cursor agent (CLI)</strong> as the LLM provider.
          The agent runs with the workspace (documentation directory) as its cwd. You can
          set <code className="bg-zinc-800 px-1 rounded">CURSOR_CLI_PATH</code> or{" "}
          <code className="bg-zinc-800 px-1 rounded">CURSOR_AGENT_PATH</code> so the process
          finds the <code className="bg-zinc-800 px-1 rounded">agent</code> executable. It does
          not work in Docker — run <code className="bg-zinc-800 px-1 rounded">npm run dev</code> on
          the host.
        </p>
        <p className="text-zinc-400 text-sm">
          The agent is prompted to output a{" "}
          <code className="bg-zinc-800 px-1 rounded">docula-issues</code> JSON block at the
          end of its response. If it does, you get the Issues by File list and the
          select/resolve workflow; otherwise findings appear only in the Agent Summary.
        </p>
      </section>
    </div>
  );
}
