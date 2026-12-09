import { createHmac, timingSafeEqual } from "node:crypto";
import { getReservationByReference, supabaseRequest } from "../booking/store";
import { colombiaDate, guestProperties, type AdminRegistration, type Channel, type Guest, type PublicRegistration } from "./model";
import { bookingDetails, bookingKey, object, RegistrationError, validateGuests } from "./validation";
import { simulateTra } from "./simulation";

type Registration = {
  id: string;
  property_slug: string;
  rnt: number;
  channel: Channel;
  reservation_code: string;
  arrival: string;
  departure: string;
  expected_guests: number;
  accommodation_cop: number;
  submitted_at: string | null;
  simulated_at: string | null;
  revoked_at: string | null;
  guests?: Guest[] | null;
};

const table = "guest_registrations";
const columns = "id,property_slug,rnt,channel,reservation_code,arrival,departure,expected_guests,accommodation_cop,submitted_at,simulated_at,revoked_at";
const uuidPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

function signature(id: string) {
  const secret = process.env.ADMIN_TOKEN;
  if (!secret) throw new Error("Configuración del registro no disponible.");
  return createHmac("sha256", secret).update(`alkila-guest-registration:v1:${id}`).digest();
}

function tokenId(token: unknown) {
  const match = typeof token === "string" && /^([a-f0-9-]{36})\.([A-Za-z0-9_-]{43})$/.exec(token);
  if (!match || !uuidPattern.test(match[1])) throw new RegistrationError("Este enlace de registro no es válido.", 404);
  const supplied = Buffer.from(match[2], "base64url");
  if (supplied.length !== 32 || supplied.toString("base64url") !== match[2] ||
      !timingSafeEqual(supplied, signature(match[1]))) {
    throw new RegistrationError("Este enlace de registro no es válido.", 404);
  }
  return match[1];
}

function publicView(row: Registration): PublicRegistration {
  const property = guestProperties.find(item => item.slug === row.property_slug);
  if (!property) throw new Error("Alojamiento desconocido.");
  return { propertyName: property.name, arrival: row.arrival, departure: row.departure,
    expectedGuests: row.expected_guests, complete: !!row.submitted_at };
}

function adminView(row: Registration): AdminRegistration {
  return { ...publicView(row), id: row.id, channel: row.channel, code: row.reservation_code,
    rnt: row.rnt, accommodationCop: row.accommodation_cop, submittedAt: row.submitted_at,
    simulatedAt: row.simulated_at, revokedAt: row.revoked_at,
    sharePath: row.revoked_at || row.departure < colombiaDate() ? null :
      `/huespedes/registro#${row.id}.${signature(row.id).toString("base64url")}` };
}

async function find(id: string, withGuests = false) {
  if (!uuidPattern.test(id)) throw new RegistrationError("Registro no encontrado.", 404);
  const rows = await supabaseRequest<Registration[]>(`${table}?select=${columns}${withGuests ? ",guests" : ""}&id=eq.${id}&limit=1`);
  if (!rows[0]) throw new RegistrationError("Registro no encontrado.", 404);
  return rows[0];
}

async function findActive(token: unknown) {
  const row = await find(tokenId(token));
  if (row.revoked_at || row.departure < colombiaDate()) {
    throw new RegistrationError("Este enlace ya no está disponible. Comunícate con el anfitrión.", 410);
  }
  if (row.channel === "alkila") {
    const reservation = await getReservationByReference(row.reservation_code);
    if (!reservation || reservation.status !== "paid" || reservation.propertySlug !== row.property_slug ||
        reservation.from !== row.arrival || reservation.to !== row.departure || reservation.guests !== row.expected_guests) {
      throw new RegistrationError("La reserva cambió. Comunícate con el anfitrión para actualizar el registro.", 409);
    }
  }
  return row;
}

export async function listGuestRegistrations() {
  const rows = await supabaseRequest<Registration[]>(`${table}?select=${columns}&order=created_at.desc&limit=100`);
  return rows.map(adminView);
}

