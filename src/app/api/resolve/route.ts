import { runCursorAgentResolve } from "@/lib/cursorAgent";
import type { DocumentIssue, ScanEvent } from "@/lib/types";

export const maxDuration = 300;

type ResolveBody = {
  directoryPath: string;
  cursorAgentCommand?: string;
  issues: DocumentIssue[];
};

export async function POST(req: Request) {
  let body: ResolveBody;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid request body" }, { status: 400 });
  }

  const { directoryPath, cursorAgentCommand, issues } = body;

  if (!directoryPath || typeof directoryPath !== "string") {
    return Response.json(
      { error: "directoryPath is required" },
      { status: 400 }
    );
  }

  if (!Array.isArray(issues) || issues.length === 0) {
    return Response.json(
      { error: "issues must be a non-empty array" },
      { status: 400 }
    );
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      const send = (event: ScanEvent) => {
        controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
      };

      (async () => {
        await runCursorAgentResolve(
          { directoryPath, cursorAgentCommand },
          issues,
          send
        );
        controller.close();
      })();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
