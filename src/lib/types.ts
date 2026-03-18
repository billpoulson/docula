export type LLMProvider = "openai" | "anthropic" | "cursor";

export interface ScanConfig {
  directoryPath: string;
  provider: LLMProvider;
  apiKey: string;
  model: string;
  /** When provider is "cursor", command to run (default "agent"). */
  cursorAgentCommand?: string;
}

export type IssueType =
  | "outdated_content"
  | "dead_link"
  | "stale_file"
  | "code_mismatch"
  | "missing_info";

export type Severity = "high" | "medium" | "low";

export interface DocumentIssue {
  filePath: string;
  type: IssueType;
  severity: Severity;
  title: string;
  description: string;
  line?: number;
  suggestion?: string;
}

export type ScanEvent =
  | { type: "status"; message: string }
  | { type: "files_discovered"; count: number; files: string[] }
  | { type: "analyzing_file"; filePath: string }
  | {
      type: "issues";
      filePath: string;
      issues: Omit<DocumentIssue, "filePath">[];
    }
  | { type: "error"; message: string }
  | { type: "complete"; summary: string; totalIssues: number }
  | { type: "resolve_complete" };

export const PROVIDER_MODELS: Record<LLMProvider, string[]> = {
  openai: ["gpt-4o", "gpt-4o-mini", "gpt-4-turbo"],
  anthropic: [
    "claude-sonnet-4-20250514",
    "claude-3-5-sonnet-20241022",
    "claude-3-5-haiku-20241022",
  ],
  cursor: ["cursor-agent"],
};
