import { registrationBody, registrationFailure, registrationResponse } from "@/lib/guest-registration/http";
import { receiveGroup } from "@/lib/guest-registration/intake";
import { RegistrationError } from "@/lib/guest-registration/validation";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    if (req.headers.get("origin") !== new URL(req.url).origin) {
      throw new RegistrationError("Abre el formulario directamente en Alkila.", 403);
    }
    if (req.headers.get("content-type")?.split(";")[0].trim() !== "application/json") {
      throw new RegistrationError("Formato de solicitud no admitido.", 415);
    }
    const result = await receiveGroup(await registrationBody(req), req.headers.get("x-forwarded-for"));
    return registrationResponse(result);
  } catch (error) { return registrationFailure(error); }
}
