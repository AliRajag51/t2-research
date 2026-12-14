import "server-only";

import { z } from "zod";
import { CustomerFacingError } from "@/server/errors";
import { allowRequest } from "@/server/request-guard";
import { BridgeError, bridgeRequest } from "@/server/wordpress/bridge";

/* Contact and newsletter forms: the storefront validates and rate-limits, then
   WordPress (T2 Forms plugin, `t2/v1`) sends the email with wp_mail, so the
   site's SMTP plugin (FluentSMTP) delivers it. The bridge key never reaches the
   browser; a mail send is never retried automatically. */

const sent = z.object({ ok: z.literal(true) });

/* wp_mail waits for the SMTP server; the first send of a connection can take several
   seconds. A short timeout would report failure for a message that was in fact sent
   (and invite a duplicate), so form calls get a longer one. */
const FORM_TIMEOUT_MS = 15_000;

export function visitorKey(request: Request) {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip") || "local";
}

export function limitVisitor(request: Request, form: "contact" | "newsletter") {
  if (!allowRequest(`${form}:${visitorKey(request)}`, 5, 10 * 60 * 1000)) {
    throw new CustomerFacingError("Too many messages from this connection. Please wait a few minutes and try again.", 429);
  }
}

export async function sendForm(route: "contact" | "newsletter", body: Record<string, string>) {
  try {
    await bridgeRequest(route, body, (value) => sent.parse(value), "t2/v1", FORM_TIMEOUT_MS);
  } catch (error) {
    if (error instanceof BridgeError && error.status === 400) throw new CustomerFacingError(error.message, 400);
    throw new CustomerFacingError("Your message could not be sent right now. Please try again shortly.", 503);
  }
}
