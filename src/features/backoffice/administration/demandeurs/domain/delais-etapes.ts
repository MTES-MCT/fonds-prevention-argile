import { DSStatus } from "@/shared/domain/value-objects/ds-status.enum";
import { StatutValidationAmo } from "@/shared/domain/value-objects/statut-validation-amo.enum";
import { Step } from "@/shared/domain/value-objects/step.enum";
import type { UserWithParcoursDetails } from "./types/user-with-parcours.types";

const MS_PAR_JOUR = 24 * 60 * 60 * 1000;

type DateBorne = Date | null | undefined;

interface EtapeDelai {
  id: string;
  label: string;
  /** Étape du parcours pendant laquelle ce délai court. */
  etapeParcours: Step;
  definition: string;
  bornes: (user: UserWithParcoursDetails) => { debut: DateBorne; fin: DateBorne };
}

export interface DelaiEtape {
  id: string;
  label: string;
  etapeParcours: Step;
  definition: string;
  /** `null` quand aucun demandeur n'a les deux bornes : ce n'est pas un délai de 0 jour. */
  jours: number | null;
  effectif: number;
}

// La validation AMO ouvre l'étape ; en autonomie, c'est le choix de poursuivre sans AMO.
function ouvertureEligibilite(user: UserWithParcoursDetails): DateBorne {
  const validation = user.amoValidation;
  if (validation?.statut === StatutValidationAmo.LOGEMENT_ELIGIBLE) return validation.valideeAt;
  if (validation?.statut === StatutValidationAmo.SANS_AMO) return validation.choisieAt;
  return null;
}

// Un refus de la DDT a aussi une date de décision, mais n'ouvre pas le diagnostic.
function acceptationEligibilite(user: UserWithParcoursDetails): DateBorne {
  const eligibilite = user.dossiers.eligibilite;
  return eligibilite?.dsStatus === DSStatus.ACCEPTE ? eligibilite.processedAt : null;
}

// Libellé, définition et bornes vivent ensemble : l'écran ne peut pas décrire autre chose que le calcul.
export const ETAPES_DELAIS: readonly EtapeDelai[] = [
  {
    id: "choix-amo",
    etapeParcours: Step.CHOIX_AMO,
    label: "Choix AMO",
    definition: "de l'inscription au choix de l'AMO, à son attribution automatique ou au choix de poursuivre sans AMO",
    bornes: (u) => ({ debut: u.parcours?.createdAt, fin: u.amoValidation?.choisieAt }),
  },
  {
    id: "validation-amo",
    etapeParcours: Step.CHOIX_AMO,
    label: "Validation AMO",
    definition: "du choix de l'AMO à sa réponse, que le logement soit jugé éligible ou non",
    bornes: (u) => ({ debut: u.amoValidation?.choisieAt, fin: u.amoValidation?.valideeAt }),
  },
  {
    id: "depot-eligibilite",
    etapeParcours: Step.ELIGIBILITE,
    label: "Dépôt éligibilité",
    definition:
      "du moment où le demandeur peut déposer son dossier d'éligibilité (validation de l'AMO, ou choix de poursuivre sans AMO) à son dépôt",
    bornes: (u) => ({ debut: ouvertureEligibilite(u), fin: u.dossiers.eligibilite?.submittedAt }),
  },
  {
    id: "instruction-eligibilite",
    etapeParcours: Step.ELIGIBILITE,
    label: "Instruction éligibilité",
    definition:
      "du dépôt du dossier d'éligibilité à la décision de la DDT (acceptation, refus ou classement sans suite)",
    bornes: (u) => ({ debut: u.dossiers.eligibilite?.submittedAt, fin: u.dossiers.eligibilite?.processedAt }),
  },
  {
    id: "diagnostic",
    etapeParcours: Step.DIAGNOSTIC,
    label: "Diag.",
    definition: "de l'acceptation de l'éligibilité par la DDT au dépôt de la demande de paiement du diagnostic",
    bornes: (u) => ({ debut: acceptationEligibilite(u), fin: u.dossiers.diagnostic?.submittedAt }),
  },
  {
    id: "devis",
    etapeParcours: Step.DEVIS,
    label: "Devis",
    definition: "du dépôt de la demande de paiement du diagnostic au dépôt des devis",
    bornes: (u) => ({ debut: u.dossiers.diagnostic?.submittedAt, fin: u.dossiers.devis?.submittedAt }),
  },
  {
    id: "factures",
    etapeParcours: Step.FACTURES,
    label: "Factures",
    definition: "du dépôt des devis au dépôt des factures",
    bornes: (u) => ({ debut: u.dossiers.devis?.submittedAt, fin: u.dossiers.factures?.submittedAt }),
  },
];

function joursEntre(debut: Date, fin: Date): number {
  return Math.max(0, Math.round((fin.getTime() - debut.getTime()) / MS_PAR_JOUR));
}

/** Délai moyen de chaque étape, sur les seuls demandeurs qui en ont franchi les deux bornes. */
export function calculerDelaisParEtape(users: UserWithParcoursDetails[]): DelaiEtape[] {
  return ETAPES_DELAIS.map(({ id, label, etapeParcours, definition, bornes }) => {
    const durees: number[] = [];
    for (const user of users) {
      if (!user.parcours) continue;
      const { debut, fin } = bornes(user);
      if (debut && fin) durees.push(joursEntre(debut, fin));
    }
    const jours = durees.length > 0 ? Math.round(durees.reduce((a, b) => a + b, 0) / durees.length) : null;
    return { id, label, etapeParcours, definition, jours, effectif: durees.length };
  });
}
