import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PageOutil } from "@/features/kit-communication/components/PageOutil";
import { OUTILS_LIVRES, urlOutilKit } from "@/features/kit-communication/domain/kit-routes";
import { trouverOutil } from "@/features/kit-communication/domain/outils-kit";

import { CONTENUS_OUTILS } from "../content";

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

  const title = `${catalogue.outil.title} – Kit de communication | Fonds Prévention Argile`;
  return { title, description: catalogue.outil.text, alternates: { canonical: urlOutilKit(outil) } };
}

export default async function OutilPage({ params }: OutilPageProps) {
  const { outil } = await params;
  const contenu = CONTENUS_OUTILS[outil];
  if (!contenu) notFound();

  return <PageOutil outil={outil} contenu={contenu} territoire={null} etat="generique" />;
}
