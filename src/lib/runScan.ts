import { generateText, stepCountIs } from "ai";
import { runCursorAgentScan } from "@/lib/cursorAgent";
import { getModel } from "@/lib/provider";
import { createTools } from "@/lib/tools";
import type { DocumentIssue, ScanConfig, ScanEvent } from "@/lib/types";

export const SYSTEM_PROMPT = `You are Docula, an expert documentation quality analyser.
Your job is to thoroughly scan a project directory and identify stale, outdated, or problematic markdown documentation.

## Process

1. **Discover** — call discoverDocuments to find every markdown file.
2. **Read & Analyse** — for each file call readDocument and look for:
   • Outdated version numbers or dependency references
   • Deprecated API / library mentions
   • Outdated instructions, installation steps, or workflows
   • Factual inaccuracies or inconsistencies
3. **Check Links** — extract all URLs from the documents and call checkLinks in a single batch.
4. **Git History** — call getGitHistory for each file. Flag documents that have not been updated in a suspiciously long time relative to the rest of the project.
5. **Compare with Code** — call searchCodebase with key function / class names mentioned in the docs, then optionally readSourceFile to verify documentation claims match the actual implementation.
6. **Report** — for every file you analysed, call reportIssues with your findings.

## Severity Guide

• **high** — Dead links, dangerously incorrect instructions, completely outdated information.
• **medium** — Stale content (>6 months without update while code changed), minor version mismatches, partially outdated info.
• **low** — Cosmetic staleness, old but still mostly accurate content, minor omissions.

## Important

• Be thorough but practical. Only report issues that would genuinely mislead a reader.
• When checking git history, consider context: a changelog is naturally historical and should not be flagged merely for being old.
• If a directory is not a git repo, skip git checks gracefully.
• After finishing all files, give a brief plain-text summary of the overall health of the documentation.`;

export interface RunScanResult {
  summary: string | null;
  issues: DocumentIssue[];
  error?: string;
}

/**
 * Run a documentation scan. Sends events via the provided callback and returns
 * the final summary and all reported issues (or an error).
 */
export async function runScan(
  config: ScanConfig,
  send: (event: ScanEvent) => void
): Promise<RunScanResult> {
  const issues: DocumentIssue[] = [];
  let summary: string | null = null;

  const capture = (event: ScanEvent) => {
    send(event);
    if (event.type === "issues") {
      for (const i of event.issues) {
        issues.push({ ...i, filePath: event.filePath });
      }
    }
    if (event.type === "complete") {
      summary = event.summary;
    }
  };

  try {
    if (config.provider === "cursor") {
      return runCursorAgentScan(
        {
          directoryPath: config.directoryPath,
          cursorAgentCommand: config.cursorAgentCommand,
        },
        send
      );
    }

    send({
      type: "status",
      message: `Scanning directory: ${config.directoryPath}`,
    });
    send({ type: "status", message: "Initializing documentation scan..." });

    const model = getModel(config.provider, config.apiKey, config.model);
    const tools = createTools(config.directoryPath, capture);

    const result = await generateText({
      model,
      system: SYSTEM_PROMPT,
      prompt: `Scan the documentation in the following directory:\n${config.directoryPath}\n\nAnalyse every markdown file for staleness, outdated content, broken links, and code mismatches. Be thorough.`,
      tools,
      stopWhen: stepCountIs(50),
    });

    capture({
      type: "complete",
      summary: result.text,
      totalIssues: -1,
    });

    return { summary: result.text, issues };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    send({ type: "error", message });
    return { summary: null, issues, error: message };
  }
}
