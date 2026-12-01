import type { ReactNode } from "react";

import { BandeauWebinaire } from "@/features/kit-communication/components/BandeauWebinaire";

import content from "./content/content.json";

export default function KitDeCommunicationLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <BandeauWebinaire textes={content.webinaire.bandeau} />
      {children}
    </>
  );
}
