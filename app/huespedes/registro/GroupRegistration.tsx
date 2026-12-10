"use client";

import { useState, type FormEvent } from "react";
import { colombiaDate, guestProperties } from "@/lib/guest-registration/model";
import { action, field, GuestDataNotice, GuestFields, newGuest, panel, type GuestDraft } from "./GuestFields";

export default function GroupRegistration() {
  const [propertySlug, setPropertySlug] = useState("");
  const [arrival, setArrival] = useState("");
  const [departure, setDeparture] = useState("");
  const [code, setCode] = useState("");
  const [guests, setGuests] = useState(() => [newGuest("", "", false)]);
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [received, setReceived] = useState<{ propertyName: string; guestCount: number } | null>(null);
  const property = guestProperties.find(item => item.slug === propertySlug);

  function resize(count: number) {
    setGuests(current => Array.from({ length: count }, (_, index) =>
      current[index] ?? newGuest(arrival, departure, index > 0)));
  }

  function change(index: number, update: Partial<GuestDraft>) {
    setGuests(current => current.map((guest, position) => index === position ? { ...guest, ...update } : guest));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/guest-registration/intake", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ propertySlug, arrival, departure, code, expectedGuests: guests.length, guests, accepted }),
      });
      const result = await response.json();
      if (!response.ok || result.saved !== true || result.guestCount !== guests.length) {
        throw new Error(result.error || "No pudimos confirmar el registro del grupo. Intenta nuevamente.");
      }
      setReceived({ propertyName: result.propertyName, guestCount: result.guestCount });
      setGuests([]);
      setCode("");
      setAccepted(false);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "No pudimos guardar el registro.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="mx-auto max-w-3xl space-y-5 px-4 py-8 text-[#17332A] sm:py-12">
    <header className={panel}>
      <h1 className="text-3xl font-black tracking-tight">Registro de huéspedes</h1>
      <p>Selecciona el alojamiento de tu reserva y registra a todos los huéspedes en un solo envío.</p>
    </header>
    {received ? <section className={panel} role="status">
      <h2 className="text-xl font-bold">Registro recibido</h2>
      <p>Recibimos el registro para {received.propertyName} de {received.guestCount === 1 ? "1 huésped" : `${received.guestCount} huéspedes`}. Para corregir algún dato, escríbenos por el canal de tu reserva.</p>
    </section> : <form className="space-y-5" onSubmit={submit}>
      <fieldset className={panel} disabled={busy}>
        <legend className="px-2 text-lg font-bold">Datos de la estadía</legend>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-sm font-semibold">Alojamiento<select className={field} required value={propertySlug} onChange={event => {
            const selected = guestProperties.find(item => item.slug === event.target.value);
            setPropertySlug(event.target.value);
            if (selected && guests.length > selected.capacity) resize(selected.capacity);
          }}>
            <option value="" disabled>Selecciona tu casa</option>
            {guestProperties.map(item => <option value={item.slug} key={item.slug}>{item.name}</option>)}
          </select></label>
          <label className="text-sm font-semibold">Número de huéspedes, incluido el titular
            <select className={field} value={guests.length} onChange={event => resize(Number(event.target.value))}>
              {Array.from({ length: property?.capacity ?? 1 }, (_, index) => index + 1).map(count =>
                <option key={count} value={count}>{count}</option>)}
            </select>
          </label>
          <label className="text-sm font-semibold">Fecha de ingreso<input className={field} type="date" required value={arrival} onChange={event => setArrival(event.target.value)} /></label>
          <label className="text-sm font-semibold">Fecha de salida<input className={field} type="date" required min={arrival > colombiaDate() ? arrival : colombiaDate()} value={departure} onChange={event => setDeparture(event.target.value)} /></label>
          <label className="text-sm font-semibold sm:col-span-2">Código de reserva (opcional)
            <input className={field} minLength={3} maxLength={64} autoComplete="off" value={code} onChange={event => setCode(event.target.value)} />
          </label>
        </div>
      </fieldset>
      <GuestFields guests={guests} arrival={arrival} departure={departure} busy={busy} change={change} />
      <section className={panel}>
        <GuestDataNotice accepted={accepted} setAccepted={setAccepted} busy={busy} />
        {error && <p role="alert" className="text-sm font-semibold text-red-800">{error}</p>}
        <button className={action} disabled={busy}>{busy ? "Guardando…" : "Guardar registro del grupo"}</button>
      </section>
    </form>}
  </main>;
}
