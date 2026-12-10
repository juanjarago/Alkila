"use client";

import { useEffect, useState, useSyncExternalStore, type FormEvent } from "react";
import type { PublicRegistration } from "@/lib/guest-registration/model";
import { action, GuestDataNotice, GuestFields, newGuest, panel, type GuestDraft } from "./GuestFields";
import GroupRegistration from "./GroupRegistration";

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

function PrivateRegistration() {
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
          setGuests(Array.from({ length: details.expectedGuests }, (_, index) =>
            newGuest(details.arrival, details.departure, index > 0)));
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
      <GuestFields guests={guests} arrival={booking.arrival} departure={booking.departure} busy={busy} change={change} />
      <section className={panel}>
        <GuestDataNotice accepted={accepted} setAccepted={setAccepted} busy={busy} />
        {error && <p role="alert" className="text-sm text-red-800">{error}</p>}
        <button className={action} disabled={busy}>{busy ? "Guardando…" : "Guardar registro del grupo"}</button>
      </section>
    </form>}
  </main>;
}

export default function GuestRegistration() {
  const privateLink = useSyncExternalStore(subscribeToHash, () => Boolean(window.location.hash), () => null);

  if (privateLink === null) return <main className="mx-auto max-w-3xl px-4 py-8"><p role="status">Abriendo el registro…</p></main>;
  return privateLink ? <PrivateRegistration /> : <GroupRegistration />;
}

function subscribeToHash(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}
