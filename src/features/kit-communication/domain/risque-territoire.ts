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
  "de la ": "en ",
  "de l'": "dans l'",
  "des ": "dans les ",
  "de ": "en ",
};
// Sans article, un département se dit « en » (« en Meurthe-et-Moselle »), sauf ces deux-là.
const DEPARTEMENTS_EN_A = ["75", "976"];

/** « dans l'Indre », « en Dordogne », « à Paris ». */
export function lieuDepartement(code: string, nom: string): string {
  if (DEPARTEMENTS_EN_A.includes(code)) return `à ${nom}`;
  return `${LIEUX[getArticleDepartement(code)] ?? "dans le "}${nom}`;
}

/** « à Châteauroux », « au Blanc », « aux Ulis » : l'article d'une commune se contracte avec « à ». */
export function lieuCommune(nom: string): string {
  if (nom.startsWith("Le ")) return `au ${nom.slice(3)}`;
  if (nom.startsWith("Les ")) return `aux ${nom.slice(4)}`;
  return `à ${nom}`;
}

/** Suite du titre « Risque argile », séparateur compris : « à Châteauroux », « dans l'Indre », « : CA Châteauroux Métropole ». */
export function suiteTitreRisque({ type, nom, code }: TerritoireKit): string {
  if (type === "commune") return ` ${lieuCommune(nom)}`;
  if (type === "epci") return `\u00a0: ${nom}`;
  return ` ${lieuDepartement(code, nom)}`;
}

/** Date d'un arrêté (« 2019-07-01 ») au format français. */
export function dateArrete(date: string): string {
  const [annee, mois, jour] = date.slice(0, 10).split("-");
  return `${jour}/${mois}/${annee}`;
}

export interface ModelesPhraseSecheresses {
  un: string;
  plusieurs: string;
}

/** Phrase de l'affiche sur les sécheresses classées ; rien hors d'une commune dont l'historique est connu. */
export function phraseSecheresses(
  territoire: TerritoireKit,
  risque: RisqueTerritoire | null | undefined,
  modeles: ModelesPhraseSecheresses
): string | null {
  if (territoire.type !== "commune" || !risque || risque.secheresses.length === 0) return null;

  const lieu = lieuCommune(territoire.nom);
  const annee = risque.secheresses.map(({ dateDebut }) => dateDebut.slice(0, 4)).sort()[0];
  return (risque.secheresses.length > 1 ? modeles.plusieurs : modeles.un)
    .replace("{lieu}", lieu.charAt(0).toUpperCase() + lieu.slice(1))
    .replace("{nombre}", String(risque.secheresses.length))
    .replace("{annee}", annee);
}
