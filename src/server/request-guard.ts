import "server-only";

import { env } from "@/env";
import { CustomerFacingError } from "@/server/errors";

/**
 * Rejects cross-site requests to state-changing endpoints (CSRF defence on top of
 * SameSite=Lax cookies): the Origin must be this site, or, without Origin, the
 * browser must say the request is same-origin.
 */
export function assertSameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  if (origin) {
    const allowed = new Set([new URL(request.url).origin, new URL(env.SITE_URL).origin]);
    if (allowed.has(origin)) return;
    throw new CustomerFacingError("Request blocked.", 403);
  }
  if (request.headers.get("sec-fetch-site") === "same-origin") return;
  throw new CustomerFacingError("Request blocked.", 403);
}

/** Reads a small JSON body (≤ 4 KB); anything else is a 400. */
export async function readSmallJson(request: Request, maxBytes = 4096): Promise<unknown> {
  const type = request.headers.get("content-type") ?? "";
  if (!type.toLowerCase().startsWith("application/json")) {
    throw new CustomerFacingError("Expected JSON.", 415);
  }
  const text = await request.text();
  if (text.length > maxBytes) throw new CustomerFacingError("Request too large.", 413);
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new CustomerFacingError("Invalid JSON.", 400);
  }
}

const NO_STORE = { "Cache-Control": "private, no-store" };

export function jsonNoStore(body: unknown, status = 200) {
  return Response.json(body, { status, headers: NO_STORE });
}

/** Turns thrown errors into safe JSON: customer-facing messages pass, everything else is generic. */
export function errorResponse(error: unknown) {
  if (error instanceof CustomerFacingError) {
    return jsonNoStore({ ok: false, error: error.message }, error.status);
  }
  console.error("[api] unexpected error", error instanceof Error ? error.name : "unknown");
  return jsonNoStore({ ok: false, error: "Something went wrong. Please try again." }, 500);
}

/* Small in-memory rate limiter (per server instance; best effort, bounded). */
const buckets = new Map<string, { count: number; resetAt: number }>();

/** True if this key may make another request in the current window. */
export function allowRequest(key: string, limit: number, windowMs: number, now = Date.now()): boolean {
  if (buckets.size > 5000) {
    for (const [k, bucket] of buckets) if (bucket.resetAt <= now) buckets.delete(k);
    if (buckets.size > 5000) buckets.clear();
  }
  const bucket = buckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  bucket.count += 1;
  return bucket.count <= limit;
}
