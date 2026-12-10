"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { channels, colombiaDate, documents, guestProperties,
  type AdminRegistration, type Channel, type GroupIntake, type Guest, type SimulationResult } from "@/lib/guest-registration/model";

const field = "mt-1.5 w-full rounded-xl border border-stone-400 bg-white px-3 py-2.5 text-[#17332A]";
const panel = "space-y-4 rounded-2xl border border-[#D6D0C1] bg-white p-5";
const primary = "rounded-xl bg-[#17332A] px-4 py-2.5 font-semibold text-white disabled:opacity-50";
const secondary = "rounded-xl border border-[#17332A] px-4 py-2.5 font-semibold disabled:opacity-50";
const endpoint = "/api/admin/guest-registration";
const sessionKey = "alkila_admin_token";

type Draft = { propertySlug: string; channel: Channel; code: string; arrival: string; departure: string; expectedGuests: string; accommodationCop: string };
const initial: Draft = { propertySlug: guestProperties[0].slug, channel: "airbnb",
  code: "", arrival: "", departure: "", expectedGuests: "", accommodationCop: "" };

async function adminRequest<T>(token: string, body?: object, view?: "groups"): Promise<T> {
  const response = await fetch(view ? `${endpoint}?view=${view}` : endpoint, { method: body ? "POST" : "GET", cache: "no-store",
    headers: { "x-admin-token": token, "Content-Type": "application/json" }, body: body && JSON.stringify(body) });
  const result = await response.json();
  if (!response.ok) throw Object.assign(new Error(result.error || "No fue posible completar la solicitud."), { status: response.status });
  return result as T;
}

