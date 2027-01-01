import type { Metadata } from "next";
import Offrir from "@/components/Offrir";

export const metadata: Metadata = {
  title: "Cartes cadeaux — La Casbah",
  description: "Offrir une carte cadeau La Casbah : un hammam, un dîner, ou les deux.",
};

export default function Page() {
  return <Offrir />;
}
