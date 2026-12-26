import { NextResponse } from "next/server";
export { verifySameOrigin } from "@/lib/csrf";

export const PRIVATE_CACHE_HEADERS = {
  "Cache-Control": "private, no-store, no-cache, must-revalidate",
  Pragma: "no-cache",
  Vary: "Cookie, x-emphss-student-token",
} as const;

export function privateJson(
  data: unknown,
  init?: { status?: number; headers?: Record<string, string> }
) {
  return NextResponse.json(data, {
    status: init?.status ?? 200,
    headers: {
      ...PRIVATE_CACHE_HEADERS,
      ...(init?.headers ?? {}),
    },
  });
}
