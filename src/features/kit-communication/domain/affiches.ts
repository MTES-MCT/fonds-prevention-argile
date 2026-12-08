import affichesLivrees from "../data/affiches.json";
import type { TerritoireKit } from "./territoire";

export const DOSSIER_PDF_AFFICHES = "/documents/kit-de-communication/affiches";
export const DOSSIER_APERCUS_AFFICHES = "/images/kit-de-communication/affiches";

/** Fichier généré par `pnpm kit:generate-affiches` : une entrée par département dont le PDF est déposé. */
export type AffichesLivrees = Record<string, { poids: number; largeur: number; hauteur: number }>;

export interface AfficheKit {
  codeDepartement: string;
  pdf: string;
  apercu: string;
  largeur: number;
  hauteur: number;
  poids: number;
}

export const AFFICHES_LIVREES: AffichesLivrees = affichesLivrees;

/** Adresse du PDF d'un département, que le fichier soit déjà déposé ou non. */
export function urlAffichePdf(codeDepartement: string): string {
  return `${DOSSIER_PDF_AFFICHES}/affiche-${codeDepartement}.pdf`;
}

/** Affiche du département du territoire ; rien tant que son PDF n'est pas livré, pour ne pas mener à une page 404. */
export function afficheDuTerritoire(
  territoire: TerritoireKit | null,
  affiches: AffichesLivrees = AFFICHES_LIVREES
): AfficheKit | null {
  const codeDepartement = territoire?.codesDepartement.find((code) => code in affiches);
  if (!codeDepartement) return null;

  return {
    codeDepartement,
    pdf: urlAffichePdf(codeDepartement),
    apercu: `${DOSSIER_APERCUS_AFFICHES}/affiche-${codeDepartement}.jpg`,
    ...affiches[codeDepartement],
  };
}

/** « 4,1 Mo », « 624 Ko » : le poids annoncé à côté d'un lien de téléchargement. */
export function formaterPoids(octets: number): string {
  if (octets < 1_000_000) return `${Math.round(octets / 1_000)} Ko`;
  return `${(octets / 1_000_000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} Mo`;
}
