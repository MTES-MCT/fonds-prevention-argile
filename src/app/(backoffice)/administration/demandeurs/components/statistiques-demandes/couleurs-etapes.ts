import { Step } from "@/shared/domain/value-objects/step.enum";

// Une étape garde la même couleur dans tous les blocs « par étape ». Gris = invitation, hors des 5 numérotées.
export const COULEURS_ETAPES: Record<Step, string> = {
  [Step.INVITATION]: "#C1C1C1",
  [Step.CHOIX_AMO]: "#BAFAEE",
  [Step.ELIGIBILITE]: "#8BF8E7",
  [Step.DIAGNOSTIC]: "#79E7D5",
  [Step.DEVIS]: "#5BB5A7",
  [Step.FACTURES]: "#009081",
};
