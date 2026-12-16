import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { AuditPages } from "@/features/seo/components/AuditPages";
import { AUDIT_PAGES_URL, estAuditPagesActif } from "@/shared/seo/audit-disponibilite";
import { construireMetadata } from "@/shared/seo/metadata";

import { listerPagesAControler, listerPagesALaDemande } from "./pages-a-controler";

export const metadata: Metadata = construireMetadata({
  titre: "Audit des pages",
  description: "Outil interne : aperçu de partage et relevé de référencement de chaque page publique du site.",
  chemin: AUDIT_PAGES_URL,
  robots: "noindex, nofollow",
});

/** Outil de recette, absent de la production : l'aperçu de partage et le référencement de chaque page. */
export default function AuditPagesPage() {
  if (!estAuditPagesActif()) notFound();

  return (
    <div className="fr-container fr-py-6w">
      <h1>Audit des pages</h1>
      <p className="fr-text--lead">
        Ce que voit une personne qui reçoit un lien du site sur WhatsApp, LinkedIn, Facebook ou X, et ce qu'un moteur de
        recherche lit de la page. Chaque page est relue telle qu'elle est servie, puis contrôlée.
      </p>
      <p className="fr-text--sm fr-mb-4w">
        Page réservée à la recette, absente de la production. Les pages de territoire sortent d'un même gabarit : un
        exemple de chaque est contrôlé d'office, le menu propose les autres départements, lus une fois choisis.
      </p>
      {/* Le composant lit la page choisie dans l'adresse : sans cette frontière, le rendu statique échoue. */}
      <Suspense>
        <AuditPages aLaDemande={listerPagesALaDemande()} groupes={listerPagesAControler()} />
      </Suspense>
    </div>
  );
}
