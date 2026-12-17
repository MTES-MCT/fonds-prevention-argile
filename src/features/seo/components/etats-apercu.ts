import type { NiveauAlerte } from "../domain/apercu-partage";

export type EtatControle = NiveauAlerte | "conforme";

export const BADGES: Record<EtatControle, string> = {
  conforme: "fr-badge fr-badge--sm fr-badge--success",
  erreur: "fr-badge fr-badge--sm fr-badge--error",
  avertissement: "fr-badge fr-badge--sm fr-badge--warning",
  info: "fr-badge fr-badge--sm fr-badge--info",
};

export const LIBELLES: Record<EtatControle, string> = {
  conforme: "Conforme",
  erreur: "À corriger",
  avertissement: "À revoir",
  info: "À savoir",
};