export async function createGuestRegistration(value: unknown) {
  const input = object(value);
  const { property, channel, code } = bookingKey(input);
  let details: Record<string, unknown> = input;
  if (channel === "alkila") {
    const reservation = await getReservationByReference(code);
    if (!reservation || reservation.propertySlug !== property.slug || reservation.status !== "paid") {
      throw new RegistrationError("No se encontró una reserva pagada de Alkila para esta propiedad.", 404);
    }
    details = { ...input, arrival: reservation.from, departure: reservation.to, expectedGuests: reservation.guests };
  }
  const valid = bookingDetails(details, property.capacity);
  const booking = { property_slug: property.slug, rnt: property.rnt, channel,
    reservation_code: channel === "alkila" ? code : code.toUpperCase(), arrival: valid.arrival,
    departure: valid.departure, expected_guests: valid.expectedGuests, accommodation_cop: valid.accommodationCop };
  const rows = await supabaseRequest<Registration[]>(
    `${table}?select=${columns}&on_conflict=property_slug,channel,reservation_code`, {
      method: "POST", headers: { Prefer: "return=representation,resolution=ignore-duplicates" },
      body: JSON.stringify(booking),
    });
  if (rows[0]) return adminView(rows[0]);
  const existing = await supabaseRequest<Registration[]>(
    `${table}?select=${columns}&property_slug=eq.${property.slug}&channel=eq.${channel}&reservation_code=eq.${encodeURIComponent(booking.reservation_code)}&limit=1`);
  if (existing[0] && !existing[0].revoked_at &&
      Object.entries(booking).every(([key, field]) => existing[0][key as keyof Registration] === field)) {
    return adminView(existing[0]);
  }
  throw new RegistrationError("Ya hay un registro con ese código para esta casa y canal.", 409);
}

export async function readGuestRegistration(token: unknown) {
  return publicView(await findActive(token));
}

export async function submitGuests(token: unknown, body: unknown) {
  const row = await findActive(token);
  if (row.submitted_at) return publicView(row);
  const guests = validateGuests(body, { ...publicView(row) });
  const updated = await supabaseRequest<Registration[]>(
    `${table}?id=eq.${row.id}&submitted_at=is.null&revoked_at=is.null&select=${columns}`, {
      method: "PATCH", body: JSON.stringify({ guests, submitted_at: new Date().toISOString() }),
    });
  if (updated.length) return publicView(updated[0]);
  return publicView(await findActive(token));
}

export async function reviewGuestRegistration(id: string) {
  const row = await find(id, true);
  return { registration: adminView(row), guests: row.guests ?? [] };
}

export async function revokeGuestRegistration(id: string) {
  const row = await find(id);
  if (row.revoked_at) return adminView(row);
  const rows = await supabaseRequest<Registration[]>(`${table}?id=eq.${row.id}&revoked_at=is.null&select=${columns}`,
    { method: "PATCH", body: JSON.stringify({ revoked_at: new Date().toISOString() }) });
  return adminView(rows[0] ?? await find(id));
}

export async function simulateGuestRegistration(id: string) {
  const row = await find(id, true);
  if (!row.guests || row.revoked_at) throw new RegistrationError("El registro debe estar completo y activo.", 409);
  if (row.channel === "alkila") {
    const reservation = await getReservationByReference(row.reservation_code);
    if (!reservation || reservation.status !== "paid" || reservation.propertySlug !== row.property_slug ||
        reservation.from !== row.arrival || reservation.to !== row.departure || reservation.guests !== row.expected_guests) {
      throw new RegistrationError("La reserva cambió. Revisa sus datos antes de simular.", 409);
    }
  }
  const result = simulateTra({ rnt: row.rnt, propertyName: publicView(row).propertyName,
    amount: row.accommodation_cop, guests: row.guests, expectedGuests: row.expected_guests });
  if (!row.simulated_at) {
    const rows = await supabaseRequest<Registration[]>(
      `${table}?id=eq.${id}&revoked_at=is.null&simulated_at=is.null&select=${columns}`,
      { method: "PATCH", body: JSON.stringify({ simulated_at: new Date().toISOString() }) });
    const current = rows[0] ?? await find(id);
    if (current.revoked_at) throw new RegistrationError("El enlace fue desactivado.", 409);
    return { registration: adminView(current), result };
  }
  return { registration: adminView(row), result };
}