export default function AdminGuestRegistration() {
  const [token, setToken] = useState("");
  const [active, setActive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [draft, setDraft] = useState<Draft>(initial);
  const [registrations, setRegistrations] = useState<AdminRegistration[]>([]);
  const [groups, setGroups] = useState<GroupIntake[] | null>(null);
  const [review, setReview] = useState<{ registration: AdminRegistration | GroupIntake; guests: Guest[] } | null>(null);
  const [latest, setLatest] = useState<AdminRegistration | null>(null);
  const property = guestProperties.find(item => item.slug === draft.propertySlug) ?? guestProperties[0];

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError("");
    setMessage("");
    try { await work(); }
    catch (e) {
      if (e instanceof Error && "status" in e && e.status === 401) {
        setActive(false);
        setRegistrations([]);
        setGroups(null);
        setReview(null);
        setLatest(null);
        window.sessionStorage.removeItem(sessionKey);
      }
      setError(e instanceof Error ? e.message : "No fue posible completar la solicitud.");
    } finally { setBusy(false); }
  }

  async function load(auth: string) {
    await run(async () => {
      const data = await adminRequest<{ registrations: AdminRegistration[] }>(auth);
      setRegistrations(data.registrations);
      setActive(true);
      window.sessionStorage.setItem(sessionKey, auth);
    });
  }

  useEffect(() => {
    const stored = window.sessionStorage.getItem(sessionKey);
    if (stored) { setToken(stored); void load(stored); }
    // The server validates saved credentials before loading any registration.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function change(change: Partial<Draft>) { setDraft(previous => ({ ...previous, ...change })); }

  function replace(registration: AdminRegistration) {
    setRegistrations(previous => [registration, ...previous.filter(item => item.id !== registration.id)].slice(0, 100));
    setLatest(previous => previous?.id === registration.id ? registration : previous);
  }

  async function create(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await run(async () => {
      const { registration } = await adminRequest<{ registration: AdminRegistration }>(token, {
        action: "create", ...draft, expectedGuests: Number(draft.expectedGuests), accommodationCop: Number(draft.accommodationCop),
      });
      replace(registration);
      setLatest(registration);
      setMessage("Enlace listo para compartir por el canal de la reserva.");
    });
  }

  async function copy(path: string) {
    const url = new URL(path, window.location.origin).href;
    try { await navigator.clipboard.writeText(url); setMessage("Enlace privado copiado."); }
    catch { setError("No se pudo copiar. Abre el enlace y cópialo de la barra de dirección."); }
  }

  return <main className="mx-auto max-w-6xl space-y-5 px-4 py-8 text-[#17332A]">
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div><h1 className="text-3xl font-black">Registro de huéspedes</h1><p className="mt-1 text-sm">Registros del formulario único y enlaces privados por reserva.</p></div>
      <Link className={secondary} href="/admin">Volver al panel</Link>
    </header>
    {error && <p role="alert" className="rounded-xl bg-red-50 p-4 text-red-800">{error}</p>}
    {message && <p role="status" className="rounded-xl bg-green-50 p-4">{message}</p>}
    {!active ? <form className={panel} onSubmit={event => { event.preventDefault(); void load(token); }}>
      <label className="block max-w-md text-sm font-semibold">Token del panel<input className={field} required type="password" autoComplete="current-password" value={token} onChange={e => setToken(e.target.value)} /></label>
      <button className={primary} disabled={busy}>Ingresar</button>
    </form> : <>
      <section className={panel}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold">Grupos recibidos por el formulario único</h2>
          <button className={secondary} disabled={busy} onClick={() => void run(async () => {
            const result = await adminRequest<{ groups: GroupIntake[] }>(token, undefined, "groups");
            setGroups(result.groups);
          })}>{groups ? "Actualizar grupos" : "Cargar grupos"}</button>
        </div>
        <p className="text-sm">Información declarada por el huésped, pendiente de cotejar con la reserva.</p>
        {groups?.length === 0 && <p className="text-sm">Aún no se han recibido grupos.</p>}
        {!!groups?.length && <ul className="divide-y divide-stone-200">
          {groups.map(item => <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
            <div><p className="font-semibold">{item.propertyName} · RNT {item.rnt}</p>
              <p className="text-sm">{item.arrival} a {item.departure} · {item.guestCount} huéspedes{item.code ? ` · ${item.code}` : ""}</p>
            </div>
            <button className={secondary} disabled={busy} onClick={() => void run(async () => {
              setReview(await adminRequest<{ registration: GroupIntake; guests: Guest[] }>(token, { action: "reviewGroup", id: item.id }));
            })}>Ver huéspedes</button>
          </li>)}
        </ul>}
      </section>
      <form className={panel} onSubmit={create}>
        <h2 className="text-xl font-bold">Crear enlace de registro</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className="text-sm font-semibold">Alojamiento<select className={field} value={draft.propertySlug} onChange={e => change({ propertySlug: e.target.value })}>
            {guestProperties.map(item => <option key={item.slug} value={item.slug}>{item.name} · RNT {item.rnt}</option>)}
          </select></label>
          <label className="text-sm font-semibold">Canal<select className={field} value={draft.channel} onChange={e => change({ channel: e.target.value as Channel })}>
            {Object.entries(channels).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
          </select></label>
          <label className="text-sm font-semibold">{draft.channel === "alkila" ? "Referencia de pago de Alkila" : "Código de reserva"}
            <input className={field} required minLength={3} maxLength={64} pattern="[A-Za-z0-9_\-]+" value={draft.code} onChange={e => change({ code: e.target.value })} /></label>
          {draft.channel !== "alkila" && <>
            <label className="text-sm font-semibold">Llegada<input className={field} type="date" required value={draft.arrival} onChange={e => change({ arrival: e.target.value })} /></label>
            <label className="text-sm font-semibold">Salida<input className={field} type="date" required min={draft.arrival || colombiaDate()} value={draft.departure} onChange={e => change({ departure: e.target.value })} /></label>
            <label className="text-sm font-semibold">Número de huéspedes<input className={field} type="number" required min={1} max={property.capacity} value={draft.expectedGuests} onChange={e => change({ expectedGuests: e.target.value })} /></label>
          </>}
          <label className="text-sm font-semibold">Valor del alojamiento (COP)<input className={field} type="number" required min={0} max={999999999} value={draft.accommodationCop} onChange={e => change({ accommodationCop: e.target.value })} /></label>
        </div>
        <button className={primary} disabled={busy}>Crear enlace</button>
        {latest?.sharePath && <div className="flex flex-wrap items-center gap-3">
          <a className="underline" target="_blank" rel="noreferrer" href={latest.sharePath}>Abrir registro de {latest.propertyName}</a>
          <button type="button" className={secondary} onClick={() => void copy(latest.sharePath!)}>Copiar enlace privado</button>
        </div>}
      </form>
      <section className={panel}>
        <div className="flex items-center justify-between gap-3"><h2 className="text-xl font-bold">Registros por reserva</h2><button className={secondary} disabled={busy} onClick={() => void load(token)}>Actualizar</button></div>
        {!registrations.length && <p>Aún no hay registros.</p>}
        <ul className="divide-y divide-stone-200">
          {registrations.map(item => <li className="space-y-3 py-4" key={item.id}>
            <div><p className="font-semibold">{item.propertyName} · {channels[item.channel]} · {item.code}</p>
              <p className="text-sm">{item.arrival} a {item.departure} · {item.complete ? item.expectedGuests : 0}/{item.expectedGuests} huéspedes · {item.revokedAt ? "Enlace desactivado" : item.simulatedAt ? "TRA simulada" : item.complete ? "Registro recibido" : "Pendiente"}</p>
            </div>
            <div className="flex flex-wrap gap-2 text-sm">
              {item.sharePath && <button className={secondary} onClick={() => void copy(item.sharePath!)}>Copiar enlace</button>}
              {item.complete && <button className={secondary} disabled={busy} onClick={() => void run(async () => {
                setReview(await adminRequest<{ registration: AdminRegistration; guests: Guest[] }>(token, { action: "review", id: item.id }));
              })}>Ver huéspedes</button>}
              {item.complete && !item.revokedAt && <button className={primary} disabled={busy} onClick={() => void run(async () => {
                const data = await adminRequest<{ registration: AdminRegistration; result: SimulationResult }>(token, { action: "simulate", id: item.id });
                replace(data.registration);
                setMessage(`Simulación completada para ${item.propertyName} (RNT ${data.result.rnt}): 1 titular, ${data.result.companions} acompañantes y 0 envíos a la TRA.`);
              })}>Simular reporte TRA</button>}
              {!item.revokedAt && <button className={secondary} disabled={busy} onClick={() => {
                if (!window.confirm("¿Desactivar este enlace de huésped?")) return;
                void run(async () => {
                  const data = await adminRequest<{ registration: AdminRegistration }>(token, { action: "revoke", id: item.id });
                  replace(data.registration);
                  setReview(null);
                  setMessage("Enlace desactivado.");
                });
              }}>Desactivar enlace</button>}
            </div>
          </li>)}
        </ul>
      </section>
      {review && <section className={panel}>
        <div className="flex items-center justify-between"><h2 className="text-xl font-bold">Huéspedes · {review.registration.code ?? review.registration.propertyName}</h2><button className={secondary} onClick={() => setReview(null)}>Cerrar</button></div>
        <ol className="space-y-3">
          {review.guests.map((guest, index) => <li key={index} className="rounded-xl border p-3 text-sm">
            <p className="font-semibold">{index === 0 ? "Titular" : `Acompañante ${index}`} · {guest.names} {guest.surnames}</p>
            <p>{documents[guest.documentType]} · {guest.documentNumber}</p>
            <p>{guest.residence} · {guest.origin} · {guest.reason}</p><p>{guest.arrival} a {guest.departure}</p>
          </li>)}
        </ol>
      </section>}
    </>}
  </main>;
}
