import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";

import { PageKit } from "@/features/kit-communication/components/PageKit";
import { titreTerritoire } from "@/features/kit-communication/domain/etat-kit";
import { urlKitTerritoire } from "@/features/kit-communication/domain/kit-routes";
import { trouverPageHabitants } from "@/features/kit-communication/services/page-habitants.service";
import { trouverStructuresLocales } from "@/features/kit-communication/services/structures-locales.service";
import { trouverKitTerritoire } from "@/features/kit-communication/services/territoire-kit.service";

import content from "../content/content.json";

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

  const title = `Kit de communication – ${titreTerritoire(kit.territoire)} | Fonds Prévention Argile`;
  return {
    title,
    description: content.meta.description,
    alternates: { canonical: urlKitTerritoire(kit.territoire) },
    // Seuls les kits des départements pilotes sont indexés : les autres répètent le kit générique.
    robots: { index: kit.territoire.type === "departement" && kit.etat === "pilote", follow: true },
    openGraph: { title, description: content.meta.description, type: "website" },
  };
}

export default async function KitTerritoirePage({ params }: KitTerritoirePageProps) {
  const { slug } = await params;
  const kit = trouverKitTerritoire(slug);
  if (!kit) notFound();
  if (slug !== kit.slug) permanentRedirect(urlKitTerritoire(kit.territoire));

  const pilote = kit.etat === "pilote";
  const structures = pilote ? await trouverStructuresLocales(kit.territoire) : [];
  const pageHabitants = pilote ? trouverPageHabitants(kit.territoire) : null;

  return <PageKit territoire={kit.territoire} etat={kit.etat} structures={structures} pageHabitants={pageHabitants} />;
}
