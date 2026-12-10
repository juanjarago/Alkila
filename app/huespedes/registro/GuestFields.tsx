"use client";

import { documents, reasons } from "@/lib/guest-registration/model";

export const field = "mt-1.5 w-full rounded-xl border border-stone-400 bg-white px-3 py-2.5 text-[#17332A] focus:outline-none focus:ring-2 focus:ring-[#66752F]";
export const panel = "space-y-4 rounded-2xl border border-[#D6D0C1] bg-white p-5 sm:p-6";
export const action = "w-full rounded-xl bg-[#17332A] px-5 py-3 font-semibold text-white disabled:opacity-50 sm:w-auto";

export type GuestDraft = { names: string; surnames: string; documentType: string; documentNumber: string;
  residence: string; origin: string; reason: string; arrival: string; departure: string; sameTrip: boolean };

export function newGuest(arrival: string, departure: string, sameTrip: boolean): GuestDraft {
  return { names: "", surnames: "", documentType: "", documentNumber: "", residence: "",
    origin: "", reason: "", arrival, departure, sameTrip };
}

export function GuestFields({ guests, arrival, departure, busy, change }: {
  guests: GuestDraft[];
  arrival: string;
  departure: string;
  busy: boolean;
  change: (index: number, update: Partial<GuestDraft>) => void;
}) {
  return guests.map((guest, index) => <fieldset className={panel} key={index} disabled={busy}>
        <legend className="px-2 text-lg font-bold">{index === 0 ? "Titular de la reserva" : `Acompañante ${index}`}</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-semibold">Nombres<input className={field} required maxLength={100} value={guest.names} onChange={e => change(index, { names: e.target.value })} /></label>
          <label className="text-sm font-semibold">Apellidos<input className={field} required maxLength={100} value={guest.surnames} onChange={e => change(index, { surnames: e.target.value })} /></label>
          <label className="text-sm font-semibold">Tipo de documento<select className={field} required value={guest.documentType} onChange={e => change(index, { documentType: e.target.value })}>
            <option value="">Selecciona</option>{Object.entries(documents).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select></label>
          <label className="text-sm font-semibold">Número de documento<input className={field} required minLength={3} maxLength={30} autoComplete="off" value={guest.documentNumber} onChange={e => change(index, { documentNumber: e.target.value })} /></label>
        </div>
        {index > 0 && <label className="flex items-start gap-2 text-sm"><input type="checkbox" className="mt-1" checked={guest.sameTrip} onChange={e => change(index, { sameTrip: e.target.checked })} />Tiene las mismas ciudades, motivo de viaje y fechas del titular.</label>}
        {(index === 0 || !guest.sameTrip) && <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-semibold">Ciudad de residencia<input className={field} required maxLength={100} value={guest.residence} onChange={e => change(index, { residence: e.target.value })} /></label>
          <label className="text-sm font-semibold">Ciudad de procedencia<input className={field} required maxLength={100} value={guest.origin} onChange={e => change(index, { origin: e.target.value })} /></label>
          <label className="text-sm font-semibold sm:col-span-2">Motivo del viaje<select className={field} required value={guest.reason} onChange={e => change(index, { reason: e.target.value })}>
            <option value="">Selecciona</option>{reasons.map(reason => <option key={reason}>{reason}</option>)}
          </select></label>
          {index > 0 && <>
            <label className="text-sm font-semibold">Fecha de llegada<input className={field} type="date" required min={arrival} max={departure} value={guest.arrival} onChange={e => change(index, { arrival: e.target.value })} /></label>
            <label className="text-sm font-semibold">Fecha de salida<input className={field} type="date" required min={arrival} max={departure} value={guest.departure} onChange={e => change(index, { departure: e.target.value })} /></label>
          </>}
        </div>}
      </fieldset>);
}

export function GuestDataNotice({ accepted, setAccepted, busy }: {
  accepted: boolean;
  setAccepted: (accepted: boolean) => void;
  busy: boolean;
}) {
  return <>
    <h2 className="font-bold">Tratamiento de datos</h2>
    <p className="text-sm">Arborada de Anapoima S.A.S. usa estos datos para gestionar tu hospedaje y cumplir el registro turístico. Para consultar, actualizar o corregir tu información, contacta al alojamiento por el canal de tu reserva.</p>
    <label className="flex items-start gap-2 text-sm"><input className="mt-1" type="checkbox" required checked={accepted} disabled={busy} onChange={e => setAccepted(e.target.checked)} />Leí el aviso y confirmo que puedo entregar los datos de los huéspedes que estoy registrando.</label>
  </>;
}
