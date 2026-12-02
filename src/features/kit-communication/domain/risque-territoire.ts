import { getArticleDepartement } from "@/shared/utils/departements.utils";
import type { Coordinates } from "@/shared/types";

import type { TerritoireKit } from "./territoire";

export interface SecheresseClassee {
  /** Absent d'une reconnaissance que Géorisques n'a pas encore publiée. */
  codeNor: string | null;
  dateDebut: string;
  datePublicationJo: string;
}

export interface RisqueTerritoire {
  centre: Coordinates;
  echelle: TerritoireKit["type"];
  /** Sécheresses reconnues : arrêtés de la commune, ou épisodes distincts d'un EPCI ou d'un département. */
  total: number;
  /** Arrêtés de la commune, du plus récent au plus ancien ; vide pour un EPCI ou un département. */
  secheresses: SecheresseClassee[];
}

export const NB_SECHERESSES_AFFICHEES = 5;

// L'article connu des départements est celui du complément de nom (« de l'Indre ») : on en tire le lieu.
const LIEUX: Record<string, string> = {
  "du ": "dans le ",
  "de la ": "dans la ",
  "de l'": "dans l'",
  "des ": "dans les ",
  "de ": "à ",
};

/** Suite du titre « Risque argile », séparateur compris : « à Châteauroux », « dans l'Indre », « : CA Châteauroux Métropole ». */
export function suiteTitreRisque({ type, nom, code }: TerritoireKit): string {
  if (type === "commune") return ` à ${nom}`;
  if (type === "epci") return `\u00a0: ${nom}`;
  return ` ${LIEUX[getArticleDepartement(code)] ?? "dans le "}${nom}`;
}

/** Date d'un arrêté (« 2019-07-01 ») au format français. */
export function dateArrete(date: string): string {
  const [annee, mois, jour] = date.slice(0, 10).split("-");
  return `${jour}/${mois}/${annee}`;
}
