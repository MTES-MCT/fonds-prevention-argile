import content from "@/app/(main)/kit-de-communication/territoire/content/content.json";
import { getDepartementName } from "@/shared/constants/departements.constants";

import type { EtatKit } from "./etat-kit";
import { lieuDepartement } from "./risque-territoire";
import { valeursDesChamps, type StructureLocale } from "./structure-locale";
import type { TerritoireKit } from "./territoire";

export const CATEGORIES_OUTILS = content.outils.categories;

export type CategorieOutils = (typeof CATEGORIES_OUTILS)[number];
export type OutilKit = CategorieOutils["outils"][number];

/** Outil du catalogue et sa catégorie, d'après son identifiant. */
export function trouverOutil(id: string): { outil: OutilKit; categorie: CategorieOutils } | null {
  for (const categorie of CATEGORIES_OUTILS) {
    const outil = categorie.outils.find((candidat) => candidat.id === id);
    if (outil) return { outil, categorie };
  }
  return null;
}

/** Valeurs des champs entre crochets pour un territoire : la structure locale, puis le département et la commune d'un territoire éligible. */
export function valeursDuTerritoire(
  territoire: TerritoireKit | null,
  etat: EtatKit,
  structures: StructureLocale[]
): Record<string, string> {
  const valeurs = valeursDesChamps(structures);
  const code = territoire?.codesDepartement[0];
  if (etat !== "pilote" || !code) return valeurs;

  return {
    ...valeurs,
    "[dans votre département]": lieuDepartement(code, getDepartementName(code)),
    ...(territoire.type === "commune" && { "[nom de la commune]": territoire.nom }),
  };
}
