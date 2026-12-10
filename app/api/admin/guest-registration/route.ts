import { assertAdmin } from "@/lib/admin/auth";
import { registrationBody, registrationFailure, registrationResponse } from "@/lib/guest-registration/http";
import { listGroupIntakes, reviewGroupIntake } from "@/lib/guest-registration/intake";
import { createGuestRegistration, listGuestRegistrations, reviewGuestRegistration, revokeGuestRegistration, simulateGuestRegistration } from "@/lib/guest-registration/store";
import { object, RegistrationError, text } from "@/lib/guest-registration/validation";

export const runtime = "nodejs";

export async function GET(req: Request) {
  try {
    assertAdmin(req);
    if (new URL(req.url).searchParams.get("view") === "groups") {
      return registrationResponse({ groups: await listGroupIntakes() });
    }
    return registrationResponse({ registrations: await listGuestRegistrations() });
  } catch (error) { return registrationFailure(error); }
}

export async function POST(req: Request) {
  try {
    assertAdmin(req);
    const body = object(await registrationBody(req));
    if (body.action === "create") return registrationResponse({ registration: await createGuestRegistration(body) }, 201);
    const id = text(body.id, "el identificador del registro", 36, 36);
    if (body.action === "review") return registrationResponse(await reviewGuestRegistration(id));
    if (body.action === "reviewGroup") return registrationResponse(await reviewGroupIntake(id));
    if (body.action === "simulate") return registrationResponse(await simulateGuestRegistration(id));
    if (body.action === "revoke") return registrationResponse({ registration: await revokeGuestRegistration(id) });
    throw new RegistrationError("Selecciona una acción válida.");
  } catch (error) { return registrationFailure(error); }
}
