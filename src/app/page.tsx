"use client";

import { useState, useRef, useEffect } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import type {
  ScanConfig,
  ScanEvent,
  DocumentIssue,
  LLMProvider,
} from "@/lib/types";
import { PROVIDER_MODELS } from "@/lib/types";

/* ------------------------------------------------------------------ */
/*  Icons (inline SVGs to avoid extra deps in the client bundle)      */
/* ------------------------------------------------------------------ */

function IconFileText({ className }: { className?: string }) {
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
      <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
      <path d="M14 2v4a2 2 0 0 0 2 2h4" />
      <path d="M10 9H8" />
      <path d="M16 13H8" />
      <path d="M16 17H8" />
    </svg>
  );
}

function IconSearch({ className }: { className?: string }) {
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
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  );
}

function IconLoader({ className }: { className?: string }) {
  return (
    <svg
      className={`animate-spin ${className ?? ""}`}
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
      <path d="M21 12a9 9 0 1 1-6.219-8.56" />
    </svg>
  );
}

function IconAlertCircle({ className }: { className?: string }) {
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
      <circle cx="12" cy="12" r="10" />
      <line x1="12" x2="12" y1="8" y2="12" />
      <line x1="12" x2="12.01" y1="16" y2="16" />
    </svg>
  );
}

function IconCheckCircle({ className }: { className?: string }) {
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
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <path d="m9 11 3 3L22 4" />
    </svg>
  );
}

function IconChevronDown({ className }: { className?: string }) {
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
      <path d="m6 9 6 6 6-6" />
    </svg>
  );
}

function IconChevronRight({ className }: { className?: string }) {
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
      <path d="m9 18 6-6-6-6" />
    </svg>
  );
}

