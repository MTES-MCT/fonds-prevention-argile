import type { Metadata } from "next";

import { PageKit } from "@/features/kit-communication/components/PageKit";

import content from "./content/content.json";

export const metadata: Metadata = {
  title: content.meta.title,
  description: content.meta.description,
  openGraph: { title: content.meta.title, description: content.meta.description, type: "website" },
};

export default function KitGeneriquePage() {
  return <PageKit territoire={null} etat="generique" />;
}
