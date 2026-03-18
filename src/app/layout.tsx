import type { Metadata } from "next";
import { HeaderNav } from "./HeaderNav";
import "./globals.css";

export const metadata: Metadata = {
  title: "Docula — Documentation Health Scanner",
  description: "AI-powered documentation staleness detection",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="bg-zinc-950 text-zinc-100 antialiased min-h-screen">
        <header className="border-b border-zinc-800 bg-zinc-900/50 sticky top-0 z-40">
          <HeaderNav />
        </header>
        {children}
      </body>
    </html>
  );
}
