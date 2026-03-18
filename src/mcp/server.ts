import { resolve } from "path";
import { Server } from "@modelcontextprotocol/sdk/server";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio";
import {
  ListToolsRequestSchema,
  CallToolRequestSchema,
} from "@modelcontextprotocol/sdk/types";
import { runScan } from "@/lib/runScan";
import { PROVIDER_MODELS } from "@/lib/types";
import type { LLMProvider } from "@/lib/types";

const DEFAULT_PROVIDER: LLMProvider = "openai";
const DEFAULT_MODEL = PROVIDER_MODELS[DEFAULT_PROVIDER][0];

const TOOLS = [
  {
    name: "scan_documentation",
    description:
      "Scan a documentation directory for stale, outdated, or problematic markdown. Finds dead links, outdated versions, deprecated APIs, and content that doesn't match the code. Use when the user wants to check docs health or find doc issues. Pass directory_path as the folder to scan (e.g. '.' for current project, or 'docs', 'test-docs', etc.).",
    inputSchema: {
      type: "object" as const,
      properties: {
        directory_path: {
          type: "string",
          description:
            "Path to the docs directory to scan. Use '.' for the current workspace root, or a relative path like 'docs' or 'test-docs'.",
        },
      },
      required: ["directory_path"],
    },
  },
];

function getScanConfig(directoryPath: string): {
  directoryPath: string;
  provider: LLMProvider;
  apiKey: string;
  model: string;
  cursorAgentCommand?: string;
} {
  const resolved = resolve(process.cwd(), directoryPath);
  const provider = (process.env.DOCULA_PROVIDER ?? DEFAULT_PROVIDER) as LLMProvider;
  const model =
    process.env.DOCULA_MODEL ?? PROVIDER_MODELS[provider]?.[0] ?? DEFAULT_MODEL;
  const apiKey =
    provider === "openai"
      ? process.env.OPENAI_API_KEY ?? ""
      : process.env.ANTHROPIC_API_KEY ?? "";
  const cursorAgentCommand =
    provider === "cursor" ? process.env.DOCULA_CURSOR_AGENT_COMMAND ?? "agent" : undefined;

  return {
    directoryPath: resolved,
    provider,
    apiKey,
    model,
    cursorAgentCommand,
  };
}

function formatResult(
  summary: string | null,
  issues: Array<{ filePath: string; severity: string; title: string; description: string }>
): string {
  const lines: string[] = [];
  if (summary) {
    lines.push("## Summary");
    lines.push(summary);
    lines.push("");
  }
  if (issues.length > 0) {
    lines.push("## Issues by file");
    const byFile = issues.reduce<Record<string, typeof issues>>((acc, i) => {
      (acc[i.filePath] ??= []).push(i);
      return acc;
    }, {});
    for (const [file, fileIssues] of Object.entries(byFile)) {
      lines.push(`### ${file}`);
      for (const i of fileIssues) {
        lines.push(`- **[${i.severity}]** ${i.title}`);
        lines.push(`  ${i.description}`);
      }
      lines.push("");
    }
  } else if (!summary) {
    lines.push("No issues reported.");
  }
  return lines.join("\n");
}

async function main() {
  const server = new Server(
    {
      name: "docula",
      version: "0.1.0",
    },
    {
      capabilities: {
        tools: {},
      },
    }
  );

  server.setRequestHandler(ListToolsRequestSchema, async () => ({
    tools: TOOLS,
  }));

  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;
    if (name !== "scan_documentation") {
      return {
        content: [{ type: "text" as const, text: `Unknown tool: ${name}` }],
        isError: true,
      };
    }

    const directoryPath = (args?.directory_path as string) ?? ".";
    const config = getScanConfig(directoryPath);

    if (!config.apiKey && config.provider === "openai") {
      return {
        content: [
          {
            type: "text" as const,
            text: "OPENAI_API_KEY is not set. Set it in your environment or in Cursor's MCP server env.",
          },
        ],
        isError: true,
      };
    }
    if (!config.apiKey && config.provider === "anthropic") {
      return {
        content: [
          {
            type: "text" as const,
            text: "ANTHROPIC_API_KEY is not set. Set it in your environment or in Cursor's MCP server env.",
          },
        ],
        isError: true,
      };
    }

    const result = await runScan(config, () => {});

    if (result.error) {
      return {
        content: [{ type: "text" as const, text: `Scan failed: ${result.error}` }],
        isError: true,
      };
    }

    const text = formatResult(result.summary, result.issues);
    return {
      content: [{ type: "text" as const, text }],
    };
  });

  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
