import { guestProperties } from "../guest-registration/model";

type EventType = "confirmed" | "updated" | "cancelled";
export const airbnbMailbox = "reservas@alkila.co";
const sender = "automated@airbnb.com";

const listings = [
  { id: "32492341", slug: guestProperties[0].slug, titles: ["Los Cucús", "Descanso total en el mejor clima de Colombia"] },
  { id: "1141337700316872045", slug: guestProperties[1].slug, titles: ["Los Cucús 2", "Casa con piscina rodeada de verde en Anapoima"] },
];

const patterns: Array<[EventType, RegExp]> = [
  ["confirmed", /^reservaci[oó]n confirmada(?:\s|:|$)/i],
  ["updated", /^reservaci[oó]n actualizada(?:\s|:|$)/i],
  ["cancelled", /^cancelada:\s*reservaci[oó]n(?:\s|$)/i],
];

export type ProcessedAirbnbMail = {
  kind: EventType;
  messageId: string;
  receivedAt: string;
  propertySlug: string | null;
  confirmationCode: string | null;
  arrival: string | null;
  departure: string | null;
  guests: number | null;
  nightlySubtotalCop: number | null;
  status: "parsed" | "review";
  reasons: string[];
};

function record(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function inboxAddress(value: unknown) {
  if (typeof value !== "string") return "";
  const address = value.match(/<([^<>]+)>\s*$/)?.[1] ?? value;
  return address.trim().toLowerCase();
}

function clean(value: string) {
  return value.normalize("NFC").replace(/[\u034f\u200b-\u200f\u2060\ufeff]/gu, "")
    .replace(/[\u00a0\u2007\u202f]/gu, " ").replace(/\r\n/g, "\n");
}

function identifyListing(text: string) {
  const listingIds = [...text.matchAll(/https:\/\/(?:[a-z-]+\.)?airbnb\.com(?:\.co)?\/rooms\/(\d+)\b/gi)]
    .map(match => match[1]);
  if (listingIds.length) {
    const matched = listings.filter(item => listingIds.includes(item.id));
    return matched.length === 1 && listingIds.every(id => id === matched[0].id) ? matched[0] : null;
  }
  const lines = text.split("\n").map(line => line.trim().toLowerCase());
  const matched = listings.filter(item => item.titles.some(title => lines.includes(title.toLowerCase())));
  return matched.length === 1 ? matched[0] : null;
}

function identifyCode(subject: string, text: string) {
  const subjectCode = /^cancelada:\s*reservaci[oó]n\s+(HM[A-Z0-9]{8})\b/i.exec(subject)?.[1];
  const explicit = /c[oó]digo de confirmaci[oó]n\s*:?\s+(HM[A-Z0-9]{8})\b/i.exec(text)?.[1];
  const links = [...text.matchAll(/https:\/\/(?:[a-z-]+\.)?airbnb\.com(?:\.co)?\/hosting\/reservations\/details\/(HM[A-Z0-9]{8})\b/gi)]
    .map(match => match[1]);
  const codes = new Set([subjectCode, explicit, ...links].filter(Boolean).map(value => value!.toUpperCase()));
  return codes.size === 1 ? [...codes][0] : null;
}

const months = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const week = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
const datePattern = /\b(dom|lun|mar|mi[eé]|jue|vie|s[aá]b)\.?\s*,\s*(\d{1,2})\s+(?:de\s+)?([a-záéíóú]{3,})\.?(?:\s+(?:de\s+)?(20\d{2}))?/giu;

function readDate(parts: RegExpMatchArray, start: Date) {
  const month = months.indexOf(parts[3].toLowerCase().slice(0, 3).replace("set", "sep"));
  const day = Number(parts[2]);
  const namedDay = parts[1].toLowerCase().replace("mie", "mié").replace("sab", "sáb");
  if (month < 0 || day < 1 || day > 31) return null;
  const startYear = start.getUTCFullYear();
  const years = parts[4] ? [Number(parts[4])] : [startYear, startYear + 1];
  const min = start.valueOf();
  const max = min + 370 * 86400000;
  const candidates = years.map(year => new Date(Date.UTC(year, month, day))).filter(date =>
    date.getUTCMonth() === month && week[date.getUTCDay()] === namedDay &&
    (parts[4] || (date.valueOf() >= min && date.valueOf() <= max)));
  return candidates.length === 1 ? candidates[0] : null;
}

function readStay(text: string, receivedAt: string) {
  const bounds = /check-in\s+check-out([\s\S]{1,420}?)(?:\bviajeros\b|c[oó]digo de confirmaci[oó]n)/i.exec(text);
  const dates = [...(bounds?.[1] ?? "").matchAll(datePattern)];
  if (dates.length !== 2) return { arrival: null, departure: null };
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota",
    year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(receivedAt));
  const start = new Date(day + "T00:00:00Z");
  const arrival = readDate(dates[0], start);
  const departure = arrival && readDate(dates[1], arrival);
  if (!arrival || !departure || departure <= arrival) return { arrival: null, departure: null };
  return { arrival: arrival.toISOString().slice(0, 10), departure: departure.toISOString().slice(0, 10) };
}

