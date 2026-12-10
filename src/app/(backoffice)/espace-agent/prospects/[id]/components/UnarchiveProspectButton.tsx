"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { UnarchiveModal } from "../../../shared/components/UnarchiveModal";

interface UnarchiveProspectButtonProps {
  parcoursId: string;
}

/**
 * Bouton « Désarchiver » de la page détail prospect, pendant d'`ArchiveProspectButton`.
 */
export function UnarchiveProspectButton({ parcoursId }: UnarchiveProspectButtonProps) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);

  // Le dossier revient dans le périmètre de l'agent : on reste sur la page.
  function handleSuccess() {
    setIsOpen(false);
    router.refresh();
  }

  return (
    <>
      <button type="button" className="fr-btn fr-btn--secondary" onClick={() => setIsOpen(true)}>
        <span className="fr-icon-inbox-archive-line fr-icon--sm fr-mr-2v" aria-hidden="true" />
        Désarchiver
      </button>

      <UnarchiveModal
        isOpen={isOpen}
        onClose={() => setIsOpen(false)}
        parcoursId={parcoursId}
        onSuccess={handleSuccess}
        description="Le dossier reviendra dans le suivi actif, à l'étape où il s'était arrêté."
      />
    </>
  );
}
