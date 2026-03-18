import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const defaultDirectoryPath =
    process.env.DOCULA_DEFAULT_SCAN_PATH?.trim() || null;
  return NextResponse.json({ defaultDirectoryPath });
}
