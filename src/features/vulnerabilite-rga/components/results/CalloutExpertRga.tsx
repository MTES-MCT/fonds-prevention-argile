"use client";

import Link from "next/link";
import { useMatomo } from "@/shared/components/Matomo/useMatomo";
import { MATOMO_EVENTS } from "@/shared/constants";
import { CALLOUT_EXPERT_TITLE, getCalloutExpertTexte } from "../../domain/value-objects/resultat-content.const";
import { useVulnerabiliteContext } from "../shared/VulnerabiliteContext";
import { ProfessionnelsAConsulter } from "./ProfessionnelsAConsulter";

interface CalloutExpertRgaProps {
  /** Le renvoi vers le simulateur d'éligibilité et la promesse de financement n'ont de sens que si le logement peut y prétendre. */
  eligibleFonds: boolean;
}

/**
 * Suite à donner après les fiches : ce simulateur n'est pas un diagnostic, voici à qui s'adresser.
 * Toujours affiché, quel que soit le résultat. Textes partagés avec le PDF (`resultat-content.const.ts`).
 */
export function CalloutExpertRga({ eligibleFonds }: CalloutExpertRgaProps) {
  const { trackEvent } = useMatomo();
  const { agent, urlSimulateurEligibilite = "/simulateur" } = useVulnerabiliteContext();

  return (
    <section className="fr-callout fr-icon-info-line fr-callout--blue-ecume fr-my-6w">
      <h2 className="fr-callout__title">{CALLOUT_EXPERT_TITLE}</h2>
      <p className="fr-callout__text whitespace-pre-line">{getCalloutExpertTexte(eligibleFonds)}</p>
      {eligibleFonds && (
        <Link
          href={urlSimulateurEligibilite}
          className="fr-btn fr-btn--secondary fr-mt-2w"
          // Pas de trace pour l'agent : il n'est pas le visiteur du simulateur.
          onClick={() => !agent && trackEvent(MATOMO_EVENTS.VULNERABILITE_CTA_ELIGIBILITE)}>
          Vérifier mon éligibilité au Fonds Prévention Argile
        </Link>
      )}
      <ProfessionnelsAConsulter />
    </section>
  );
}
