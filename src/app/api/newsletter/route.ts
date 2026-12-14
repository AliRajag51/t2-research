import { z } from "zod";
import { CustomerFacingError } from "@/server/errors";
import { limitVisitor, sendForm } from "@/server/forms";
import { assertSameOrigin, errorResponse, jsonNoStore, readSmallJson } from "@/server/request-guard";

export const dynamic = "force-dynamic";

/* POST { email, consent: true, website? } → WordPress records the sign-up and emails the
   store (T2 Forms → wp_mail → SMTP). `website` is a hidden honeypot. */

const input = z.object({
  email: z.string().trim().email().max(100),
  consent: z.literal(true),
  website: z.string().max(200).optional(),
});

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const parsed = input.safeParse(await readSmallJson(request));
    if (!parsed.success) throw new CustomerFacingError("Enter a valid email address.", 400);
    if (parsed.data.website) return jsonNoStore({ ok: true });
    limitVisitor(request, "newsletter");
    await sendForm("newsletter", { email: parsed.data.email.toLowerCase() });
    return jsonNoStore({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
