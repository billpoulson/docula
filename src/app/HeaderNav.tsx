"use client";

import Link from "next/link";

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

export function HeaderNav() {
  function openConfig() {
    if (typeof document !== "undefined") {
      document.dispatchEvent(new CustomEvent("open-docula-config"));
    }
  }

  return (
    <nav className="px-4 py-3 sm:px-6 lg:px-8 max-w-5xl mx-auto flex items-center gap-6">
      <Link
        href="/"
        className="text-zinc-100 font-semibold hover:text-white transition-colors"
      >
        Docula
      </Link>
      <Link
        href="/docs"
        className="text-zinc-400 hover:text-zinc-200 text-sm transition-colors"
      >
        Docs
      </Link>
      <button
        type="button"
        onClick={openConfig}
        className="ml-auto p-2 rounded-lg text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 transition-colors cursor-pointer"
        title="Configuration"
        aria-label="Configuration"
      >
        <IconCog className="w-5 h-5" />
      </button>
    </nav>
  );
}
