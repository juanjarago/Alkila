import { createHash, timingSafeEqual } from "node:crypto";
import { mailboxConfig, syncAirbnbMailbox } from "@/lib/airbnb-mail/graph";
import { registrationResponse } from "@/lib/guest-registration/http";

export const runtime = "nodejs";

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || secret.length < 16) return registrationResponse({ error: "Importación de Airbnb desactivada." }, 503);

  const digest = (text: string) => createHash("sha256").update(text).digest();
  if (!timingSafeEqual(digest(req.headers.get("authorization") ?? ""), digest(`Bearer ${secret}`))) {
    return registrationResponse({ error: "No autorizado." }, 401);
  }

  const config = mailboxConfig();
  if (!config) return registrationResponse({ error: "Microsoft Graph no está configurado para Reservas Alkila." }, 503);

  try {
    const result = await syncAirbnbMailbox(config);
    return registrationResponse(result, result.scanComplete ? 200 : 503);
  } catch {
    return registrationResponse({ error: "No se pudo completar la lectura del buzón.", traRequests: 0 }, 503);
  }
}
