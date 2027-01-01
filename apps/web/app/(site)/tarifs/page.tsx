import type { Metadata } from "next";
import Tarifs from "@/components/Tarifs";

export const metadata: Metadata = {
  title: "Tarifs et formules — La Casbah",
  description: "Les tarifs et formules de La Casbah, hammam et spa à Roissy-en-Brie.",
};

export default function Page() {
  return <Tarifs />;
}
