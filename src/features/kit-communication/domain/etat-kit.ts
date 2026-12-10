import type { TerritoireKit } from "./territoire";

/** Variante de la page kit : sans territoire, dans un département de l'expérimentation, ou en dehors. */
export type EtatKit = "generique" | "pilote" | "hors";

/** Une intercommunalité à cheval sur deux départements est éligible dès que l'un d'eux est pilote. */
export function etatDuKit(territoire: TerritoireKit | null, codesPilotes: string[]): EtatKit {
  if (!territoire) return "generique";
  return territoire.codesDepartement.some((code) => codesPilotes.includes(code)) ? "pilote" : "hors";
}

/** « Châteauroux (36) » : le nom suivi de son ou ses départements ; un département porte déjà le sien. */
export function titreTerritoire(territoire: TerritoireKit): string {
  return `${territoire.nom} (${territoire.codesDepartement.join(", ")})`;
}
