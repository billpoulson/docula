import { tool } from "ai";
import { z } from "zod";
import { glob } from "glob";
import { readFile, stat, access } from "fs/promises";
import { resolve, relative } from "path";
import simpleGit from "simple-git";

import type { ScanEvent } from "./types";

type SendEvent = (event: ScanEvent) => void;

export function createTools(basePath: string, send: SendEvent) {
  return {
    discoverDocuments: tool({
      description:
        "Scan a directory recursively for markdown files (.md, .mdx). Returns file paths with metadata.",
      inputSchema: z.object({
        directory: z
          .string()
          .describe("Relative sub-directory to scan, or '.' for the root"),
      }),
      execute: async (input) => {
        const dir = resolve(basePath, input.directory);
        send({
          type: "status",
          message: `Scanning for markdown files in ${input.directory}...`,
        });

        const files = await glob("**/*.{md,mdx}", {
          cwd: dir,
          absolute: true,
          ignore: ["**/node_modules/**", "**/.next/**"],
        });

        const results = await Promise.all(
          files.map(async (filePath) => {
            const stats = await stat(filePath);
            return {
              path: relative(basePath, filePath),
              sizeBytes: stats.size,
              lastModifiedFs: stats.mtime.toISOString(),
            };
          })
        );

        send({
          type: "files_discovered",
          count: results.length,
          files: results.map((r) => r.path),
        });
        return results;
      },
    }),

    readDocument: tool({
      description:
        "Read the full content of a markdown file so you can analyze it for outdated information, broken references, etc.",
      inputSchema: z.object({
        filePath: z
          .string()
          .describe("Relative path to the markdown file to read"),
      }),
      execute: async (input) => {
        const fullPath = resolve(basePath, input.filePath);
        send({ type: "analyzing_file", filePath: input.filePath });

        const content = await readFile(fullPath, "utf-8");
        return {
          content,
          lineCount: content.split("\n").length,
          path: input.filePath,
        };
      },
    }),

    checkLinks: tool({
      description:
        "Check whether URLs are reachable. Pass multiple URLs at once for efficiency. Returns status for each.",
      inputSchema: z.object({
        urls: z.array(z.string()).describe("Array of URLs to verify"),
      }),
      execute: async (input) => {
        send({
          type: "status",
          message: `Checking ${input.urls.length} link(s)...`,
        });

        const results = await Promise.allSettled(
          input.urls.map(async (url) => {
            try {
              const res = await fetch(url, {
                method: "HEAD",
                signal: AbortSignal.timeout(10_000),
                redirect: "follow",
              });
              if (res.ok)
                return {
                  url,
                  status: "alive" as const,
                  statusCode: res.status,
                };

              const res2 = await fetch(url, {
                method: "GET",
                signal: AbortSignal.timeout(10_000),
                redirect: "follow",
              });
              return {
                url,
                status: res2.ok ? ("alive" as const) : ("dead" as const),
                statusCode: res2.status,
              };
            } catch (err) {
              return {
                url,
                status: "error" as const,
                error: String(err),
              };
            }
          })
        );

        return results.map((r) =>
          r.status === "fulfilled"
            ? r.value
            : {
                url: "unknown",
                status: "error" as const,
                error: String(r.reason),
              }
        );
      },
    }),

    getGitHistory: tool({
      description:
        "Get git history for a file — last modification date, author, commit count, and days since last update.",
      inputSchema: z.object({
        filePath: z
          .string()
          .describe("Relative path to the file to check git history for"),
      }),
      execute: async (input) => {
        try {
          const git = simpleGit(basePath);
          const log = await git.log({
            file: resolve(basePath, input.filePath),
          });

          if (!log.latest) {
            return {
              isTracked: false,
              message: "File is not tracked by git",
            };
          }

          const daysSinceModified = Math.floor(
            (Date.now() - new Date(log.latest.date).getTime()) /
              (1000 * 60 * 60 * 24)
          );

          return {
            isTracked: true,
            lastModified: log.latest.date,
            lastAuthor: log.latest.author_name,
            lastMessage: log.latest.message,
            totalCommits: log.total,
            daysSinceModified,
          };
        } catch {
          return {
            isTracked: false,
            message: "Not a git repository or git is not available",
          };
        }
      },
    }),

    searchCodebase: tool({
      description:
        "Search for source-code files that contain specific terms (function names, class names, etc.). Use this to find code that documentation references so you can compare docs against the actual implementation.",
      inputSchema: z.object({
        searchTerms: z
          .array(z.string())
          .describe(
            "Function names, class names, file names, or patterns to search for"
          ),
        fileExtensions: z
          .array(z.string())
          .optional()
          .describe(
            "File extensions to limit the search to, e.g. ['ts','py']. Defaults to common languages."
          ),
      }),
      execute: async (input) => {
        const exts = input.fileExtensions || [
          "ts",
          "tsx",
          "js",
          "jsx",
          "py",
          "go",
          "rs",
          "java",
          "rb",
          "cs",
        ];
        const pattern = `**/*.{${exts.join(",")}}`;

        send({
          type: "status",
          message: `Searching codebase for: ${input.searchTerms.join(", ")}...`,
        });

        const files = await glob(pattern, {
          cwd: basePath,
          absolute: true,
          ignore: [
            "**/node_modules/**",
            "**/.next/**",
            "**/dist/**",
            "**/build/**",
          ],
        });

        const matches: {
          filePath: string;
          matchedTerms: string[];
          preview: string;
        }[] = [];

        for (const file of files.slice(0, 200)) {
          try {
            const content = await readFile(file, "utf-8");
            const matched = input.searchTerms.filter((t) =>
              content.includes(t)
            );
            if (matched.length > 0) {
              matches.push({
                filePath: relative(basePath, file),
                matchedTerms: matched,
                preview: content.slice(0, 500),
              });
            }
          } catch {
            /* skip unreadable files */
          }
        }

        return matches.slice(0, 20);
      },
    }),

    readSourceFile: tool({
      description:
        "Read the content of a source-code file for detailed comparison with documentation. Content is truncated to 8 000 characters.",
      inputSchema: z.object({
        filePath: z
          .string()
          .describe("Relative path to the source-code file"),
      }),
      execute: async (input) => {
        const fullPath = resolve(basePath, input.filePath);
        await access(fullPath);
        const content = await readFile(fullPath, "utf-8");
        const truncated =
          content.length > 8_000
            ? content.slice(0, 8_000) + "\n... (truncated)"
            : content;
        return {
          content: truncated,
          path: input.filePath,
          totalLines: content.split("\n").length,
        };
      },
    }),

    reportIssues: tool({
      description:
        "Report documentation issues found during analysis. Call this once per file after you have finished analysing it.",
      inputSchema: z.object({
        filePath: z
          .string()
          .describe("Relative path to the documentation file"),
        issues: z.array(
          z.object({
            type: z.enum([
              "outdated_content",
              "dead_link",
              "stale_file",
              "code_mismatch",
              "missing_info",
            ]),
            severity: z.enum(["high", "medium", "low"]),
            title: z.string().describe("Short title describing the issue"),
            description: z
              .string()
              .describe("Detailed description of the issue"),
            line: z
              .number()
              .optional()
              .describe("Line number where the issue occurs"),
            suggestion: z
              .string()
              .optional()
              .describe("Suggested fix for the issue"),
          })
        ),
      }),
      execute: async (input) => {
        if (input.issues.length > 0) {
          send({ type: "issues", filePath: input.filePath, issues: input.issues });
        }
        return { reported: input.issues.length, filePath: input.filePath };
      },
    }),
  };
}
