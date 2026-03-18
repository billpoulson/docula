import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { createInterface } from "node:readline";
import path from "node:path";
import type { RunScanResult } from "./runScan";
import type { DocumentIssue, ScanEvent } from "./types";

/** Common install locations for the Cursor agent CLI executable (not .ps1). */
function getDefaultAgentPaths(): string[] {
  const isWin = process.platform === "win32";
  const ext = isWin ? ".exe" : "";
  const home = process.env.HOME ?? process.env.USERPROFILE ?? "";
  const localAppData = process.env.LOCALAPPDATA ?? "";

  const candidates: string[] = [];
  if (isWin) {
    if (localAppData)
      candidates.push(path.join(localAppData, "Programs", "cursor", `agent${ext}`));
    if (home) {
      candidates.push(path.join(home, ".cursor", "bin", `agent${ext}`));
      candidates.push(path.join(home, "AppData", "Local", "Programs", "cursor", `agent${ext}`));
    }
  } else {
    if (home) {
      candidates.push(path.join(home, ".cursor", "bin", `agent${ext}`));
      candidates.push(path.join(home, ".local", "bin", `agent${ext}`));
    }
    candidates.push(`/usr/local/bin/agent${ext}`);
  }
  return candidates;
}

/** Resolve agent command: env CURSOR_CLI_PATH, then config, then try common paths if bare "agent". */
function resolveAgentCommand(configCommand?: string): string {
  const fromEnv = process.env.CURSOR_CLI_PATH?.trim();
  if (fromEnv) return fromEnv;

  const raw = configCommand ?? "agent";
  const hasPathSep = raw.includes(path.sep) || (process.platform === "win32" && raw.includes("/"));
  if (hasPathSep) return raw;

  if (raw === "agent" || raw === "agent.exe") {
    for (const p of getDefaultAgentPaths()) {
      if (existsSync(p)) return p;
    }
  }
  return raw;
}

/** True if the command is a .ps1 script (must be run via PowerShell on Windows). */
function isPs1Script(command: string): boolean {
  return command.toLowerCase().endsWith(".ps1");
}

/** Build spawn env, optionally prepending CURSOR_AGENT_PATH to PATH (like harness.ai). */
function buildSpawnEnv(): NodeJS.ProcessEnv {
  const base = { ...process.env };
  const agentPath = process.env.CURSOR_AGENT_PATH?.trim();
  if (agentPath && base.PATH) {
    base.PATH = agentPath + path.delimiter + base.PATH;
  } else if (agentPath) {
    base.PATH = agentPath;
  }
  return base;
}

const ISSUE_TYPES = ["outdated_content", "dead_link", "stale_file", "code_mismatch", "missing_info"] as const;
const SEVERITIES = ["high", "medium", "low"] as const;

