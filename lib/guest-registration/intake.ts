import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { supabaseRequest } from "../booking/store";
import { guestProperties, type GroupIntake, type Guest } from "./model";
import { bookingDetails, object, RegistrationError, text, validateGuests } from "./validation";

type IntakeRow = {
  id: string;
  property_slug: string;
  reservation_code: string | null;
  arrival: string;
  departure: string;
  guest_count: number;
  received_at: string;
  guests?: Guest[];
};

const table = "guest_group_intakes";
const columns = "id,property_slug,reservation_code,arrival,departure,guest_count,received_at";

function digest(scope: string, fields: string[]) {
  const secret = process.env.ADMIN_TOKEN;
  if (!secret) throw new Error("Configuración del registro no disponible.");
  return createHmac("sha256", secret).update(JSON.stringify([scope, ...fields])).digest("hex");
}

export async function receiveGroup(value: unknown, sourceAddress: string | null) {
  const input = object(value);
  const property = guestProperties.find(item => item.slug === input.propertySlug);
  if (!property) throw new RegistrationError("Selecciona el alojamiento de tu reserva.");
  const booking = bookingDetails({ ...input, accommodationCop: 0 }, property.capacity);
  const code = input.code === undefined || input.code === "" || (typeof input.code === "string" && !input.code.trim())
    ? null : text(input.code, "el código de reserva", 3, 64).toUpperCase();
  if (code && !/^[A-Z0-9_-]+$/.test(code)) throw new RegistrationError("El código admite letras, números, guiones y guiones bajos.");
  const guests = validateGuests(input, booking);
  const primary = guests[0];
  const groupKey = digest("alkila-group-intake:v1", [
    property.slug, booking.arrival, booking.departure, primary.documentType, primary.documentNumber.replaceAll("-", ""),
  ]);
  const ip = sourceAddress?.trim() ?? "";
  const result = await supabaseRequest<string>("rpc/save_guest_group", {
    method: "POST",
    body: JSON.stringify({
      request_source: digest("alkila-group-source:v1", [isIP(ip) ? ip : "unknown"]),
      public_payload: {
        group_key: groupKey, property_slug: property.slug, rnt: property.rnt, reservation_code: code,
        arrival: booking.arrival, departure: booking.departure, guest_count: guests.length, guests,
      },
    }),
  });
  if (result === "rate_limited") throw new RegistrationError("Se alcanzó el límite de envíos. Intenta más tarde o contacta al anfitrión.", 429);
  if (result === "conflict") throw new RegistrationError("Para actualizar el registro de esta estadía, comunícate con el anfitrión por el canal de la reserva.", 409);
  if (result !== "saved") throw new Error("No se pudo confirmar el guardado.");
  return { saved: true, propertyName: property.name, guestCount: guests.length };
}

function intakeView(row: IntakeRow): GroupIntake {
  const property = guestProperties.find(item => item.slug === row.property_slug);
  if (!property) throw new Error("Alojamiento desconocido.");
  return { id: row.id, propertyName: property.name, rnt: property.rnt, code: row.reservation_code,
    arrival: row.arrival, departure: row.departure, guestCount: row.guest_count, receivedAt: row.received_at };
}

export async function listGroupIntakes() {
  const rows = await supabaseRequest<IntakeRow[]>(`${table}?select=${columns}&order=received_at.desc&limit=100`);
  return rows.map(intakeView);
}

export async function reviewGroupIntake(id: string) {
  if (!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(id)) {
    throw new RegistrationError("Registro no encontrado.", 404);
  }
  const [row] = await supabaseRequest<IntakeRow[]>(`${table}?select=${columns},guests&id=eq.${id}&limit=1`);
  if (!row) throw new RegistrationError("Registro no encontrado.", 404);
  return { registration: intakeView(row), guests: row.guests ?? [] };
}
