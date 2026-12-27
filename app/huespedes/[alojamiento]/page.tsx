import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { guestProperties } from "@/lib/guest-registration/model";
import { pingPongForms } from "@/lib/ping-pong";
import { properties } from "@/lib/properties";

const guestContact = { name: "José", phone: "3126200297" };

const guides = {
  "los-cucus": {
    property: guestProperties[0],
    wifi: "Primer piso: MERCUSYS, sin contraseña. Segundo piso: Arborada. Contraseña: 1qasde32",
    jacuzzi: "El jacuzzi se prepara antes de tu llegada y se mantiene climatizado durante la estadía. El encargado puede ayudarte con los controles.",
    kitchen: "Hay asador, estufa de leña y horno de leña.",
    climate: "La habitación principal tiene aire acondicionado. Las demás habitaciones tienen ventiladores.",
    entertainment: true,
    waste: "Deposita los residuos ordinarios en la caneca de la cocina.",
    billiard: true,
  },
  "los-cucus-2": {
    property: guestProperties[1],
    wifi: "Red Starlink, sin contraseña.",
    jacuzzi: "Incluye tres horas de calefacción del jacuzzi por noche. Coordina el horario con el encargado.",
    kitchen: "Hay asador y estufa de leña.",
    climate: "Las cuatro habitaciones tienen aire acondicionado. Apágalo cuando la habitación esté desocupada.",
    entertainment: false,
    waste: "La caneca para residuos ordinarios está en el cajón junto al lavaplatos.",
    billiard: false,
  },
} as const;

type GuideRoute = { params: Promise<{ alojamiento: string }> };

function findGuide(slug: string) {
  if (!Object.hasOwn(guides, slug)) notFound();
  return guides[slug as keyof typeof guides];
}

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(guides).map(alojamiento => ({ alojamiento }));
}

export async function generateMetadata({ params }: GuideRoute): Promise<Metadata> {
  const { property } = findGuide((await params).alojamiento);
  return {
    title: `Guía de huéspedes | ${property.name} | Alkila`,
    description: `Horarios, indicaciones y servicios para tu estadía en ${property.name}.`,
    robots: { index: false, follow: false },
  };
}

const actionStyle = "inline-flex min-h-11 items-center rounded-full px-4 py-2 text-sm font-semibold";
const secondaryAction = `${actionStyle} border border-[#adc1a8] text-[#214636] hover:bg-[#edf3e9]`;

