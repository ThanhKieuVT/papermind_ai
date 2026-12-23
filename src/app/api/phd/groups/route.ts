import { NextResponse, type NextRequest } from "next/server";
import { ApiError, toErrorBody } from "@/lib/api/errors";
import { openAlexOptionsFromEnv } from "@/lib/api/openalex";
import { findResearchGroups, groupsQuerySchema } from "@/lib/api/groups";

export const maxDuration = 25;

export async function GET(request: NextRequest) {
  try {
    const raw = Object.fromEntries([...request.nextUrl.searchParams.entries()].filter(([, v]) => v !== ""));
    const parsed = groupsQuerySchema.safeParse(raw);
    if (!parsed.success) throw new ApiError("invalid_input", parsed.error.issues[0]?.message ?? "Invalid request.");
    const result = await findResearchGroups(parsed.data.topic, parsed.data.country ?? null, openAlexOptionsFromEnv());
    return NextResponse.json(result, { headers: { "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800" } });
  } catch (error) {
    const { body, status } = toErrorBody(error);
    return NextResponse.json(body, { status });
  }
}
