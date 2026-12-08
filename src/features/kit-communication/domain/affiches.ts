import affichesLivrees from "../data/affiches.json";
import logosLivres from "../data/logos-structures.json";
import { normaliser } from "./index-territoires";
import type { TerritoireKit } from "./territoire";

export const DOSSIER_PDF_AFFICHES = "/documents/kit-de-communication/affiches";
export const DOSSIER_APERCUS_AFFICHES = "/images/kit-de-communication/affiches";
export const DOSSIER_LOGOS_STRUCTURES = "/images/kit-de-communication/logos";

// Clé de l'affiche sans structure locale, servie là où le département n'a pas la sienne.
export const AFFICHE_GENERIQUE = "generique";

/** Fichier généré par `pnpm kit:generate-affiches` : une entrée par PDF déposé, département ou affiche générique. */
export type AffichesLivrees = Record<
  string,
  { poids: number; largeur: number; hauteur: number; poidsImpression?: number }
>;

// Fond de l'affiche générique à 300 points par pouce, sur lequel le navigateur écrit le bandeau de la structure.
export const FOND_AFFICHE_GENERIQUE = `${DOSSIER_APERCUS_AFFICHES}/affiche-${AFFICHE_GENERIQUE}-impression.jpg`;

/** Part de la hauteur de l'affiche générique qu'occupe son bandeau orange, laissé vide dans le PDF. */
export const HAUTEUR_BANDEAU_AFFICHE = 0.0849;

export interface AfficheKit {
  /** Absent pour l'affiche générique. */
  codeDepartement: string | null;
  pdf: string;
  apercu: string;
  largeur: number;
  hauteur: number;
  poids: number;
  /** Poids du fond d'impression : celui du PDF composé dans le navigateur, à peu de chose près. */
  poidsImpression?: number;
}

export const AFFICHES_LIVREES: AffichesLivrees = affichesLivrees;

/** Adresse du PDF d'un département ou de l'affiche générique, que le fichier soit déjà déposé ou non. */
export function urlAffichePdf(cle: string): string {
  return `${DOSSIER_PDF_AFFICHES}/affiche-${cle}.pdf`;
}

/** Affiche du département du territoire, à défaut l'affiche générique ; rien si aucune n'est livrée, plutôt qu'un lien mort. */
export function afficheDuTerritoire(
  territoire: TerritoireKit | null,
  affiches: AffichesLivrees = AFFICHES_LIVREES
): AfficheKit | null {
  const codeDepartement = territoire?.codesDepartement.find((code) => code in affiches) ?? null;
  const cle = codeDepartement ?? AFFICHE_GENERIQUE;
  if (!(cle in affiches)) return null;

  return {
    codeDepartement,
    pdf: urlAffichePdf(cle),
    apercu: `${DOSSIER_APERCUS_AFFICHES}/affiche-${cle}.jpg`,
    ...affiches[cle],
  };
}

/** Fichier généré par `pnpm kit:generate-affiches` : un logo par structure ou par réseau, avec ses dimensions. */
export type LogosLivres = readonly { fichier: string; largeur: number; hauteur: number }[];

export interface LogoStructure {
  url: string;
  largeur: number;
  hauteur: number;
}

/** Logo d'une structure, rangé sous son nom, à défaut sous celui de son réseau (« Adil 32 » : `adil-32.png`, sinon `adil.png`). */
export function logoDeLaStructure(nom: string, logos: LogosLivres = logosLivres): LogoStructure | null {
  const cle = normaliser(nom).replace(/ /g, "-");
  const [logo] = logos
    .filter(({ fichier }) => {
      const prefixe = fichier.replace(/\.png$/, "");
      return cle === prefixe || cle.startsWith(`${prefixe}-`);
    })
    .sort((a, b) => b.fichier.length - a.fichier.length);

  return logo
    ? { url: `${DOSSIER_LOGOS_STRUCTURES}/${logo.fichier}`, largeur: logo.largeur, hauteur: logo.hauteur }
    : null;
}

/** « 4,1 Mo », « 624 Ko » : le poids annoncé à côté d'un lien de téléchargement. */
export function formaterPoids(octets: number): string {
  if (octets < 1_000_000) return `${Math.round(octets / 1_000)} Ko`;
  return `${(octets / 1_000_000).toLocaleString("fr-FR", { maximumFractionDigits: 1 })} Mo`;
}
