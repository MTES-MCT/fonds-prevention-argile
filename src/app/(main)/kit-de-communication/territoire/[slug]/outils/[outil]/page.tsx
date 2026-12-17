import type { Metadata } from "next";
import { notFound, permanentRedirect, redirect } from "next/navigation";

import { PageOutil } from "@/features/kit-communication/components/PageOutil";
import { titreTerritoire } from "@/features/kit-communication/domain/etat-kit";
import { urlKitTerritoire, urlOutilKit } from "@/features/kit-communication/domain/kit-routes";
import { trouverOutil } from "@/features/kit-communication/domain/outils-kit";
import { trouverStructuresLocales } from "@/features/kit-communication/services/structures-locales.service";
import { trouverKitTerritoire } from "@/features/kit-communication/services/territoire-kit.service";

import { CONTENUS_OUTILS } from "../../../../outils/content";
import { construireMetadata } from "@/shared/seo/metadata";
import { IMAGE_PARTAGE_KIT, descriptionPartageOutil } from "@/features/kit-communication/domain/image-partage-kit";

interface OutilTerritoirePageProps {
  params: Promise<{ slug: string; outil: string }>;
}

// Rendu à la première visite puis gardé un jour, comme le kit du territoire.
export const revalidate = 86400;

export function generateStaticParams() {
  return [];
}

export async function generateMetadata({ params }: OutilTerritoirePageProps): Promise<Metadata> {
  const { slug, outil } = await params;
  const kit = trouverKitTerritoire(slug);
  const catalogue = trouverOutil(outil);
  if (!kit || !catalogue) return {};

  return construireMetadata({
    titre: `${catalogue.outil.title} – ${titreTerritoire(kit.territoire)}`,
    description: descriptionPartageOutil(catalogue.outil.text),
    chemin: urlOutilKit(outil),
    image: IMAGE_PARTAGE_KIT,
    // La version d'un territoire répète la page générique de l'outil.
    robots: { index: false, follow: true },
  });
}

export default async function OutilTerritoirePage({ params }: OutilTerritoirePageProps) {
  const { slug, outil } = await params;
  const kit = trouverKitTerritoire(slug);
  const contenu = CONTENUS_OUTILS[outil];
  if (!kit || !contenu) notFound();
  if (slug !== kit.slug) permanentRedirect(urlOutilKit(outil, kit.territoire));
  // Hors expérimentation, le kit ne propose pas le catalogue d'outils : retour à sa page.
  if (kit.etat !== "pilote") redirect(urlKitTerritoire(kit.territoire));

  const structures = await trouverStructuresLocales(kit.territoire);

  return (
    <PageOutil outil={outil} contenu={contenu} territoire={kit.territoire} etat={kit.etat} structures={structures} />
  );
}