const CURSOR_AGENT_PROMPT = `You are Docula, an expert documentation quality analyser. Your job is to thoroughly scan the current workspace directory and identify stale, outdated, or problematic markdown documentation.

## Process

1. **Discover** — Find every markdown file (.md, .mdx) in the workspace (ignore node_modules, .next, .git).
2. **Read & Analyse** — For each file, read it and look for:
   • Outdated version numbers or dependency references
   • Deprecated API / library mentions
   • Outdated instructions, installation steps, or workflows
   • Factual inaccuracies or inconsistencies
3. **Check Links** — Extract all URLs from the documents and verify they are reachable (e.g. with curl or a quick request). Note any dead or redirecting links.
4. **Git History** — If the workspace is a git repo, check when each doc was last modified. Flag documents that have not been updated in a long time relative to the rest of the project.
5. **Compare with Code** — For key function/class names mentioned in the docs, search the codebase and optionally read source files to verify documentation claims match the implementation.
6. **Report** — For every file you analysed, list issues with: file path, severity (high/medium/low), short title, and description. At the end give a brief plain-text summary of the overall health of the documentation.

## Severity Guide

• **high** — Dead links, dangerously incorrect instructions, completely outdated information.
• **medium** — Stale content (>6 months without update while code changed), minor version mismatches, partially outdated info.
• **low** — Cosmetic staleness, old but still mostly accurate content, minor omissions.

## Output format

1. Use clear sections and bullet points in your response. End with a "## Summary" section.
2. **You must also output structured data** so the tool can show issues in the UI. After your narrative (after the Summary section), add a fenced code block with the exact label below. Put a single JSON array of all issues you found. Use this format only:

\`\`\`docula-issues
[
  {
    "filePath": "relative/path/to/file.md",
    "type": "outdated_content",
    "severity": "high",
    "title": "Short title",
    "description": "Detailed description of the issue.",
    "line": 42,
    "suggestion": "Optional suggested fix."
  }
]
\`\`\`

• **filePath** — Relative path from workspace root (e.g. "README.md", "docs/install.md"). Required.
• **type** — Exactly one of: outdated_content, dead_link, stale_file, code_mismatch, missing_info.
• **severity** — Exactly one of: high, medium, low.
• **title** — Short title. Required.
• **description** — Detailed description. Required.
• **line** — Optional. Line number in the file where the issue occurs.
• **suggestion** — Optional. Suggested fix or improvement.

Output the \`\`\`docula-issues\`\`\` block last. If you found no issues, output an empty array: \`\`\`docula-issues\n[]\n\`\`\`

You have full read access to the workspace; use your tools to discover and read files.`;

/** Build the one-shot prompt for the agent to fix a single documentation issue (with write access). */
function buildResolvePrompt(issue: DocumentIssue): string {
  const lines: string[] = [
    "You are Docula. Fix exactly one documentation issue by editing the file.",
    "",
    "## Issue to fix",
    `- **File:** ${issue.filePath}`,
    `- **Type:** ${issue.type}`,
    `- **Severity:** ${issue.severity}`,
    `- **Title:** ${issue.title}`,
    `- **Description:** ${issue.description}`,
  ];
  if (issue.line != null) lines.push(`- **Line:** ${issue.line}`);
  if (issue.suggestion) lines.push(`- **Suggestion:** ${issue.suggestion}`);
  lines.push(
    "",
    "## Task",
    "Open the file at the path above (relative to the current workspace) and edit it to resolve this issue. Apply the suggested fix if provided, or make an appropriate correction. Do not output a docula-issues block; just perform the edit."
  );
  return lines.join("\n");
}

export interface CursorAgentScanConfig {
  directoryPath: string;
  cursorAgentCommand?: string;
}

/**
 * Run a documentation scan using the Cursor CLI agent (ACP). Spawns `agent acp`,
 * sends a single prompt, and collects the streamed response as the scan result.
 */
