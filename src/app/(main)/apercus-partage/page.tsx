import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ApercusPartage } from "@/features/seo/components/ApercusPartage";
import { APERCUS_PARTAGE_URL, estApercusPartageActif } from "@/shared/seo/apercus-disponibilite";
import { construireMetadata } from "@/shared/seo/metadata";

import { listerPagesAControler, listerPagesALaDemande } from "./pages-a-controler";

export const metadata: Metadata = construireMetadata({
  titre: "Aperçus de partage",
  description: "Outil interne : contrôle du titre, du texte et de l'image affichés quand un lien du site est partagé.",
  chemin: APERCUS_PARTAGE_URL,
  robots: "noindex, nofollow",
});

/** Outil de recette, absent de la production : ce que montre chaque page une fois son lien partagé. */
export default function ApercusPartagePage() {
  if (!estApercusPartageActif()) notFound();

  return (
    <div className="fr-container fr-py-6w">
      <h1>Aperçus de partage</h1>
      <p className="fr-text--lead">
        Ce que voit une personne qui reçoit un lien du site sur WhatsApp, LinkedIn, Facebook ou X. Chaque carte est
        relue depuis la page réelle, puis contrôlée.
      </p>
      <p className="fr-text--sm fr-mb-4w">
        Page réservée à la recette, absente de la production. Les pages de territoire sortent d'un même gabarit : un
        exemple de chaque est contrôlé d'office, la liste déroulante propose les autres départements.
      </p>
      <ApercusPartage aLaDemande={listerPagesALaDemande()} groupes={listerPagesAControler()} />
    </div>
  );
}
