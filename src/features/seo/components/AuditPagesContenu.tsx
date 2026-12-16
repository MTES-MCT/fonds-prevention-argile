import { Suspense } from "react";

import { listerPagesAControler, listerPagesALaDemande } from "../services/pages-a-controler";
import { AuditPages } from "./AuditPages";

/** Corps de la page d'administration : la note de portée, puis l'outil. */
export function AuditPagesContenu() {
  return (
    <>
      <p className="fr-text--sm fr-mb-4w">
        Seules des pages publiques sont lues, sans la session de l&apos;agent. Les pages de territoire sortent d&apos;un
        même gabarit : un exemple de chaque est contrôlé d&apos;office, le menu propose les autres départements, lus une
        fois choisis.
      </p>
      {/* Le composant lit la page choisie dans l'adresse : frontière exigée dès qu'une page est rendue en statique. */}
      <Suspense>
        <AuditPages aLaDemande={listerPagesALaDemande()} groupes={listerPagesAControler()} />
      </Suspense>
    </>
  );
}

export const ACCROCHE_AUDIT_PAGES =
  "Ce que voit une personne qui reçoit un lien du site sur WhatsApp, LinkedIn, Facebook ou X, et ce qu'un moteur de recherche lit de la page. Chaque page est relue telle qu'elle est servie à un visiteur anonyme, puis contrôlée.";
