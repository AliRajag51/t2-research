import "server-only";

import { env } from "@/env";
import { internalHost } from "@/lib/wp-urls";

/* Anonymous WooCommerce Store API reads (`wc/store/v1`). Phase 3 foundation;
   the catalogue repository (Phase 4) and the cart (Phase 5) build on it.

   Load rules (docs/PERFORMANCE_OPTIMIZATION.md): a timeout on every read, at
   most ONE retry and only for 429/503 (busy), honouring Retry-After up to 3 s.
   5xx and network failures are never retried in a loop. Mutations do not use
   this helper. */

export class StoreApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "StoreApiError";
  }
}

export function storeConfigured() {
  return Boolean(env.WOOCOMMERCE_URL);
}

export function storeUrl(route: string, query: Record<string, string | number> = {}) {
  if (!env.WOOCOMMERCE_URL) throw new StoreApiError("The store is not connected yet.", 503);
  const base = env.WOOCOMMERCE_URL.endsWith("/") ? env.WOOCOMMERCE_URL : `${env.WOOCOMMERCE_URL}/`;
  const url = new URL(`wp-json/wc/store/v1/${route.replace(/^\//, "")}`, base);
  if (url.protocol !== "https:" && !internalHost(url.hostname)) {
    throw new StoreApiError("The store requires an HTTPS WordPress endpoint.", 500);
  }
  for (const [key, value] of Object.entries(query)) url.searchParams.set(key, String(value));
  return url;
}

const MAX_RETRY_AFTER_MS = 3000;

async function once(url: URL, init: RequestInit) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), env.WOOCOMMERCE_API_TIMEOUT_MS);
  try {
    return await fetch(url, { ...init, headers: { accept: "application/json" }, redirect: "error", signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

/** One Store API GET, returning the parsed JSON and the response headers. */
export async function storeGet(
  route: string,
  query: Record<string, string | number> = {},
  init: RequestInit = { cache: "no-store" },
): Promise<{ data: unknown; headers: Headers }> {
  const url = storeUrl(route, query);
  let response: Response;
  try {
    response = await once(url, init);
    if (response.status === 429 || response.status === 503) {
      const retryAfter = Number(response.headers.get("retry-after"));
      const wait = Number.isFinite(retryAfter) && retryAfter > 0 ? Math.min(retryAfter * 1000, MAX_RETRY_AFTER_MS) : 1000;
      await new Promise((resolve) => setTimeout(resolve, wait));
      response = await once(url, init);
    }
  } catch (error) {
    throw new StoreApiError(
      error instanceof Error && error.name === "AbortError" ? "The store timed out." : "The store could not be reached.",
      503,
    );
  }
  if (!response.ok) throw new StoreApiError(`The store answered ${response.status}.`, response.status);
  try {
    return { data: (await response.json()) as unknown, headers: response.headers };
  } catch {
    throw new StoreApiError("The store returned an unreadable response.", 502);
  }
}