function IconCog({ className }: { className?: string }) {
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
      <path d="M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16Z" />
      <path d="M12 14a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z" />
      <path d="M12 2v2" />
      <path d="M12 20v2" />
      <path d="m4.93 4.93 1.41 1.41" />
      <path d="m17.66 17.66 1.41 1.41" />
      <path d="M2 12h2" />
      <path d="M20 12h2" />
      <path d="m6.34 17.66-1.41 1.41" />
      <path d="m19.07 4.93-1.41 1.41" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/*  Main page                                                          */
/* ------------------------------------------------------------------ */

export default function Home() {
  const [config, setConfig] = useState<ScanConfig>({
    directoryPath: "/data",
    provider: "openai",
    apiKey: "",
    model: PROVIDER_MODELS["openai"][0],
    cursorAgentCommand: "agent",
  });
  const [scanning, setScanning] = useState(false);
  const [events, setEvents] = useState<ScanEvent[]>([]);
  const [issues, setIssues] = useState<DocumentIssue[]>([]);
  const [summary, setSummary] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [configOpen, setConfigOpen] = useState(false);
  const [view, setView] = useState<"scan" | "review">("scan");
  const [resolvedIssueIndices, setResolvedIssueIndices] = useState<Set<number>>(
    () => new Set()
  );
  const [selectedIssueIndices, setSelectedIssueIndices] = useState<Set<number>>(
    () => new Set()
  );
  const [issueFilter, setIssueFilter] = useState<"open" | "resolved" | "all">(
    "open"
  );
  const [resolving, setResolving] = useState(false);
  const [groupBy, setGroupBy] = useState<"file" | "severity">("file");

  const logRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const stored = typeof window !== "undefined" && window.localStorage.getItem("docula-provider");
    const validProviders: LLMProvider[] = ["openai", "anthropic", "cursor"];
    if (stored && validProviders.includes(stored as LLMProvider)) {
      setConfig((c) => ({
        ...c,
        provider: stored as LLMProvider,
        model: PROVIDER_MODELS[stored as LLMProvider][0],
      }));
    }
    fetch("/api/config")
      .then((r) => r.json())
      .then((data: { defaultDirectoryPath?: string | null }) => {
        setConfig((c) => {
          const next = { ...c };
          if (data?.defaultDirectoryPath) next.directoryPath = data.defaultDirectoryPath!;
          return next;
        });
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [events]);

  useEffect(() => {
    const handler = () => setConfigOpen(true);
    document.addEventListener("open-docula-config", handler);
    return () => document.removeEventListener("open-docula-config", handler);
  }, []);

  useEffect(() => {
    if (!configOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setConfigOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [configOpen]);

  function handleProviderChange(provider: LLMProvider) {
    if (typeof window !== "undefined") window.localStorage.setItem("docula-provider", provider);
    setConfig((prev) => ({
      ...prev,
      provider,
      model: PROVIDER_MODELS[provider][0],
    }));
  }

  async function startScan() {
    setView("scan");
    setScanning(true);
    setEvents([]);
    setIssues([]);
    setSummary(null);
    setError(null);
    setResolvedIssueIndices(new Set());
    setSelectedIssueIndices(new Set());

    try {
      const response = await fetch("/api/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(config),
      });

      if (!response.ok || !response.body) {
        const err = await response.json().catch(() => ({}));
        throw new Error(
          (err as { error?: string }).error || `Scan failed (${response.status})`
        );
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (!line.trim()) continue;
          try {
            const event: ScanEvent = JSON.parse(line);
            setEvents((prev) => [...prev, event]);

            if (event.type === "issues") {
              const newIssues: DocumentIssue[] = event.issues.map((i) => ({
                ...i,
                filePath: event.filePath,
              }));
              setIssues((prev) => [...prev, ...newIssues]);
            }
            if (event.type === "complete") {
              setSummary(event.summary);
            }
            if (event.type === "error") {
              setError(event.message);
            }
          } catch {
            /* skip malformed lines */
          }
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setScanning(false);
    }
  }

  const highCount = issues.filter((i) => i.severity === "high").length;
  const mediumCount = issues.filter((i) => i.severity === "medium").length;
  const lowCount = issues.filter((i) => i.severity === "low").length;

  const issuesWithIndex = issues.map((issue, i) => ({ issue, globalIndex: i }));
  const filteredByResolution =
    issueFilter === "open"
      ? issuesWithIndex.filter(({ globalIndex }) => !resolvedIssueIndices.has(globalIndex))
      : issueFilter === "resolved"
        ? issuesWithIndex.filter(({ globalIndex }) => resolvedIssueIndices.has(globalIndex))
        : issuesWithIndex;

  const issuesByFile = filteredByResolution.reduce<
    Record<string, { issue: DocumentIssue; globalIndex: number }[]>
  >((acc, { issue, globalIndex }) => {
    (acc[issue.filePath] ??= []).push({ issue, globalIndex });
    return acc;
  }, {});

  const SEVERITY_ORDER = ["high", "medium", "low"] as const;
  const issuesBySeverity = filteredByResolution.reduce<
    Record<string, { issue: DocumentIssue; globalIndex: number }[]>
  >((acc, entry) => {
    const s = entry.issue.severity;
    (acc[s] ??= []).push(entry);
    return acc;
  }, {});

  const openCount = issues.length - resolvedIssueIndices.size;
  const resolvedCount = resolvedIssueIndices.size;
  const visibleSelectedCount = filteredByResolution.filter(({ globalIndex }) =>
    selectedIssueIndices.has(globalIndex)
  ).length;

  function toggleSelectIndex(globalIndex: number) {
    setSelectedIssueIndices((prev) => {
      const next = new Set(prev);
      if (next.has(globalIndex)) next.delete(globalIndex);
      else next.add(globalIndex);
      return next;
    });
  }

  function setSelectAllVisible(selected: boolean) {
    setSelectedIssueIndices((prev) => {
      const next = new Set(prev);
      for (const { globalIndex } of filteredByResolution) {
        if (selected) next.add(globalIndex);
        else next.delete(globalIndex);
      }
      return next;
    });
  }

  async function resolveSelected() {
    if (config.provider !== "cursor" || selectedIssueIndices.size === 0) return;
    const indicesToResolve = new Set(selectedIssueIndices);
    const issuesToResolve = Array.from(indicesToResolve)
      .map((i) => issues[i])
      .filter(Boolean);
    if (issuesToResolve.length === 0) return;

    setResolving(true);
    setError(null);

    try {
      const response = await fetch("/api/resolve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          directoryPath: config.directoryPath,
          cursorAgentCommand: config.cursorAgentCommand,
          issues: issuesToResolve,
        }),
      });

      if (!response.ok || !response.body) {
        const err = await response.json().catch(() => ({}));
        throw new Error(
          (err as { error?: string }).error || `Resolve failed (${response.status})`
        );
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() || "";

        for (const line of lines) {
          if (!line.trim()) continue;
          try {
            const event: ScanEvent = JSON.parse(line);
            setEvents((prev) => [...prev, event]);

            if (event.type === "resolve_complete") {
              setResolvedIssueIndices((prev) => new Set([...prev, ...indicesToResolve]));
              setSelectedIssueIndices(new Set());
            }
            if (event.type === "error") {
              setError(event.message);
            }
          } catch {
            /* skip malformed lines */
          }
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setResolving(false);
    }
  }

  const scanComplete = events.some((e) => e.type === "complete");

  useEffect(() => {
    if (scanComplete && !scanning) setView("review");
  }, [scanComplete, scanning]);

  function goToScanView() {
    setView("scan");
  }

  return (
    <div className="min-h-screen px-4 py-8 sm:px-6 lg:px-8 max-w-5xl mx-auto">
      {/* ---- Config modal (opened from header cog) ---- */}
      {configOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 cursor-pointer"
          onClick={() => setConfigOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="config-modal-title"
        >
          <div
            className="bg-zinc-900 rounded-2xl border border-zinc-800 shadow-xl max-w-lg w-full max-h-[90vh] overflow-hidden flex flex-col cursor-default"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-4 border-b border-zinc-800">
              <h2 id="config-modal-title" className="text-lg font-semibold flex items-center gap-2">
                <IconCog className="w-5 h-5 text-zinc-400" />
                Configuration
              </h2>
              <button
                type="button"
                onClick={() => setConfigOpen(false)}
                className="p-2 rounded-lg text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800 transition-colors cursor-pointer"
                aria-label="Close"
              >
                <span className="text-lg leading-none">&times;</span>
              </button>
            </div>
            <div className="p-4 overflow-y-auto flex-1">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-sm text-zinc-400 mb-1">
                    Documentation Directory
                  </label>
                  <input
                    type="text"
                    value={config.directoryPath}
                    onChange={(e) =>
                      setConfig((p) => ({ ...p, directoryPath: e.target.value }))
                    }
                    placeholder="/data  (mount your repo here via Docker volume)"
                    className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
                  />
                </div>
                <div>
                  <label className="block text-sm text-zinc-400 mb-1">
                    LLM Provider
                  </label>
                  <select
                    value={config.provider}
                    onChange={(e) =>
                      handleProviderChange(e.target.value as LLMProvider)
                    }
                    className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition"
                  >
                    <option value="openai">OpenAI (GPT-4, etc.)</option>
                    <option value="anthropic">Anthropic (Claude)</option>
                    <option value="cursor">Cursor agent (CLI)</option>
                  </select>
                </div>
                {config.provider !== "cursor" && (
                  <div>
                    <label className="block text-sm text-zinc-400 mb-1">Model</label>
                    <select
                      value={config.model}
                      onChange={(e) =>
                        setConfig((p) => ({ ...p, model: e.target.value }))
                      }
                      className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg text-zinc-100 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition"
                    >
                      {PROVIDER_MODELS[config.provider].map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                {config.provider === "cursor" && (
                  <div className="md:col-span-2">
                    <label className="block text-sm text-zinc-400 mb-1">
                      Agent command
                    </label>
                    <input
                      type="text"
                      value={config.cursorAgentCommand ?? "agent"}
                      onChange={(e) =>
                        setConfig((p) => ({
                          ...p,
                          cursorAgentCommand: e.target.value || "agent",
                        }))
                      }
                      placeholder="agent"
                      className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition"
                    />
                    <p className="text-xs text-zinc-500 mt-1">
                      CLI command or full path to <code className="bg-zinc-800 px-1 rounded">agent</code> (must support <code className="bg-zinc-800 px-1 rounded">acp</code>). Set env <code className="bg-zinc-800 px-1 rounded">CURSOR_CLI_PATH</code> or <code className="bg-zinc-800 px-1 rounded">CURSOR_AGENT_PATH</code>. Does not work in Docker.
                    </p>
                    <p className="text-xs text-zinc-500 mt-2">
                      The agent is prompted to output a <code className="bg-zinc-800 px-1 rounded">docula-issues</code> JSON block. If it does, you get the Issues by File list and resolve workflow.
                    </p>
                  </div>
                )}
                {config.provider !== "cursor" && (
                  <div className="md:col-span-2">
                    <label className="block text-sm text-zinc-400 mb-1">API Key</label>
                    <input
                      type="password"
                      value={config.apiKey}
                      onChange={(e) =>
                        setConfig((p) => ({ ...p, apiKey: e.target.value }))
                      }
                      placeholder="sk-... (leave empty to use environment variable)"
                      className="w-full px-4 py-2.5 bg-zinc-800 border border-zinc-700 rounded-lg text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
                    />
                  </div>
                )}
              </div>
              <div className="flex gap-3 mt-5">
                <button
                  onClick={() => {
                    startScan();
                    setConfigOpen(false);
                  }}
                  disabled={scanning || !config.directoryPath}
                  className="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-zinc-700 disabled:text-zinc-500 disabled:cursor-not-allowed rounded-lg font-medium transition-colors flex items-center gap-2 cursor-pointer"
                >
                  {scanning ? (
                    <>
                      <IconLoader className="w-4 h-4" />
                      Scanning...
                    </>
                  ) : (
                    <>
                      <IconSearch className="w-4 h-4" />
                      Scan Documentation
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setConfigOpen(false)}
                  className="px-4 py-2.5 bg-zinc-700 hover:bg-zinc-600 rounded-lg font-medium transition-colors cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ---- Scan view: header + activity ---- */}
      {view === "scan" && (
        <header className="mb-10 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-1">
              <IconFileText className="w-8 h-8 text-indigo-400" />
              <h1 className="text-3xl font-bold tracking-tight">Docula</h1>
            </div>
            <p className="text-zinc-400 text-lg">
              AI-powered documentation health scanner. Detect stale, outdated, and
              broken documentation.
            </p>
          </div>
          <button
            type="button"
            onClick={() => (config.directoryPath ? startScan() : setConfigOpen(true))}
            disabled={scanning}
            className="self-center px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-zinc-700 disabled:text-zinc-500 disabled:cursor-not-allowed rounded-lg font-medium transition-colors flex items-center gap-2 cursor-pointer shrink-0"
          >
            {scanning ? (
              <>
                <IconLoader className="w-4 h-4" />
                Scanning...
              </>
            ) : (
              <>
                <IconSearch className="w-4 h-4" />
                Scan Documentation
              </>
            )}
          </button>
        </header>
      )}

      {/* ---- Review view: header ---- */}
      {view === "review" && (
        <header className="mb-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-zinc-100">
              Review findings
            </h1>
            <p className="text-zinc-400 mt-1">
              Scan complete. Review issues below or run another scan.
            </p>
          </div>
          <button
            type="button"
            onClick={() => (config.directoryPath ? startScan() : setConfigOpen(true))}
            className="self-center px-5 py-2.5 bg-zinc-700 hover:bg-zinc-600 rounded-lg font-medium transition-colors flex items-center gap-2 cursor-pointer shrink-0"
          >
            <IconSearch className="w-4 h-4" />
            New scan
          </button>
        </header>
      )}

      {/* ---- Agent Activity Log (scan view only, or when resolving) ---- */}
      {events.length > 0 && (view === "scan" || resolving) && (
        <section className="bg-zinc-900 rounded-2xl border border-zinc-800 p-6 mb-8">
          <h2 className="text-lg font-semibold mb-3">Agent Activity</h2>
          <div
            ref={logRef}
            className="bg-zinc-950 rounded-lg p-4 max-h-[500px] overflow-y-auto font-mono text-sm space-y-1"
          >
            {events.map((event, i) => (
              <AgentLogEntry key={i} event={event} />
            ))}
            {(scanning || resolving) && (
              <div className="flex items-center gap-2 text-zinc-500">
                <IconLoader className="w-3 h-3" />
                <span>{resolving ? "Resolving…" : "Working..."}</span>
              </div>
            )}
          </div>
        </section>
      )}

      {/* ---- Review content: results, issues, summary ---- */}
      {view === "review" && (
        <>
      {/* ---- Results Summary (hidden while resolving; Agent Activity shown instead) ---- */}
      {issues.length > 0 && !scanning && !resolving && (
        <>
          <section className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
            <StatCard
              label="Total Issues"
              value={issues.length}
              color="text-zinc-100"
            />
            <StatCard label="High" value={highCount} color="text-red-400" />
            <StatCard
              label="Medium"
              value={mediumCount}
              color="text-amber-400"
            />
            <StatCard label="Low" value={lowCount} color="text-blue-400" />
          </section>

          {/* Issues by File + resolve toolbar */}
          <section className="space-y-4 mb-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">Issues by File</h2>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm text-zinc-500">
                  Open: {openCount} · Resolved: {resolvedCount}
                </span>
                <select
                  value={groupBy}
                  onChange={(e) => setGroupBy(e.target.value as "file" | "severity")}
                  className="px-3 py-1.5 bg-zinc-800 border border-zinc-700 rounded-lg text-zinc-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="file">Group by File</option>
                  <option value="severity">Group by Severity</option>
                </select>
                <select
                  value={issueFilter}
                  onChange={(e) =>
                    setIssueFilter(e.target.value as "open" | "resolved" | "all")
                  }
                  className="px-3 py-1.5 bg-zinc-800 border border-zinc-700 rounded-lg text-zinc-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="open">Open</option>
                  <option value="resolved">Resolved</option>
                  <option value="all">All</option>
                </select>
                <label className="flex items-center gap-2 text-sm text-zinc-400 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={
                      filteredByResolution.length > 0 &&
                      filteredByResolution.every(({ globalIndex }) =>
                        selectedIssueIndices.has(globalIndex)
                      )
                    }
                    onChange={(e) =>
                      setSelectAllVisible(e.target.checked)
                    }
                    className="rounded border-zinc-600 bg-zinc-800 text-indigo-500 focus:ring-indigo-500"
                  />
                  Select all visible
                </label>
                {config.provider === "cursor" && (
                  <button
                    type="button"
                    onClick={() => resolveSelected()}
                    disabled={visibleSelectedCount === 0 || resolving}
                    className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-zinc-700 disabled:text-zinc-500 disabled:cursor-not-allowed rounded-lg text-sm font-medium transition-colors cursor-pointer"
                  >
                    {resolving ? "Resolving…" : `Resolve selected (${visibleSelectedCount})`}
                  </button>
                )}
              </div>
            </div>
            {groupBy === "file" &&
              Object.entries(issuesByFile).map(([filePath, fileIssueEntries]) => (
                <FileIssueGroup
                  key={filePath}
                  filePath={filePath}
                  issueEntries={fileIssueEntries}
                  resolvedIndices={resolvedIssueIndices}
                  selectedIndices={selectedIssueIndices}
                  onToggleSelect={toggleSelectIndex}
                />
              ))}
            {groupBy === "severity" &&
              SEVERITY_ORDER.map((severity) => {
                const entries = issuesBySeverity[severity] ?? [];
                if (entries.length === 0) return null;
                return (
                  <SeverityIssueGroup
                    key={severity}
                    severity={severity}
                    issueEntries={entries}
                    resolvedIndices={resolvedIssueIndices}
                    selectedIndices={selectedIssueIndices}
                    onToggleSelect={toggleSelectIndex}
                  />
                );
              })}
          </section>
        </>
      )}

      {/* ---- Agent Summary ---- */}
      {summary && !scanning && (
        <section className="bg-zinc-900 rounded-2xl border border-zinc-800 p-6 mb-8">
          <h2 className="text-lg font-semibold mb-3">Agent Summary</h2>
          <div className="agent-summary text-zinc-300">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              components={{
                p: ({ children }) => (
                  <p className="text-zinc-300 leading-relaxed mb-3 last:mb-0">
                    {children}
                  </p>
                ),
                h1: ({ children }) => (
                  <h1 className="text-xl font-semibold text-zinc-100 mt-4 mb-2 first:mt-0">
                    {children}
                  </h1>
                ),
                h2: ({ children }) => (
                  <h2 className="text-lg font-semibold text-zinc-100 mt-4 mb-2 first:mt-0">
                    {children}
                  </h2>
                ),
                h3: ({ children }) => (
                  <h3 className="text-base font-medium text-zinc-100 mt-3 mb-1">
                    {children}
                  </h3>
                ),
                ul: ({ children }) => (
                  <ul className="list-disc pl-6 text-zinc-300 space-y-1 my-2">
                    {children}
                  </ul>
                ),
                ol: ({ children }) => (
                  <ol className="list-decimal pl-6 text-zinc-300 space-y-1 my-2">
                    {children}
                  </ol>
                ),
                code: ({ className, children }) =>
                  className ? (
                    <code className={className}>{children}</code>
                  ) : (
                    <code className="bg-zinc-800 text-zinc-200 px-1.5 py-0.5 rounded text-sm">
                      {children}
                    </code>
                  ),
                pre: ({ children }) => (
                  <pre className="bg-zinc-950 border border-zinc-800 rounded-lg p-4 overflow-x-auto text-sm text-zinc-300 my-2">
                    {children}
                  </pre>
                ),
                a: ({ href, children }) => (
                  <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-indigo-400 hover:text-indigo-300 underline"
                  >
                    {children}
                  </a>
                ),
                blockquote: ({ children }) => (
                  <blockquote className="border-l-2 border-zinc-600 pl-4 my-2 text-zinc-400 italic">
                    {children}
                  </blockquote>
                ),
                strong: ({ children }) => (
                  <strong className="font-semibold text-zinc-200">{children}</strong>
                ),
                table: ({ children }) => (
                  <div className="my-4 overflow-x-auto">
                    <table className="w-full border-collapse text-sm">{children}</table>
                  </div>
                ),
                thead: ({ children }) => (
                  <thead className="border-b border-zinc-600">{children}</thead>
                ),
                tbody: ({ children }) => <tbody>{children}</tbody>,
                tr: ({ children }) => (
                  <tr className="border-b border-zinc-800 hover:bg-zinc-800/30">
                    {children}
                  </tr>
                ),
                th: ({ children }) => (
                  <th className="text-left py-2 px-3 font-semibold text-zinc-200 bg-zinc-800/50">
                    {children}
                  </th>
                ),
                td: ({ children }) => (
                  <td className="py-2 px-3 text-zinc-300">{children}</td>
                ),
              }}
            >
              {summary}
            </ReactMarkdown>
          </div>
        </section>
      )}

      {/* ---- All-clear (only when we have structured issue data; Cursor agent reports in summary only) ---- */}
      {!scanning &&
        scanComplete &&
        issues.length === 0 &&
        config.provider !== "cursor" && (
          <section className="bg-zinc-900 rounded-2xl border border-zinc-800 p-6 text-center mb-8">
            <IconCheckCircle className="w-12 h-12 text-green-400 mx-auto mb-3" />
            <h2 className="text-lg font-semibold">All Clear!</h2>
            <p className="text-zinc-400">
              No documentation issues were found.
            </p>
          </section>
        )}

      {/* ---- Error ---- */}
      {error && (
        <section className="bg-red-950/50 rounded-2xl border border-red-900/60 p-6 mb-8">
          <div className="flex items-center gap-2 text-red-400 mb-2">
            <IconAlertCircle className="w-5 h-5" />
            <h2 className="font-semibold">Error</h2>
          </div>
          <p className="text-red-300">{error}</p>
        </section>
      )}
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Sub-components                                                     */
/* ------------------------------------------------------------------ */

function StatCard({
  label,
  value,
  color,
}: {
  label: string;
  value: number;
  color: string;
}) {
  return (
    <div className="bg-zinc-900 rounded-2xl border border-zinc-800 p-5 text-center">
      <div className={`text-3xl font-bold ${color}`}>{value}</div>
      <div className="text-sm text-zinc-400 mt-1">{label}</div>
    </div>
  );
}

function AgentLogEntry({ event }: { event: ScanEvent }) {
  switch (event.type) {
    case "status":
      return <div className="text-zinc-400">&rarr; {event.message}</div>;
    case "files_discovered":
      return (
        <div className="text-indigo-400">
          &#10003; Found {event.count} documentation file(s)
        </div>
      );
    case "analyzing_file":
      return (
        <div className="text-zinc-300">&#9672; Analyzing {event.filePath}</div>
      );
    case "issues":
      return (
        <div className="text-amber-400">
          &#9888; Found {event.issues.length} issue(s) in {event.filePath}
        </div>
      );
    case "error":
      return <div className="text-red-400">&#10007; {event.message}</div>;
    case "complete":
      return <div className="text-green-400">&#10003; Scan complete</div>;
    case "resolve_complete":
      return <div className="text-green-400">&#10003; Resolve complete</div>;
    default:
      return null;
  }
}

const SEVERITY_STYLES: Record<string, string> = {
  high: "bg-red-500/10 text-red-400 border border-red-500/20",
  medium: "bg-amber-500/10 text-amber-400 border border-amber-500/20",
  low: "bg-blue-500/10 text-blue-400 border border-blue-500/20",
};

const TYPE_LABELS: Record<string, string> = {
  outdated_content: "Outdated Content",
  dead_link: "Dead Link",
  stale_file: "Stale File",
  code_mismatch: "Code Mismatch",
  missing_info: "Missing Info",
};

function FileIssueGroup({
  filePath,
  issueEntries,
  resolvedIndices,
  selectedIndices,
  onToggleSelect,
}: {
  filePath: string;
  issueEntries: { issue: DocumentIssue; globalIndex: number }[];
  resolvedIndices: Set<number>;
  selectedIndices: Set<number>;
  onToggleSelect: (globalIndex: number) => void;
}) {
  const [expanded, setExpanded] = useState(true);

  return (
    <div className="bg-zinc-900 rounded-2xl border border-zinc-800 overflow-hidden">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center gap-3 p-4 hover:bg-zinc-800/50 transition-colors text-left cursor-pointer"
      >
        {expanded ? (
          <IconChevronDown className="w-4 h-4 text-zinc-500 shrink-0" />
        ) : (
          <IconChevronRight className="w-4 h-4 text-zinc-500 shrink-0" />
        )}
        <IconFileText className="w-4 h-4 text-zinc-400 shrink-0" />
        <span className="font-medium truncate">{filePath}</span>
        <span className="text-sm text-zinc-500 ml-auto whitespace-nowrap">
          {issueEntries.length} issue{issueEntries.length !== 1 ? "s" : ""}
        </span>
      </button>

      {expanded && (
        <div className="border-t border-zinc-800 divide-y divide-zinc-800/60">
          {issueEntries.map(({ issue, globalIndex }) => {
            const isResolved = resolvedIndices.has(globalIndex);
            const isSelected = selectedIndices.has(globalIndex);
            return (
              <div
                key={globalIndex}
                className={`p-4 pl-12 flex gap-3 ${isResolved ? "opacity-60" : ""}`}
              >
                <label className="flex items-start pt-0.5 cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => onToggleSelect(globalIndex)}
                    className="rounded border-zinc-600 bg-zinc-800 text-indigo-500 focus:ring-indigo-500 mt-1"
                  />
                </label>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 mb-1.5">
                    <span
                      className={`px-2 py-0.5 rounded text-xs font-medium ${SEVERITY_STYLES[issue.severity]}`}
                    >
                      {issue.severity}
                    </span>
                    {isResolved && (
                      <span className="px-2 py-0.5 rounded text-xs font-medium bg-green-500/10 text-green-400 border border-green-500/20">
                        Resolved
                      </span>
                    )}
                    <span className="text-xs text-zinc-500">
                      {TYPE_LABELS[issue.type] ?? issue.type}
                    </span>
                    {issue.line != null && (
                      <span className="text-xs text-zinc-600">
                        Line {issue.line}
                      </span>
                    )}
                  </div>
                  <h3
                    className={`font-medium text-zinc-200 ${isResolved ? "line-through" : ""}`}
                  >
                    {issue.title}
                  </h3>
                  <p className="text-sm text-zinc-400 mt-1">{issue.description}</p>
                  {issue.suggestion && (
                    <div className="mt-2.5 text-sm bg-zinc-800/50 rounded-lg p-3 text-zinc-300">
                      <span className="text-indigo-400 font-medium">
                        Suggestion:{" "}
                      </span>
                      {issue.suggestion}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function SeverityIssueGroup({
  severity,
  issueEntries,
  resolvedIndices,
  selectedIndices,
  onToggleSelect,
}: {
  severity: string;
  issueEntries: { issue: DocumentIssue; globalIndex: number }[];
  resolvedIndices: Set<number>;
  selectedIndices: Set<number>;
  onToggleSelect: (globalIndex: number) => void;
}) {
  const [expanded, setExpanded] = useState(true);
  const label = severity.charAt(0).toUpperCase() + severity.slice(1);

  return (
    <div className="bg-zinc-900 rounded-2xl border border-zinc-800 overflow-hidden">
      <button
        onClick={() => setExpanded(!expanded)}
        className="w-full flex items-center gap-3 p-4 hover:bg-zinc-800/50 transition-colors text-left cursor-pointer"
      >
        {expanded ? (
          <IconChevronDown className="w-4 h-4 text-zinc-500 shrink-0" />
        ) : (
          <IconChevronRight className="w-4 h-4 text-zinc-500 shrink-0" />
        )}
        <span
          className={`px-2 py-0.5 rounded text-xs font-medium ${SEVERITY_STYLES[severity] ?? "bg-zinc-500/10 text-zinc-400"}`}
        >
          {label}
        </span>
        <span className="text-sm text-zinc-500 ml-auto whitespace-nowrap">
          {issueEntries.length} issue{issueEntries.length !== 1 ? "s" : ""}
        </span>
      </button>

      {expanded && (
        <div className="border-t border-zinc-800 divide-y divide-zinc-800/60">
          {issueEntries.map(({ issue, globalIndex }) => {
            const isResolved = resolvedIndices.has(globalIndex);
            const isSelected = selectedIndices.has(globalIndex);
            return (
              <div
                key={globalIndex}
                className={`p-4 pl-12 flex gap-3 ${isResolved ? "opacity-60" : ""}`}
              >
                <label className="flex items-start pt-0.5 cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => onToggleSelect(globalIndex)}
                    className="rounded border-zinc-600 bg-zinc-800 text-indigo-500 focus:ring-indigo-500 mt-1"
                  />
                </label>
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-zinc-500 mb-1.5 font-mono truncate" title={issue.filePath}>
                    File: {issue.filePath}
                  </p>
                  <div className="flex flex-wrap items-center gap-2 mb-1.5">
                    <span
                      className={`px-2 py-0.5 rounded text-xs font-medium ${SEVERITY_STYLES[issue.severity]}`}
                    >
                      {issue.severity}
                    </span>
                    {isResolved && (
                      <span className="px-2 py-0.5 rounded text-xs font-medium bg-green-500/10 text-green-400 border border-green-500/20">
                        Resolved
                      </span>
                    )}
                    <span className="text-xs text-zinc-500">
                      {TYPE_LABELS[issue.type] ?? issue.type}
                    </span>
                    {issue.line != null && (
                      <span className="text-xs text-zinc-600">
                        Line {issue.line}
                      </span>
                    )}
                  </div>
                  <h3
                    className={`font-medium text-zinc-200 ${isResolved ? "line-through" : ""}`}
                  >
                    {issue.title}
                  </h3>
                  <p className="text-sm text-zinc-400 mt-1">{issue.description}</p>
                  {issue.suggestion && (
                    <div className="mt-2.5 text-sm bg-zinc-800/50 rounded-lg p-3 text-zinc-300">
                      <span className="text-indigo-400 font-medium">
                        Suggestion:{" "}
                      </span>
                      {issue.suggestion}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
