import { channels, colombiaDate, documents, guestProperties, reasons, type Channel, type Guest } from "./model";

export class RegistrationError extends Error {
  constructor(message: string, readonly status = 400) { super(message); }
}

export function object(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new RegistrationError("Revisa los datos enviados.");
  }
  return value as Record<string, unknown>;
}

export function text(value: unknown, label: string, min = 1, max = 100) {
  const normalized = typeof value === "string" ? value.trim().normalize("NFC") : "";
  if (normalized.length < min || normalized.length > max || /[\u0000-\u001F\u007F]/u.test(normalized)) {
    throw new RegistrationError(`Revisa ${label}.`);
  }
  return normalized;
}

function date(value: unknown, label: string) {
  const day = text(value, label, 10, 10);
  const parsed = new Date(`${day}T12:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(parsed.valueOf()) ||
      parsed.toISOString().slice(0, 10) !== day) {
    throw new RegistrationError(`Revisa ${label}.`);
  }
  return day;
}

export function bookingKey(input: Record<string, unknown>) {
  const property = guestProperties.find(item => item.slug === input.propertySlug);
  if (!property) throw new RegistrationError("Selecciona uno de los dos alojamientos.");
  if (typeof input.channel !== "string" || !Object.hasOwn(channels, input.channel)) {
    throw new RegistrationError("Selecciona el canal de reserva.");
  }
  const channel = input.channel as Channel;
  const code = text(input.code, "el código de reserva", 3, 64);
  if (!/^[a-z0-9_-]+$/i.test(code)) throw new RegistrationError("El código admite letras, números, guiones y guiones bajos.");
  return { property, channel, code };
}

export function bookingDetails(input: Record<string, unknown>, capacity: number) {
  const arrival = date(input.arrival, "la fecha de llegada");
  const departure = date(input.departure, "la fecha de salida");
  if (departure <= arrival || departure < colombiaDate()) {
    throw new RegistrationError("La salida debe ser posterior a la llegada y la reserva debe estar vigente.");
  }
  const expectedGuests = input.expectedGuests;
  const accommodationCop = input.accommodationCop;
  if (typeof expectedGuests !== "number" || !Number.isInteger(expectedGuests) || expectedGuests < 1 || expectedGuests > capacity) {
    throw new RegistrationError(`Indica entre 1 y ${capacity} huéspedes.`);
  }
  if (typeof accommodationCop !== "number" || !Number.isSafeInteger(accommodationCop) ||
      accommodationCop < 0 || accommodationCop > 999999999) {
    throw new RegistrationError("Indica el valor en pesos colombianos, sin decimales.");
  }
  return { arrival, departure, expectedGuests, accommodationCop };
}

export function validateGuests(value: unknown, booking: { arrival: string; departure: string; expectedGuests: number }) {
  const input = object(value);
  if (input.accepted !== true) throw new RegistrationError("Confirma que leíste el aviso de tratamiento de datos.");
  if (!Array.isArray(input.guests) || input.guests.length !== booking.expectedGuests) {
    throw new RegistrationError(`Completa los datos de los ${booking.expectedGuests} huéspedes.`);
  }
  const seen = new Set<string>();
  let primary: Guest | undefined;
  return input.guests.map((value, index): Guest => {
    const row = object(value);
    const label = index === 0 ? "del titular" : `del acompañante ${index}`;
    const type = text(row.documentType, `el tipo de documento ${label}`, 2, 3);
    if (!Object.hasOwn(documents, type)) throw new RegistrationError(`Selecciona el tipo de documento ${label}.`);
    const documentNumber = text(row.documentNumber, `el documento ${label}`, 3, 30).toUpperCase();
    if (!/^[A-Z0-9]+(?:-[A-Z0-9]+)*$/.test(documentNumber)) {
      throw new RegistrationError(`Escribe el documento ${label} sin espacios ni puntos.`);
    }
    const key = `${type}:${documentNumber.replaceAll("-", "")}`;
    if (seen.has(key)) throw new RegistrationError("Hay un documento repetido en el grupo.");
    seen.add(key);
    let details: Pick<Guest, "residence" | "origin" | "reason" | "arrival" | "departure">;
    if (primary && row.sameTrip === true) {
      const { residence, origin, reason, arrival, departure } = primary;
      details = { residence, origin, reason, arrival, departure };
    } else {
      const reason = reasons.find(item => item === row.reason);
      if (!reason) throw new RegistrationError(`Selecciona el motivo de viaje ${label}.`);
      const arrival = primary ? date(row.arrival, `la llegada ${label}`) : booking.arrival;
      const departure = primary ? date(row.departure, `la salida ${label}`) : booking.departure;
      if (arrival < booking.arrival || departure > booking.departure || departure <= arrival) {
        throw new RegistrationError(`Las fechas ${label} deben quedar dentro de la reserva.`);
      }
      details = { residence: text(row.residence, `la ciudad de residencia ${label}`),
        origin: text(row.origin, `la ciudad de procedencia ${label}`), reason, arrival, departure };
    }
    const guest: Guest = { names: text(row.names, `los nombres ${label}`),
      surnames: text(row.surnames, `los apellidos ${label}`),
      documentType: type as Guest["documentType"], documentNumber, ...details };
    if (index === 0) primary = guest;
    return guest;
  });
}
