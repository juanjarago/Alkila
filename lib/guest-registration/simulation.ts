import type { Guest, SimulationResult } from "./model";
import { RegistrationError } from "./validation";

function simulatedIdentity(guest: Guest) {
  return {
    tipo_identificacion: guest.documentType, numero_identificacion: guest.documentNumber,
    nombres: guest.names, apellidos: guest.surnames, cuidad_residencia: guest.residence,
    cuidad_procedencia: guest.origin, motivo: guest.reason, check_in: guest.arrival, check_out: guest.departure,
  };
}

// An in-process stand-in for the primary and companion endpoints. There is
// deliberately no HTTP transport, credential, or production mode in this flow.
export function simulateTra(input: { rnt: number; propertyName: string; amount: number; guests: Guest[]; expectedGuests: number }): SimulationResult {
  const [primary, ...companions] = input.guests;
  if (!primary || input.guests.length !== input.expectedGuests) {
    throw new RegistrationError("Faltan huéspedes para completar la simulación.", 409);
  }

  const primaryPayload = { ...simulatedIdentity(primary), numero_habitacion: "Casa completa",
    numero_acompanantes: companions.length, tipo_acomodacion: "Casa", costo: String(input.amount),
    nombre_establecimiento: input.propertyName, rnt_establecimiento: input.rnt };

  if (!Object.values(primaryPayload).every(value => value !== "" && value !== null && value !== undefined)) {
    throw new RegistrationError("Al registro del titular le faltan datos.", 409);
  }
  const primaryReceipt = { code: "SIMULACION-TITULAR", companionsExpected: primaryPayload.numero_acompanantes };
  const companionPayloads = companions.map(guest => ({ ...simulatedIdentity(guest), padre: primaryReceipt.code }));
  const accepted = companionPayloads.filter(payload => payload.padre === primaryReceipt.code &&
    Object.values(payload).every(value => value !== "" && value !== null && value !== undefined));
  if (accepted.length !== primaryReceipt.companionsExpected) {
    throw new RegistrationError("Hay datos incompletos en uno o más acompañantes.", 409);
  }

  return { rnt: input.rnt, primary: 1, companions: accepted.length, requestsSent: 0 };
}
