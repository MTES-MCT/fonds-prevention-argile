import { getArticleDepartement } from "@/shared/utils/departements.utils";
import type { LigneHistoriqueCatnat } from "@/features/seo/catnat/domain";
import type { Coordinates } from "@/shared/types";

import type { TerritoireKit } from "./territoire";

export interface RisqueTerritoire {
  centre: Coordinates;
  echelle: TerritoireKit["type"];
  /** Sécheresses reconnues : arrêtés de la commune, ou épisodes distincts d'un EPCI ou d'un département. */
  total: number;
  /** Décisions de la commune, reconnues ou non, de la plus récente à la plus ancienne ; vide pour un EPCI ou un département. */
  historique: LigneHistoriqueCatnat[];
}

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
  if (territoire.type !== "commune" || !risque || risque.total === 0) return null;

  const lieu = lieuCommune(territoire.nom);
  const annee = risque.historique
    .filter(({ decision }) => decision === "reconnue")
    .map(({ dateDebut }) => dateDebut.slice(0, 4))
    .sort()[0];
  return (risque.total > 1 ? modeles.plusieurs : modeles.un)
    .replace("{lieu}", lieu.charAt(0).toUpperCase() + lieu.slice(1))
    .replace("{nombre}", String(risque.total))
    .replace("{annee}", annee);
}