export default async function GuestGuide({ params }: GuideRoute) {
  const guide = findGuide((await params).alojamiento);
  const property = properties.find(item => item.slug === guide.property.slug);
  if (!property) notFound();

  const sections = [
    {
      id: "llegada", icon: "📍", title: "Llegada y salida",
      text: [
        "Ingreso desde las 3:00 p. m. y entrega de la casa antes de las 12:00 del mediodía. Comunica al encargado tu hora aproximada de llegada y coordina la entrega de la casa.",
        "Consulta la ubicación en las instrucciones de llegada de tu reserva. Si necesitas ayuda, escríbenos por el canal donde reservaste.",
      ],
    },
    { id: "wifi", icon: "📶", title: "Wi-Fi", text: [guide.wifi] },
    {
      id: "piscina", icon: "💧", title: "Piscina y jacuzzi",
      text: [
        guide.jacuzzi,
        "Para manejar los mandos de la piscina o el jacuzzi, consulta al encargado.",
        "El mantenimiento de la piscina se hace entre las 6:30 y las 7:00 a. m. Pregunta al encargado cuándo puedes usarla después de un tratamiento.",
        "Supervisa a los menores en todo momento. En el área de la piscina y el jacuzzi están prohibidos los clavados, la comida y los vasos de vidrio.",
      ],
    },
    {
      id: "seguridad", icon: "🌙", title: "Seguridad y convivencia",
      text: [
        "Antes de descansar, coordina con el encargado el cierre de la casa. El encargado señala dónde están los dos teclados portátiles. El grupo arma y desarma la alarma siguiendo el manual del mensaje de bienvenida. Cierra los vehículos y guarda los objetos de valor en las habitaciones.",
        "Mantén un volumen moderado. Después de las 11:00 p. m. evita el ruido elevado. No se permiten equipos de sonido profesionales ni pólvora.",
      ],
    },
    {
      id: "casa", icon: "🏡", title: "Cocina, aire y entretenimiento",
      text: [
        `${guide.kitchen} Puedes pedir leña al encargado. Si vas a usar carbón, tráelo contigo.`,
        guide.climate,
        "Usa el asador en la zona BBQ y vigila el fuego mientras esté encendido. Usa guantes térmicos para manipular partes calientes. Al terminar, deja de añadir combustible y avisa al encargado si quedan brasas. Espera a que las cenizas estén completamente frías antes de manipularlas.",
        ...(guide.billiard ? ["Coordina el encendido del horno de leña con el encargado. Usa guantes térmicos y utensilios largos. Mantén a los menores alejados de la boca del horno y deja que se enfríe antes de limpiarlo."] : []),
      ],
    },
    ...(guide.entertainment ? [{
      id: "entretenimiento", icon: "🎬", title: "Música y proyector",
      text: [
        "Conecta tu celular a la red Wi-Fi MERCUSYS del primer piso. Es abierta. El Roku Streambar está conectado a esa misma red.",
        "Para escuchar música, abre tu reproductor favorito. Pulsa el botón para enviar audio o elegir un dispositivo y selecciona Roku Casa Grande. Si el dispositivo no aparece, confirma que tu celular esté conectado a MERCUSYS y que la app permita enviar audio al Roku.",
        "Para ver YouTube, baja el telón con su control remoto y enciende el proyector con el suyo. El proyector ya está configurado. Abre YouTube en tu celular, toca el icono de transmitir y selecciona Roku Casa Grande.",
        "El proyector es de uso exclusivo en la noche. Durante el día, la luz impide ver bien la imagen.",
        "Al terminar, detén la transmisión. Si usaste el proyector, apágalo y sube el telón con sus controles. Si iniciaste sesión en alguna aplicación del Roku, ciérrala antes de entregar la casa.",
      ],
    }] : []),
    {
      id: "servicios", icon: "🧺", title: "Servicio doméstico",
      text: [
        "Si necesitas apoyo de cocina o aseo, solicita el contacto con anticipación. La tarifa habitual es de $100.000 COP por una jornada de ocho horas, según disponibilidad. Coordina la contratación y el pago con la persona que presta el servicio.",
      ],
    },
    {
      id: "agua-residuos", icon: "💧", title: "Agua y residuos",
      text: [
        "Usa agua del botellón para beber. El agua de la llave no es para consumo directo. Cada reserva incluye un botellón de cortesía. Cada adicional cuesta $25.000 COP. Solicítalo a la administración y el encargado lo entrega después de confirmar el pago.",
        "Toma duchas cortas y cierra la llave mientras enjabonas la loza. Ábrela solo para enjuagar. Si ves una fuga o una llave que gotea, avisa al encargado.",
        guide.waste,
        "Deposita el vidrio, el cartón, las latas y las botellas plásticas en la caneca acanalada de reciclaje. Deja los envases limpios y vacíos. Pregunta al encargado dónde depositar las sobras de comida y usa las papeleras del baño para los residuos sanitarios.",
        "Mantén las bolsas cerradas y guarda la comida. De noche, deja las bolsas y los alimentos dentro de la casa. Avisa al encargado cuando se llene la caneca para coordinar la recolección.",
      ],
    },
    {
      id: "visitas", icon: "🐾", title: "Mascotas y visitantes",
      text: [
        "Registra las mascotas antes de venir. Mantenlas bajo supervisión y fuera de las piscinas, jacuzzis, camas y muebles. Si prefieres que los perros de la finca estén en su corral, pídeselo al encargado.",
        "Coordina y registra las visitas antes de su ingreso. El pasadía cuesta $30.000 COP por persona y termina antes de las 8:00 p. m. Consulta con la administración si alguien desea quedarse más tiempo.",
      ],
    },
    ...(guide.billiard ? [{
      id: "billar", icon: "🎱", title: "Billar de tres bandas",
      text: ["Coordina el préstamo con el encargado. Antes de recibir los accesorios, revisa el estado de la mesa, toma las fotos, firma el acta y entrega el depósito de $300.000 COP."],
      links: [{ label: "Instrucciones del billar", href: "/huespedes/billar" }],
    }] : []),
    ...(guide.property.slug === guides["los-cucus"].property.slug && pingPongForms ? [{
      id: "ping-pong", icon: "🏓", title: "Ping-pong",
      text: ["Coordina el préstamo con el encargado. El depósito reembolsable es de $100.000 COP y se entrega en efectivo, Nequi, DaviPlata o por llave Bre-B, previa coordinación con el encargado. Arma la mesa para jugar en un lugar seco y a la sombra, y guárdala bajo techo al terminar."],
      links: [{ label: "Reglamento y actas de ping-pong", href: "/huespedes/ping-pong" }],
    }] : []),
  ];

  return (
    <main className="mx-auto max-w-4xl px-4 pb-16 pt-5 sm:px-6 sm:pt-8">
      <header className="relative isolate overflow-hidden rounded-3xl bg-[#214636] px-6 py-10 text-white sm:px-10 sm:py-14">
        <Image
          src={property.heroImage}
          alt=""
          fill
          priority
          sizes="(max-width: 896px) 100vw, 896px"
          className="-z-20 object-cover"
        />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-[#122b21]/80" />
        <p className="text-sm font-semibold text-[#dcf0d6]">Guía del huésped</p>
        <h1 className="mt-2 text-4xl font-bold tracking-tight sm:text-5xl">{guide.property.name}</h1>
        <p className="mt-3 max-w-lg text-base leading-relaxed">Bienvenido a nuestro refugio familiar en Anapoima. Siéntete en casa.</p>
      </header>

      <nav aria-label="Temas de la guía" className="my-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
        {sections.map(({ id, icon, title }) => (
          <a key={id} href={`#${id}`} className="flex min-h-12 items-center gap-2 rounded-xl bg-white px-3 py-2 text-sm font-semibold text-[#214636] shadow-sm hover:bg-[#edf3e9]">
            <span aria-hidden="true">{icon}</span>{title}
          </a>
        ))}
      </nav>

      <div className="grid gap-3">
        {sections.map(({ id, icon, title, text, links }) => (
          <section key={id} id={id} aria-labelledby={`${id}-titulo`} className="scroll-mt-24 rounded-2xl border border-[#dce6d9] bg-white p-5 sm:p-6">
            <h2 id={`${id}-titulo`} className="text-xl font-bold text-[#214636]">
              <span aria-hidden="true" className="mr-2">{icon}</span>{title}
            </h2>
            <div className="mt-2 max-w-prose space-y-2 leading-relaxed text-gray-700">
              {text.map(paragraph => <p key={paragraph}>{paragraph}</p>)}
            </div>
            {id === "llegada" && (
              <p id="contacto" className="mt-3 scroll-mt-24 font-semibold text-[#214636]">
                WhatsApp del encargado ·{" "}
                <Link href={`https://wa.me/57${guestContact.phone}`} className="underline underline-offset-4">
                  {guestContact.name} · +57 {guestContact.phone.slice(0, 3)} {guestContact.phone.slice(3, 6)} {guestContact.phone.slice(6)}
                </Link>
              </p>
            )}
            {links && links.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {links.map(({ label, href }) => <Link key={href} href={href} className={secondaryAction}>{label}</Link>)}
              </div>
            )}
          </section>
        ))}
      </div>
    </main>
  );
}