function readNightlySubtotal(text: string) {
  const quoted = /el hu[eé]sped pag[oó]([\s\S]{1,650}?)cobro al anfitri[oó]n/i.exec(text)?.[1];
  if (!quoted || !/TOTAL\s*\(COP\)/i.test(quoted)) return null;
  const match = /[$]\s*[\d.,]+\s*[x×]\s*\d{1,3}\s+noches?\s+[$]\s*([\d.,]+)/i.exec(quoted);
  const amount = match?.[1];
  if (!amount) return null;
  const normalized = /^\d{1,3}(?:,\d{3})+(?:\.\d{2})?$/.test(amount) ? amount.replaceAll(",", "") :
    /^\d{1,3}(?:\.\d{3})+(?:,\d{2})?$/.test(amount) ? amount.replaceAll(".", "").replace(",", ".") :
    /^\d+(?:[.,]\d{2})?$/.test(amount) ? amount.replace(",", ".") : "";
  const number = Number(normalized);
  return normalized && Number.isFinite(number) && number > 0 && number < 1000000000 ? number : null;
}

export function classifyAirbnbNotice(from: unknown, subject: unknown) {
  if (inboxAddress(from) !== sender || typeof subject !== "string" || subject.length > 300) return null;
  return patterns.find(([, pattern]) => pattern.test(clean(subject).trim()))?.[0] ?? null;
}

export function processAirbnbMail(value: unknown): ProcessedAirbnbMail | null {
  const input = record(value);
  const kind = classifyAirbnbNotice(input.from, input.subject);
  if (!kind || inboxAddress(input.to) !== airbnbMailbox) return null;
  if (typeof input.subject !== "string" || typeof input.text !== "string" ||
      typeof input.messageId !== "string" || typeof input.receivedAt !== "string") return null;
  if (input.subject.length > 300 || input.text.length > 120000 ||
      !/^[\x21-\x7e]{3,400}$/.test(input.messageId) || !Number.isFinite(Date.parse(input.receivedAt))) return null;

  const subject = clean(input.subject).trim();
  const text = clean(input.text);
  const receivedAt = new Date(input.receivedAt).toISOString();
  const listing = identifyListing(text);
  const confirmationCode = identifyCode(subject, text);
  const { arrival, departure } = kind === "confirmed" ? readStay(text, receivedAt) : { arrival: null, departure: null };
  const party = /viajeros\s*\n+([^\n]+)(?:\n|$)/i.exec(text)?.[1];
  const counts = [...(party ?? "").matchAll(/\b(\d{1,2})\s+(?:adultos?|ni[nñ]os?|beb[eé]s?)\b/gi)];
  const guests = counts.length ? counts.reduce((sum, match) => sum + Number(match[1]), 0) : null;
  const nightlySubtotalCop = kind === "confirmed" ? readNightlySubtotal(text) : null;
  const reasons: string[] = [];
  if (!listing) reasons.push("alojamiento_no_identificado");
  if (!confirmationCode) reasons.push("codigo_no_identificado");
  if (kind === "confirmed") {
    if (!arrival || !departure) reasons.push("fechas_no_identificadas");
    if (!guests) reasons.push("huéspedes_no_identificados");
    if (nightlySubtotalCop === null) reasons.push("subtotal_no_identificado");
  }
  if (kind === "updated") reasons.push("revisar_itinerario_actualizado");
  return { kind, messageId: input.messageId, receivedAt, propertySlug: listing?.slug ?? null, confirmationCode,
    arrival, departure, guests, nightlySubtotalCop, status: reasons.length ? "review" : "parsed", reasons };
}
