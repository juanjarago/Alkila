import { NextResponse } from "next/server";
import { AdminAuthError } from "../admin/auth";
import { RegistrationError } from "./validation";

export function registrationResponse(data: unknown, status = 200) {
  return NextResponse.json(data, { status, headers: {
    "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer", "X-Robots-Tag": "noindex, nofollow",
  } });
}

export async function registrationBody(req: Request) {
  const limit = 32768;
  if (Number(req.headers.get("content-length")) > limit) throw new RegistrationError("La solicitud es demasiado grande.", 413);
  const reader = req.body?.getReader();
  if (!reader) throw new RegistrationError("No se recibieron datos.");
  const decoder = new TextDecoder();
  let length = 0;
  let serialized = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > limit) {
        await reader.cancel();
        throw new RegistrationError("La solicitud es demasiado grande.", 413);
      }
      serialized += decoder.decode(value, { stream: true });
    }
  } finally {
    reader.releaseLock();
  }
  try { return JSON.parse(serialized + decoder.decode()) as unknown; }
  catch { throw new RegistrationError("No se pudieron leer los datos enviados."); }
}

export function registrationFailure(error: unknown) {
  if (error instanceof RegistrationError) return registrationResponse({ error: error.message }, error.status);
  if (error instanceof AdminAuthError) return registrationResponse({ error: "Acceso de administración requerido." }, 401);
  return registrationResponse({ error: "El registro no está disponible en este momento. Intenta más tarde." }, 503);
}
