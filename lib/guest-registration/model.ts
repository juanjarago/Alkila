export const guestProperties = [
  { slug: "finca-anapoima-22-personas", name: "Los Cucús", rnt: 94424, capacity: 24 },
  { slug: "casa-campestre-anapoima-16-personas", name: "Los Cucús 2", rnt: 90602, capacity: 16 },
] as const;

export const channels = {
  alkila: "Alkila (pago en línea)",
  airbnb: "Airbnb",
  booking: "Booking",
  directa: "Directa / otra",
} as const;

export const documents = {
  CC: "Cédula de ciudadanía",
  CE: "Cédula de extranjería",
  PA: "Pasaporte",
  TI: "Tarjeta de identidad",
  RC: "Registro civil",
  PPT: "Permiso por protección temporal",
  DNI: "Documento de identidad extranjero",
  PEP: "Permiso especial de permanencia",
} as const;

export const reasons = ["Vacaciones, recreo y ocio", "Negocios o motivos profesionales",
  "Visita a familiares o amigos", "Educación y formación", "Salud", "Religión",
  "Compras", "Tránsito", "Otro"] as const;

export type GuestProperty = typeof guestProperties[number];
export type Channel = keyof typeof channels;
export type DocumentType = keyof typeof documents;
export type Guest = {
  names: string;
  surnames: string;
  documentType: DocumentType;
  documentNumber: string;
  residence: string;
  origin: string;
  reason: typeof reasons[number];
  arrival: string;
  departure: string;
};

export type PublicRegistration = {
  propertyName: string;
  arrival: string;
  departure: string;
  expectedGuests: number;
  complete: boolean;
};

export type AdminRegistration = PublicRegistration & {
  id: string;
  rnt: number;
  channel: Channel;
  code: string;
  accommodationCop: number;
  submittedAt: string | null;
  simulatedAt: string | null;
  revokedAt: string | null;
  sharePath: string | null;
};

export type SimulationResult = { rnt: number; primary: number; companions: number; requestsSent: 0 };

export type GroupIntake = {
  id: string;
  propertyName: string;
  rnt: number;
  code: string | null;
  arrival: string;
  departure: string;
  guestCount: number;
  receivedAt: string;
};

export function colombiaDate(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota",
    year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}
