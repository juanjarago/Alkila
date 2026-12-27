import type { Metadata } from "next";
import Link from "next/link";
import { BilliardForm } from "@/components/guests/BilliardForm";
import { LoanForm } from "@/components/guests/LoanForm";

const RETURN_FORM_ID = "263094083135051";

export const metadata: Metadata = {
  title: "Préstamo de billar | Los Cucús | Alkila",
  description: "Reglamento y actas de entrega y devolución de la mesa de billar de Los Cucús.",
  robots: { index: false, follow: true },
};

export default function BilliardPage() {
  return (
    <main className="mx-auto max-w-3xl space-y-8 px-4 pb-16 pt-7 sm:px-6">
      <header>
        <Link
          href="/huespedes/los-cucus"
          className="inline-flex min-h-11 items-center font-semibold text-[#214636] underline underline-offset-4"
        >
          ← Guía de Los Cucús
        </Link>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-[#17332A] sm:text-4xl">
          Préstamo de la mesa de billar
        </h1>
        <p className="mt-3 text-gray-700">
          El préstamo es exclusivo para huéspedes de Los Cucús y requiere un depósito reembolsable de{" "}
          <strong>$300.000 COP</strong>.
        </p>
        <nav aria-label="Actas de billar" className="mt-4 flex flex-wrap gap-3 font-semibold text-[#214636]">
          <a href="#entrega" className="inline-flex min-h-11 items-center underline underline-offset-4">
            Solicitar préstamo
          </a>
          <a href="#devolucion" className="inline-flex min-h-11 items-center underline underline-offset-4">
            Registrar devolución
          </a>
        </nav>
      </header>

      <section aria-labelledby="deposito" className="rounded-2xl border border-[#dce6d9] bg-white p-5 sm:p-6">
        <h2 id="deposito" className="text-xl font-bold text-[#214636]">Devolución del depósito</h2>
        <p className="mt-3 text-gray-700">
          Revisa la mesa y los accesorios con el encargado. Si todo se devuelve sin daños nuevos atribuibles al
          préstamo, se reembolsan los <strong>$300.000 COP</strong> de inmediato por el mismo medio.
          Si se comprueba un daño nuevo atribuible al préstamo, se retiene el depósito completo.
        </p>
      </section>

      <section id="entrega" aria-labelledby="entrega-titulo" className="scroll-mt-24 space-y-3">
        <h2 id="entrega-titulo" className="text-xl font-bold text-[#214636]">Acta de entrega</h2>
        <p className="text-gray-700">
          Ten a mano el número de reserva. Antes de jugar, revisa la mesa y los accesorios, registra su estado
          con fotos y firma el acta con el encargado.
        </p>
        <BilliardForm />
      </section>

      <section id="devolucion" aria-labelledby="devolucion-titulo" className="scroll-mt-24 space-y-3">
        <h2 id="devolucion-titulo" className="text-xl font-bold text-[#214636]">Acta de devolución</h2>
        <p className="text-gray-700">
          Diligencia esta acta con el encargado al terminar el préstamo. Usa el mismo número de reserva y
          compara el estado final de la mesa y los accesorios con el acta de entrega.
        </p>
        <LoanForm
          formId={RETURN_FORM_ID}
          title="Billar de Los Cucús · Acta de devolución"
          linkLabel="Abrir el acta de devolución en otra pestaña"
        />
      </section>
    </main>
  );
}
