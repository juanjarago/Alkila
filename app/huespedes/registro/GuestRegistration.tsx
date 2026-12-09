"use client";

import { useEffect, useState, type FormEvent } from "react";
import { documents, reasons, type PublicRegistration } from "@/lib/guest-registration/model";

const field = "mt-1.5 w-full rounded-xl border border-stone-400 bg-white px-3 py-2.5 text-[#17332A] focus:outline-none focus:ring-2 focus:ring-[#66752F]";
const panel = "space-y-4 rounded-2xl border border-[#D6D0C1] bg-white p-5 sm:p-6";
const action = "w-full rounded-xl bg-[#17332A] px-5 py-3 font-semibold text-white disabled:opacity-50 sm:w-auto";

type GuestDraft = { names: string; surnames: string; documentType: string; documentNumber: string;
  residence: string; origin: string; reason: string; arrival: string; departure: string; sameTrip: boolean };

function dateLabel(ymd: string) {
  return new Intl.DateTimeFormat("es-CO", { dateStyle: "long", timeZone: "UTC" }).format(new Date(`${ymd}T12:00:00Z`));
}

async function request(body: object, signal?: AbortSignal): Promise<PublicRegistration> {
  const res = await fetch("/api/guest-registration", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body), signal,
  });
  const result = await res.json();
  if (!res.ok) throw new Error(result.error || "No pudimos abrir el registro.");
  return result.registration;
}

export default function GuestRegistration() {
  const [token, setToken] = useState("");
  const [booking, setBooking] = useState<PublicRegistration | null>(null);
  const [guests, setGuests] = useState<GuestDraft[]>([]);
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    async function open() {
      try {
        const linkToken = window.location.hash.slice(1);
        if (!linkToken) throw new Error("Abre el enlace privado que te compartió el anfitrión.");
        const details = await request({ token: linkToken, action: "read" }, controller.signal);
        setToken(linkToken);
        setBooking(details);
        if (!details.complete) {
          setGuests(Array.from({ length: details.expectedGuests }, (_, index) => ({
            names: "", surnames: "", documentType: "", documentNumber: "", residence: "", origin: "",
            reason: "", arrival: details.arrival, departure: details.departure, sameTrip: index > 0,
          })));
        }
      } catch (e) {
        if (!controller.signal.aborted) setError(e instanceof Error ? e.message : "No pudimos abrir el registro.");
      } finally {
        if (!controller.signal.aborted) setBusy(false);
      }
    }
    void open();
    return () => controller.abort();
  }, []);

  function change(index: number, update: Partial<GuestDraft>) {
    setGuests(current => current.map((guest, position) => index === position ? { ...guest, ...update } : guest));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const saved = await request({ token, action: "submit", guests, accepted });
      if (!saved.complete) throw new Error("No pudimos confirmar el registro. Intenta nuevamente.");
      setBooking(saved);
      setGuests([]);
      setAccepted(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "No pudimos guardar el registro.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="mx-auto max-w-3xl space-y-5 px-4 py-8 text-[#17332A] sm:py-12">
    <header className={panel}>
      <h1 className="text-3xl font-black tracking-tight">Registro de huéspedes</h1>
      {booking && <>
        <p className="text-xl font-semibold">{booking.propertyName}</p>
        <dl className="grid gap-3 text-sm sm:grid-cols-3">
          <div><dt className="font-bold">Llegada</dt><dd>{dateLabel(booking.arrival)}</dd></div>
          <div><dt className="font-bold">Salida</dt><dd>{dateLabel(booking.departure)}</dd></div>
          <div><dt className="font-bold">Huéspedes</dt><dd>{booking.expectedGuests}</dd></div>
        </dl>
      </>}
    </header>
    {busy && !booking && <p role="status">Abriendo el registro…</p>}
    {error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-800">{error}</p>}
    {booking?.complete && <section className={panel} role="status">
      <h2 className="text-xl font-bold">Registro recibido</h2>
      <p>Recibimos los datos de {booking.expectedGuests === 1 ? "1 huésped" : `${booking.expectedGuests} huéspedes`}. Si necesitas corregir algún dato, escríbele al anfitrión.</p>
    </section>}
    {booking && !booking.complete && <form className="space-y-5" onSubmit={submit}>
      <p className={panel}>El titular puede registrar a todo el grupo en un solo envío. Ten a mano el tipo y número de documento de cada persona.</p>
      {guests.map((guest, index) => <fieldset className={panel} key={index} disabled={busy}>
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
            <label className="text-sm font-semibold">Fecha de llegada<input className={field} type="date" required min={booking.arrival} max={booking.departure} value={guest.arrival} onChange={e => change(index, { arrival: e.target.value })} /></label>
            <label className="text-sm font-semibold">Fecha de salida<input className={field} type="date" required min={booking.arrival} max={booking.departure} value={guest.departure} onChange={e => change(index, { departure: e.target.value })} /></label>
          </>}
        </div>}
      </fieldset>)}
      <section className={panel}>
        <h2 className="font-bold">Tratamiento de datos</h2>
        <p className="text-sm">Arborada de Anapoima S.A.S. usa estos datos para gestionar tu hospedaje y cumplir el registro turístico. Para consultar, actualizar o corregir tu información, contacta al alojamiento por el canal de tu reserva.</p>
        <label className="flex items-start gap-2 text-sm"><input className="mt-1" type="checkbox" required checked={accepted} onChange={e => setAccepted(e.target.checked)} />Leí el aviso y confirmo que puedo entregar los datos de los huéspedes que estoy registrando.</label>
        {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
        <button className={action} disabled={busy}>{busy ? "Guardando…" : "Guardar registro del grupo"}</button>
      </section>
    </form>}
  </main>;
}
