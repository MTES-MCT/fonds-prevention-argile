import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PageOutil } from "@/features/kit-communication/components/PageOutil";
import { OUTILS_LIVRES, urlOutilKit } from "@/features/kit-communication/domain/kit-routes";
import { trouverOutil } from "@/features/kit-communication/domain/outils-kit";

import { CONTENUS_OUTILS } from "../content";
import { construireMetadata } from "@/shared/seo/metadata";
import { IMAGE_PARTAGE_KIT, descriptionPartageOutil } from "@/features/kit-communication/domain/image-partage-kit";

interface OutilPageProps {
  params: Promise<{ outil: string }>;
}

export const dynamicParams = false;

export function generateStaticParams() {
  return OUTILS_LIVRES.map((outil) => ({ outil }));
}

export async function generateMetadata({ params }: OutilPageProps): Promise<Metadata> {
  const { outil } = await params;
  const catalogue = trouverOutil(outil);
  if (!catalogue) return {};

  return construireMetadata({
    titre: `${catalogue.outil.title} – Kit de communication`,
    description: descriptionPartageOutil(catalogue.outil.text),
    chemin: urlOutilKit(outil),
    image: IMAGE_PARTAGE_KIT,
  });
}

export default async function OutilPage({ params }: OutilPageProps) {
  const { outil } = await params;
  const contenu = CONTENUS_OUTILS[outil];
  if (!contenu) notFound();

  return <PageOutil outil={outil} contenu={contenu} territoire={null} etat="generique" />;
}
