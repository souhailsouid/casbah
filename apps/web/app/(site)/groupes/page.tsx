import type { Metadata } from "next";
import Groupes from "@/components/Groupes";

export const metadata: Metadata = {
  title: "Groupes et entreprises — La Casbah",
  description: "Privatiser le hammam La Casbah : groupes, EVJF et comités d'entreprise, devis sous 24 h.",
};

export default function Page() {
  return <Groupes />;
}
