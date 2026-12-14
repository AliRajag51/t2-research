import "server-only";

import { z } from "zod";
import { env } from "@/env";
import { internalHost } from "@/lib/wp-urls";
import { CustomerFacingError } from "@/server/errors";

/* Transport for NVM Headless Core (`nvm/v1`) on this project's WordPress.

   Ported from the reference storefront without its telemetry hooks. Every
   route is POST and gated on the `x-nvm-bridge-key` header, so the key never
   leaves the server and no bridge call can be made from a browser. The bridge
   is the only adapter allowed to hold a customer session.

   Load rules: one request per call, a timeout on every call, never retried
   here (mutations must not be replayed; callers decide). */

export class BridgeError extends CustomerFacingError {
  constructor(
    message: string,
    status: number,
    readonly code: string,
  ) {
    super(message, status);
    this.name = "BridgeError";
  }
}

const bridgeError = z.object({
  code: z.string(),
  message: z.string(),
  data: z.object({ status: z.number().int().optional() }).passthrough().optional(),
});

export type BridgeConfig = { baseUrl: string; key: string; timeoutMs: number };

export function bridgeConfig(): BridgeConfig | null {
  if (!env.WOOCOMMERCE_URL || !env.NVM_BRIDGE_KEY) return null;
  return { baseUrl: env.WOOCOMMERCE_URL, key: env.NVM_BRIDGE_KEY, timeoutMs: env.WOOCOMMERCE_API_TIMEOUT_MS };
}

/** Whether customer accounts can be served at all. Drives the UI's empty state. */
export function accountsConfigured() {
  return bridgeConfig() !== null;
}

/** REST namespaces the bridge key is accepted on: Core's, and this project's T2 Forms plugin. */
export type BridgeNamespace = "nvm/v1" | "t2/v1";

function bridgeUrl(baseUrl: string, route: string, namespace: BridgeNamespace) {
  const base = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
  const url = new URL(`wp-json/${namespace}/${route.replace(/^\//, "")}`, base);
  /* Credentials travel over plain HTTP only to a host that cannot be on the
     public internet (loopback, or a single-label Docker service name). */
  if (url.protocol !== "https:" && !internalHost(url.hostname)) {
    throw new BridgeError("Accounts require an HTTPS WordPress endpoint.", 500, "nvm_insecure_endpoint");
  }
  return url;
}

/**
 * One bridge call. The bridge's own error messages are written for customers,
 * so a WP_Error body is surfaced verbatim; transport failures are replaced by
 * generic sentences so the upstream host never leaks into the browser.
 */
export async function bridgeRequest<T>(
  route: string,
  body: Record<string, unknown>,
  parse: (value: unknown) => T,
  namespace: BridgeNamespace = "nvm/v1",
  /** Override for slow calls (sending email over SMTP); defaults to WOOCOMMERCE_API_TIMEOUT_MS. */
  timeoutMs?: number,
): Promise<T> {
  const config = bridgeConfig();
  if (!config) {
    throw new BridgeError("Customer accounts are not connected yet.", 503, "nvm_not_configured");
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs ?? config.timeoutMs);
  let response: Response;
  let text: string;
  try {
    response = await fetch(bridgeUrl(config.baseUrl, route, namespace), {
      method: "POST",
      headers: {
        "content-type": "application/json",
        accept: "application/json",
        "x-nvm-bridge-key": config.key,
      },
      body: JSON.stringify(body),
      cache: "no-store",
      redirect: "error",
      signal: controller.signal,
    });
    text = await response.text();
  } catch (error) {
    if (error instanceof BridgeError) throw error;
    throw new BridgeError(
      error instanceof Error && error.name === "AbortError"
        ? "Your account service timed out. Please try again."
        : "Your account service could not be reached. Please try again shortly.",
      503,
      "nvm_unreachable",
    );
  } finally {
    clearTimeout(timer);
  }

  let payload: unknown = null;
  if (text) {
    try {
      payload = JSON.parse(text) as unknown;
    } catch {
      throw new BridgeError("Your account service returned an unreadable response.", 502, "nvm_bad_json");
    }
  }

  if (!response.ok) {
    const parsed = bridgeError.safeParse(payload);
    throw new BridgeError(
      parsed.success ? parsed.data.message : "That request could not be completed.",
      parsed.success ? (parsed.data.data?.status ?? response.status) : response.status,
      parsed.success ? parsed.data.code : "nvm_error",
    );
  }

  try {
    return parse(payload);
  } catch {
    throw new BridgeError("Your account service returned an unexpected response.", 502, "nvm_bad_shape");
  }
}
