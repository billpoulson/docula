import { runScan } from "@/lib/runScan";
import type { ScanConfig, ScanEvent } from "@/lib/types";

export const maxDuration = 120;

export async function POST(req: Request) {
  let config: ScanConfig;
  try {
    config = await req.json();
  } catch {
    return Response.json({ error: "Invalid request body" }, { status: 400 });
  }

  if (!config.directoryPath) {
    return Response.json(
      { error: "directoryPath is required" },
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
        await runScan(config, send);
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
