import { registrationBody, registrationFailure, registrationResponse } from "@/lib/guest-registration/http";
import { readGuestRegistration, submitGuests } from "@/lib/guest-registration/store";
import { object, RegistrationError } from "@/lib/guest-registration/validation";

export const runtime = "nodejs";

export async function POST(req: Request) {
  try {
    const body = object(await registrationBody(req));
    if (body.action === "read") return registrationResponse({ registration: await readGuestRegistration(body.token) });
    if (body.action === "submit") return registrationResponse({ registration: await submitGuests(body.token, body) });
    throw new RegistrationError("Selecciona una acción válida.");
  } catch (error) { return registrationFailure(error); }
}
