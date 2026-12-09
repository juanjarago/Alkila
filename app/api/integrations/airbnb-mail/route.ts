import { createHash, timingSafeEqual } from "node:crypto";
import { saveAirbnbNotice } from "@/lib/airbnb-mail/store";
import { processAirbnbMail } from "@/lib/airbnb-mail/parse";
import { registrationBody, registrationFailure, registrationResponse } from "@/lib/guest-registration/http";
import { RegistrationError } from "@/lib/guest-registration/validation";

export const runtime = "nodejs";

export async function POST(req: Request) {
  const secret = process.env.AIRBNB_INBOUND_SECRET;
  if (!secret || secret.length < 32) return registrationResponse({ error: "Recepción de Airbnb desactivada." }, 503);

  const supplied = req.headers.get("authorization") ?? "";
  const hash = (value: string) => createHash("sha256").update(value).digest();
  if (!timingSafeEqual(hash(supplied), hash(`Bearer ${secret}`))) {
    return registrationResponse({ error: "No autorizado." }, 401);
  }
  try {
    // Only accepted by a credentialed mailbox integration. The full message is
    // discarded after extraction. This route has no TRA transport.
    const result = processAirbnbMail(await registrationBody(req, 160000));
    if (!result) return registrationResponse({ status: "ignored", traRequests: 0 });
    const status = await saveAirbnbNotice(result);
    return registrationResponse({ status, kind: result.kind, traRequests: 0 }, 202);
  } catch (error) {
    if (error instanceof RegistrationError) return registrationFailure(error);
    return registrationResponse({ error: "No se pudo guardar el aviso de Airbnb." }, 503);
  }
}
