import Link from "next/link";

const DOC_ENTRIES = [
  {
    href: "/docs/cursor-agent",
    title: "Cursor Agent",
    description: "Use Docula from Cursor chat via the MCP server — setup and configuration.",
  },
] as const;

export default function DocsIndexPage() {
  return (
    <div className="min-h-screen px-4 py-8 sm:px-6 lg:px-8 max-w-3xl mx-auto">
      <div className="mb-8">
        <Link
          href="/"
          className="text-zinc-400 hover:text-zinc-200 text-sm transition-colors"
        >
          ← Back to Scanner
        </Link>
      </div>

      <header className="mb-10">
        <h1 className="text-3xl font-bold tracking-tight">Documentation</h1>
        <p className="text-zinc-400 text-lg mt-1">
          Setup guides and reference for Docula.
        </p>
      </header>

      <ul className="space-y-4">
        {DOC_ENTRIES.map((entry) => (
          <li key={entry.href}>
            <Link
              href={entry.href}
              className="block bg-zinc-900 rounded-2xl border border-zinc-800 p-5 hover:border-zinc-700 hover:bg-zinc-800/50 transition-colors group"
            >
              <h2 className="text-lg font-semibold text-zinc-100 group-hover:text-white transition-colors">
                {entry.title}
              </h2>
              <p className="text-zinc-400 text-sm mt-1">
                {entry.description}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
