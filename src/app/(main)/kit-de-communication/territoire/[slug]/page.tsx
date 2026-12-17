import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";

import { PageKit } from "@/features/kit-communication/components/PageKit";
import { titreTerritoire } from "@/features/kit-communication/domain/etat-kit";
import { urlKitTerritoire } from "@/features/kit-communication/domain/kit-routes";
import { trouverPageHabitants } from "@/features/kit-communication/services/page-habitants.service";
import { trouverRisqueTerritoire } from "@/features/kit-communication/services/risque-territoire.service";
import { trouverStructuresLocales } from "@/features/kit-communication/services/structures-locales.service";
import { trouverKitTerritoire } from "@/features/kit-communication/services/territoire-kit.service";

import content from "../content/content.json";
import { construireMetadata } from "@/shared/seo/metadata";
import { IMAGE_PARTAGE_KIT } from "@/features/kit-communication/domain/image-partage-kit";

interface KitTerritoirePageProps {
  params: Promise<{ slug: string }>;
}

// Rendu à la première visite puis gardé un jour : toute commune de France a sa page, aucune n'est construite d'avance.
export const revalidate = 86400;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: KitTerritoirePageProps): Promise<Metadata> {
  const kit = trouverKitTerritoire((await params).slug);
  if (!kit) return {};

  return construireMetadata({
    titre: `Kit de communication – ${titreTerritoire(kit.territoire)}`,
    description: content.meta.description,
    chemin: urlKitTerritoire(kit.territoire),
    image: IMAGE_PARTAGE_KIT,
    // Seuls les kits des départements pilotes sont indexés : les autres répètent le kit générique.
    robots: { index: kit.territoire.type === "departement" && kit.etat === "pilote", follow: true },
  });
}

export default async function KitTerritoirePage({ params }: KitTerritoirePageProps) {
  const { slug } = await params;
  const kit = trouverKitTerritoire(slug);
  if (!kit) notFound();
  if (slug !== kit.slug) permanentRedirect(urlKitTerritoire(kit.territoire));

  if (kit.etat !== "pilote") return <PageKit territoire={kit.territoire} etat={kit.etat} />;

  const [structures, risque] = await Promise.all([
    trouverStructuresLocales(kit.territoire),
    trouverRisqueTerritoire(kit.territoire),
  ]);

  return (
    <PageKit
      territoire={kit.territoire}
      etat={kit.etat}
      structures={structures}
      pageHabitants={trouverPageHabitants(kit.territoire)}
      risque={risque}
    />
  );
}
