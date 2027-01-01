import type { Metadata } from "next";
import Bains from "@/components/Bains";

export const metadata: Metadata = {
  title: "Le hammam — La Casbah",
  description: "Hammam, sauna et bain froid à Roissy-en-Brie : les offres, les prix et la réservation.",
};

export default function Page() {
  return <Bains />;
}
