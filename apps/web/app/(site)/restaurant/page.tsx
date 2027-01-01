import type { Metadata } from "next";
import Table from "@/components/Table";

export const metadata: Metadata = {
  title: "Le restaurant — La Casbah",
  description: "Brochettes, tagines et couscous à Roissy-en-Brie : la carte et la formule déjeuner.",
};

export default function Page() {
  return <Table />;
}