export async function runCursorAgentScan(
  config: CursorAgentScanConfig,
  send: (event: ScanEvent) => void
): Promise<RunScanResult> {
  const command = resolveAgentCommand(config.cursorAgentCommand);
  const cwd = config.directoryPath;

  send({
    type: "status",
    message: `Scanning directory: ${config.directoryPath}`,
  });
  send({ type: "status", message: "Starting Cursor agent (agent acp)..." });

  const spawnOpts: Parameters<typeof spawn>[2] = {
    cwd,
    stdio: ["pipe", "pipe", "pipe"],
    env: buildSpawnEnv(),
  };

  // Server calls the installed agent with required args: agent acp
  const isWin = process.platform === "win32";
  const isPs1 = isPs1Script(command);

  let agent: ReturnType<typeof spawn>;
  if (isWin && isPs1) {
    // Only if user explicitly pointed to a .ps1: run via PowerShell
    agent = spawn(
      "powershell.exe",
      ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", command, "acp"],
      spawnOpts
    );
  } else if (isWin) {
    const quoted = command.includes(" ") ? `"${command.replace(/"/g, '""')}"` : command;
    agent = spawn(`${quoted} acp`, { ...spawnOpts, shell: true });
  } else {
    agent = spawn(command, ["acp"], spawnOpts);
  }

  let nextId = 1;
  const pending = new Map<
    number,
    { resolve: (value: unknown) => void; reject: (err: Error) => void }
  >();
  let streamedText = "";

  function sendRpc(method: string, params?: Record<string, unknown>): Promise<unknown> {
    const id = nextId++;
    const line =
      JSON.stringify({
        jsonrpc: "2.0",
        id,
        method,
        params: params ?? {},
      }) + "\n";
    agent.stdin!.write(line);
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
    });
  }

  function respondRpc(id: number, result: unknown) {
    agent.stdin!.write(
      JSON.stringify({ jsonrpc: "2.0", id, result }) + "\n"
    );
  }

  const rl = createInterface({ input: agent.stdout!, crlfDelay: Infinity });

  rl.on("line", (line) => {
    let msg: { id?: number; method?: string; params?: { update?: unknown }; result?: unknown; error?: { message: string } };
    try {
      msg = JSON.parse(line) as typeof msg;
    } catch {
      return;
    }

    if (msg.id != null && (msg.result !== undefined || msg.error !== undefined)) {
      const waiter = pending.get(msg.id);
      if (waiter) {
        pending.delete(msg.id);
        if (msg.error) {
          waiter.reject(new Error(msg.error.message ?? "ACP error"));
        } else {
          waiter.resolve(msg.result);
        }
      }
      return;
    }

    if (msg.method === "session/update") {
      const update = msg.params?.update as {
        sessionUpdate?: string;
        content?: { text?: string };
      } | undefined;
      if (
        update?.sessionUpdate === "agent_message_chunk" &&
        typeof update.content?.text === "string"
      ) {
        streamedText += update.content.text;
        send({ type: "status", message: "Cursor agent working..." });
      }
      return;
    }

    if (msg.method === "session/request_permission" && msg.id != null) {
      respondRpc(msg.id, { outcome: { outcome: "selected", optionId: "allow-always" } });
    }
  });

  const stderrChunks: Buffer[] = [];
  agent.stderr!.on("data", (chunk: Buffer) => stderrChunks.push(chunk));

  agent.on("error", (err: NodeJS.ErrnoException) => {
    const message =
      err.code === "ENOENT"
        ? `Command "${command}" not found. Run Docula on the host (npm run dev), not in Docker. Then either: set "Agent command" to the full path to the agent executable, or set env CURSOR_CLI_PATH (full path) or CURSOR_AGENT_PATH (directory containing agent), same as harness.ai.`
        : err.message;
    const wrapped = new Error(message);
    for (const [, { reject }] of pending) reject(wrapped);
    pending.clear();
  });

  const closed = new Promise<void>((resolve, reject) => {
    agent.on("close", (code, signal) => {
      rl.close();
      if (code !== 0 && code != null && pending.size > 0) {
        const err = new Error(
          `agent acp exited with code ${code}${signal ? ` signal ${signal}` : ""}. stderr: ${Buffer.concat(stderrChunks).toString("utf8").slice(-500)}`
        );
        for (const [, { reject }] of pending) reject(err);
        pending.clear();
      }
      resolve();
    });
  });

  try {
    await sendRpc("initialize", {
      protocolVersion: 1,
      clientCapabilities: {
        fs: { readTextFile: false, writeTextFile: false },
        terminal: false,
      },
      clientInfo: { name: "docula", version: "0.1.0" },
    });

    await sendRpc("authenticate", { methodId: "cursor_login" });

    const sessionResult = (await sendRpc("session/new", {
      cwd,
      mcpServers: [],
    })) as { sessionId?: string };
    const sessionId = sessionResult?.sessionId;
    if (!sessionId) {
      throw new Error("ACP session/new did not return sessionId");
    }

    send({ type: "status", message: "Cursor agent scanning documentation..." });

    await sendRpc("session/prompt", {
      sessionId,
      prompt: [
        {
          type: "text",
          text: `Scan the documentation in this workspace (current directory).\n\n${CURSOR_AGENT_PROMPT}`,
        },
      ],
    });
  } catch (err) {
    agent.stdin?.end();
    agent.kill();
    await closed;
    const message = err instanceof Error ? err.message : String(err);
    send({ type: "error", message });
    return { summary: null, issues: [], error: message };
  }

  agent.stdin!.end();
  await closed;

  let summary = streamedText.trim() || "Cursor agent completed with no text output.";
  const issues: DocumentIssue[] = [];

  // Extract and parse structured issues from ```docula-issues ... ``` block
  const doculaBlockMatch = summary.match(/```docula-issues\s*([\s\S]*?)```/);
  if (doculaBlockMatch) {
    try {
      const raw = JSON.parse(doculaBlockMatch[1].trim()) as unknown;
      const arr = Array.isArray(raw) ? raw : [];
      for (const item of arr) {
        if (item && typeof item === "object" && typeof (item as Record<string, unknown>).filePath === "string") {
          const o = item as Record<string, unknown>;
          const type = ISSUE_TYPES.includes((o.type as (typeof ISSUE_TYPES)[number]) ?? "") ? (o.type as (typeof ISSUE_TYPES)[number]) : "outdated_content";
          const severity = SEVERITIES.includes((o.severity as (typeof SEVERITIES)[number]) ?? "") ? (o.severity as (typeof SEVERITIES)[number]) : "medium";
          issues.push({
            filePath: String(o.filePath),
            type,
            severity,
            title: typeof o.title === "string" ? o.title : "Issue",
            description: typeof o.description === "string" ? o.description : "",
            line: typeof o.line === "number" ? o.line : undefined,
            suggestion: typeof o.suggestion === "string" ? o.suggestion : undefined,
          });
        }
      }
      // Emit issues events (grouped by filePath) so the client gets the same stream shape as API scan
      const byFile = issues.reduce<Record<string, DocumentIssue[]>>((acc, issue) => {
        (acc[issue.filePath] ??= []).push(issue);
        return acc;
      }, {});
      for (const [filePath, fileIssues] of Object.entries(byFile)) {
        send({
          type: "issues",
          filePath,
          issues: fileIssues.map(({ filePath: _fp, ...rest }) => rest),
        });
      }
      // Strip the block from the summary so the UI shows narrative only
      summary = summary.replace(/```docula-issues\s*[\s\S]*?```\s*$/, "").trim();
    } catch {
      // Keep summary as-is if JSON parse fails
    }
  }

  send({
    type: "complete",
    summary,
    totalIssues: issues.length,
  });

  return { summary, issues };
}

