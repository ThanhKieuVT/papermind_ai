import { NextResponse } from "next/server";
import { FX_UPSTREAM, parseUpstream } from "@/lib/fx/rates";

export const maxDuration = 15;

/** Reference exchange rates (USD base), cached on the server for 6 hours. Only public data passes through here. */
export async function GET() {
  try {
    const res = await fetch(FX_UPSTREAM, { next: { revalidate: 21_600 }, signal: AbortSignal.timeout(8000), headers: { Accept: "application/json" } });
    if (!res.ok) throw new Error(`upstream ${res.status}`);
    const snapshot = parseUpstream(await res.json());
    return NextResponse.json(snapshot, { headers: { "Cache-Control": "public, s-maxage=21600, stale-while-revalidate=86400" } });
  } catch {
    return NextResponse.json(
      { error: { code: "upstream_error", message: "Exchange rates are unavailable right now. You can enter your own rate." } },
      { status: 502, headers: { "Cache-Control": "no-store" } },
    );
  }
}
