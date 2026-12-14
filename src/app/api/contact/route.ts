import { z } from "zod";
import { CustomerFacingError } from "@/server/errors";
import { limitVisitor, sendForm } from "@/server/forms";
import { assertSameOrigin, errorResponse, jsonNoStore, readSmallJson } from "@/server/request-guard";

export const dynamic = "force-dynamic";

/* POST { name, email, subject, message, website? } → WordPress emails it to the store
   (T2 Forms → wp_mail → SMTP). `website` is a hidden honeypot: bots fill it, people don't. */

const input = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(100),
  subject: z.string().trim().max(100).default(""),
  message: z.string().trim().min(1).max(5000),
  website: z.string().max(200).optional(),
});

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    const parsed = input.safeParse(await readSmallJson(request, 8192));
    if (!parsed.success) throw new CustomerFacingError("Enter your name, a valid email and a message.", 400);
    if (parsed.data.website) return jsonNoStore({ ok: true });
    limitVisitor(request, "contact");
    const { name, email, subject, message } = parsed.data;
    await sendForm("contact", { name, email, subject, message });
    return jsonNoStore({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