export interface CursorAgentResolveConfig {
  directoryPath: string;
  cursorAgentCommand?: string;
}

/** Run the Cursor agent once to resolve a single issue (spawn, init with write, one prompt, wait for close). */
async function runCursorAgentResolveOne(
  config: CursorAgentResolveConfig,
  issue: DocumentIssue,
  send: (event: ScanEvent) => void
): Promise<void> {
  const command = resolveAgentCommand(config.cursorAgentCommand);
  const cwd = config.directoryPath;

  const spawnOpts: Parameters<typeof spawn>[2] = {
    cwd,
    stdio: ["pipe", "pipe", "pipe"],
    env: buildSpawnEnv(),
  };

  const isWin = process.platform === "win32";
  const isPs1 = isPs1Script(command);

  let agent: ReturnType<typeof spawn>;
  if (isWin && isPs1) {
    agent = spawn(
      "powershell.exe",
      ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", command, "acp"],
      spawnOpts
    );
  } else if (isWin) {
    const quoted = command.includes(" ") ? `"${command.replace(/"/g, '""')}"` : command;
    agent = spawn(`${quoted} acp`, { ...spawnOpts, shell: true });
  } else {
    agent = spawn(command, ["acp"], spawnOpts);
  }

  let nextId = 1;
  const pending = new Map<
    number,
    { resolve: (value: unknown) => void; reject: (err: Error) => void }
  >();

  function sendRpc(method: string, params?: Record<string, unknown>): Promise<unknown> {
    const id = nextId++;
    const line =
      JSON.stringify({
        jsonrpc: "2.0",
        id,
        method,
        params: params ?? {},
      }) + "\n";
    agent.stdin!.write(line);
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
    });
  }

  function respondRpc(id: number, result: unknown) {
    agent.stdin!.write(
      JSON.stringify({ jsonrpc: "2.0", id, result }) + "\n"
    );
  }

  const rl = createInterface({ input: agent.stdout!, crlfDelay: Infinity });

  rl.on("line", (line) => {
    let msg: { id?: number; method?: string; params?: unknown; result?: unknown; error?: { message: string } };
    try {
      msg = JSON.parse(line) as typeof msg;
    } catch {
      return;
    }

    if (msg.id != null && (msg.result !== undefined || msg.error !== undefined)) {
      const waiter = pending.get(msg.id);
      if (waiter) {
        pending.delete(msg.id);
        if (msg.error) {
          waiter.reject(new Error(msg.error.message ?? "ACP error"));
        } else {
          waiter.resolve(msg.result);
        }
      }
      return;
    }

    if (msg.method === "session/request_permission" && msg.id != null) {
      respondRpc(msg.id, { outcome: { outcome: "selected", optionId: "allow-always" } });
    }
  });

  const stderrChunks: Buffer[] = [];
  agent.stderr!.on("data", (chunk: Buffer) => stderrChunks.push(chunk));

  agent.on("error", (err: NodeJS.ErrnoException) => {
    const message =
      err.code === "ENOENT"
        ? `Command "${command}" not found.`
        : err.message;
    const wrapped = new Error(message);
    for (const [, { reject }] of pending) reject(wrapped);
    pending.clear();
  });

  const closed = new Promise<void>((resolve) => {
    agent.on("close", () => {
      rl.close();
      resolve();
    });
  });

  await sendRpc("initialize", {
    protocolVersion: 1,
    clientCapabilities: {
      fs: { readTextFile: true, writeTextFile: true },
      terminal: false,
    },
    clientInfo: { name: "docula", version: "0.1.0" },
  });

  await sendRpc("authenticate", { methodId: "cursor_login" });

  const sessionResult = (await sendRpc("session/new", {
    cwd,
    mcpServers: [],
  })) as { sessionId?: string };
  const sessionId = sessionResult?.sessionId;
  if (!sessionId) {
    agent.stdin?.end();
    await closed;
    throw new Error("ACP session/new did not return sessionId");
  }

  await sendRpc("session/prompt", {
    sessionId,
    prompt: [
      {
        type: "text",
        text: buildResolvePrompt(issue),
      },
    ],
  });

  agent.stdin!.end();
  await closed;
}

/**
 * Run the Cursor agent once per issue, in sequence, to resolve each selected issue.
 * Sends status events for progress and resolve_complete at the end.
 */
export async function runCursorAgentResolve(
  config: CursorAgentResolveConfig,
  issues: DocumentIssue[],
  send: (event: ScanEvent) => void
): Promise<void> {
  const total = issues.length;
  for (let i = 0; i < issues.length; i++) {
    const issue = issues[i];
    send({
      type: "status",
      message: `Resolving ${i + 1}/${total}: ${issue.filePath} — ${issue.title}`,
    });
    try {
      await runCursorAgentResolveOne(config, issue, send);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      send({ type: "error", message: `Issue ${i + 1}/${total} (${issue.filePath}): ${message}` });
      // Continue with next issue
    }
  }
  send({ type: "resolve_complete" });
}
