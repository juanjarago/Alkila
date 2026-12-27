import type { Metadata } from "next";
import Link from "next/link";
import { LoanForm } from "@/components/guests/LoanForm";
import { pingPongForms } from "@/lib/ping-pong";

export const metadata: Metadata = {
  title: "Préstamo de ping-pong | Los Cucús | Alkila",
  description: "Reglamento y actas de entrega y devolución de la mesa de ping-pong.",
  robots: { index: false, follow: false },
};

export default function PingPongPage() {
  return (
    <main className="mx-auto max-w-3xl space-y-8 px-4 pb-16 pt-7 sm:px-6">
      <header>
        <Link href="/huespedes/los-cucus" className="inline-flex min-h-11 items-center font-semibold text-[#214636] underline underline-offset-4">
          ← Guía de Los Cucús
        </Link>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-[#17332A] sm:text-4xl">Préstamo de la mesa de ping-pong</h1>
        <p className="mt-3 text-gray-700">
          El préstamo es gratuito. El encargado entrega la mesa, las raquetas y una pelota en buen estado después de verificar el acta firmada y el depósito reembolsable de <strong>$100.000 COP</strong>.
        </p>
        {pingPongForms && (
          <nav aria-label="Actas de ping-pong" className="mt-4 flex flex-wrap gap-3 font-semibold text-[#214636]">
            <a href="#entrega" className="inline-flex min-h-11 items-center underline underline-offset-4">Solicitar préstamo</a>
            <a href="#devolucion" className="inline-flex min-h-11 items-center underline underline-offset-4">Registrar devolución</a>
          </nav>
        )}
      </header>
      <section aria-labelledby="pago-deposito" className="rounded-2xl border border-[#dce6d9] bg-white p-5 sm:p-6">
        <h2 id="pago-deposito" className="text-xl font-bold text-[#214636]">Cómo entregar el depósito</h2>
        <p className="mt-3 text-gray-700">
          Coordina con el encargado cómo entregar los <strong>$100.000 COP</strong>. Puedes dárselos en <strong>efectivo</strong> o enviarlos por <strong>Nequi</strong>, <strong>DaviPlata</strong> o <strong>llave Bre-B</strong>. Antes de transferir, pídele al encargado los datos de destino y, si eliges Bre-B, confirma con él la llave registrada. Muéstrale el comprobante.
        </p>
        <p className="mt-3 text-gray-700">El encargado verifica el depósito y el acta firmada antes de entregar los accesorios.</p>
      </section>
      <section aria-labelledby="cuidado" className="rounded-2xl border border-[#dce6d9] bg-white p-5 sm:p-6">
        <h2 id="cuidado" className="text-xl font-bold text-[#214636]">Uso y cuidado de la mesa</h2>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-gray-700">
          <li>Antes de jugar, revisa la mesa, la red y los accesorios con el encargado. Registra en el acta cualquier daño previo con una foto.</li>
          <li>Arma la mesa solo para jugar, en un lugar seco y a la sombra. Al terminar, desármala y guárdala bajo techo en el lugar indicado por el encargado.</li>
          <li>Mantén la mesa protegida de la lluvia, la humedad y el sol directo. Si llueve o empieza a darle el sol, interrumpe el juego y guárdala bajo techo.</li>
          <li>Usa la mesa únicamente para jugar. Evita sentarte, apoyarte o poner comida, bebidas u otros objetos sobre ella.</li>
        </ul>
      </section>
      <section aria-labelledby="deposito" className="rounded-2xl border border-[#dce6d9] bg-white p-5 sm:p-6">
        <h2 id="deposito" className="text-xl font-bold text-[#214636]">Devolución del depósito</h2>
        <p className="mt-3 text-gray-700">Antes de salir, devuelve los accesorios al encargado y revisen juntos el estado de la mesa. Dejen fotos, descuentos y saldo reembolsado en el acta de devolución.</p>
        <p className="mt-3 text-gray-700">Tras la revisión, el encargado devuelve de inmediato el saldo que corresponda por el mismo medio en que se entregó el depósito.</p>
        <ul className="mt-3 list-disc space-y-2 pl-5 text-gray-700">
          <li>Si todo se devuelve completo y en el mismo estado, se reembolsan <strong>$100.000 COP</strong>.</li>
          <li>Se descuentan <strong>$5.000 COP por cada pelota dañada</strong>. Si se daña la única pelota entregada, se reembolsan $95.000 COP.</li>
          <li>Si falta alguna raqueta o hay un rayón, golpe u otro daño nuevo en la mesa, se descuenta el <strong>depósito completo de $100.000 COP</strong>. Ese monto cubre todos los descuentos del préstamo.</li>
        </ul>
      </section>
      {pingPongForms ? (
        <>
          <section id="entrega" aria-labelledby="entrega-titulo" className="scroll-mt-24 space-y-3">
            <h2 id="entrega-titulo" className="text-xl font-bold text-[#214636]">Acta de entrega</h2>
            <p className="text-gray-700">Ten a mano el número de reserva. Registra el estado inicial y las fotos, firma el compromiso y coordina el depósito con el encargado antes de recibir los accesorios.</p>
            <LoanForm formId={pingPongForms.deliveryFormId} title="Ping-pong de Los Cucús · Acta de entrega" linkLabel="Abrir el acta de entrega en otra pestaña" />
          </section>
          <section id="devolucion" aria-labelledby="devolucion-titulo" className="scroll-mt-24 space-y-3">
            <h2 id="devolucion-titulo" className="text-xl font-bold text-[#214636]">Acta de devolución</h2>
            <p className="text-gray-700">Completa esta acta con el encargado. Usa el mismo número de reserva que registraste al recibir la mesa.</p>
            <LoanForm formId={pingPongForms.returnFormId} title="Ping-pong de Los Cucús · Acta de devolución" linkLabel="Abrir el acta de devolución en otra pestaña" />
          </section>
        </>
      ) : (
        <p className="rounded-xl border border-[#dce6d9] bg-white p-4 text-gray-700">
          Los formularios de entrega y devolución aún no están habilitados.
        </p>
      )}
    </main>
  );
}
