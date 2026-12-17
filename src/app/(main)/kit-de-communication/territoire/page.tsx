import type { Metadata } from "next";

import { PageKit } from "@/features/kit-communication/components/PageKit";

import content from "./content/content.json";
import { construireMetadata } from "@/shared/seo/metadata";
import { IMAGE_PARTAGE_KIT } from "@/features/kit-communication/domain/image-partage-kit";
import { KIT_TERRITOIRE_URL } from "@/features/kit-communication/domain/kit-routes";

export const metadata: Metadata = construireMetadata({
  titre: content.meta.title,
  description: content.meta.description,
  chemin: KIT_TERRITOIRE_URL,
  image: IMAGE_PARTAGE_KIT,
});

export default function KitGeneriquePage() {
  return <PageKit territoire={null} etat="generique" />;
}
