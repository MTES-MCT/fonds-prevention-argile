import { Suspense } from "react";

import { listerPagesAControler, listerPagesALaDemande } from "../services/pages-a-controler";
import { AuditPages } from "./AuditPages";

/** Corps commun à la page de recette et à celle de l'administration. */
export function AuditPagesContenu({ portee }: { portee: string }) {
  return (
    <>
      <p className="fr-text--sm fr-mb-4w">
        {portee} Les pages de territoire sortent d&apos;un même gabarit : un exemple de chaque est contrôlé
        d&apos;office, le menu propose les autres départements, lus une fois choisis.
      </p>
      {/* Le composant lit la page choisie dans l'adresse : sans cette frontière, le rendu statique échoue. */}
      <Suspense>
        <AuditPages aLaDemande={listerPagesALaDemande()} groupes={listerPagesAControler()} />
      </Suspense>
    </>
  );
}

export const ACCROCHE_AUDIT_PAGES =
  "Ce que voit une personne qui reçoit un lien du site sur WhatsApp, LinkedIn, Facebook ou X, et ce qu'un moteur de recherche lit de la page. Chaque page est relue telle qu'elle est servie à un visiteur anonyme, puis contrôlée.";
