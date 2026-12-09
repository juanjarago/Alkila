import type { Metadata } from "next";
import GuestRegistration from "./GuestRegistration";

export const metadata: Metadata = {
  title: "Registro de huéspedes | Los Cucús",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function RegistrationPage() {
  return <GuestRegistration />;
}
