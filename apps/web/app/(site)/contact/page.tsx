import type { Metadata } from "next";
import Infos from "@/components/Infos";

export const metadata: Metadata = {
  title: "Nous contacter — La Casbah",
  description: "Horaires, adresse, accès et réservation de La Casbah à Roissy-en-Brie.",
};

export default function Page() {
  return <Infos />;
}
