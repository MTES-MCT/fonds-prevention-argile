import { MATOMO_EVENTS } from "@/shared/constants/matomo.constants";

/** Visites avec un résultat d'un mois calendaire. `mois` au format "AAAA-MM", sûr en JSON. */
export interface PointEvolutionSimulations {
  mois: string;
  total: number;
  eligibles: number;
  /** Mois en cours : la valeur est partielle et monte jusqu'à la fin du mois. */
  enCours: boolean;
}

const CLE_MOIS = /^\d{4}-(0[1-9]|1[0-2])$/;

/**
 * Série mensuelle à partir des évènements Matomo par mois (clé "AAAA-MM").
 * Les mois de tête sans aucun évènement sont retirés : Matomo n'y mesurait rien, un zéro y
 * passerait pour une absence de visites. Un mois vide après la première mesure reste à zéro.
 */
export function construireEvolutionSimulations(
  evenementsParMois: Map<string, Map<string, number>>,
  moisEnCours: string
): PointEvolutionSimulations[] {
  const mois = [...evenementsParMois.keys()].sort();
  const cleInattendue = mois.find((cle) => !CLE_MOIS.test(cle));
  if (cleInattendue !== undefined) {
    throw new Error(`Reponse Matomo inattendue (evolution des simulations): cle de mois « ${cleInattendue} »`);
  }

  const premierMesure = mois.findIndex((cle) => (evenementsParMois.get(cle)?.size ?? 0) > 0);
  if (premierMesure === -1) return [];

  return mois.slice(premierMesure).map((cle) => {
    const evenements = evenementsParMois.get(cle);
    const eligibles = evenements?.get(MATOMO_EVENTS.SIMULATEUR_RESULT_ELIGIBLE) ?? 0;
    const nonEligibles = evenements?.get(MATOMO_EVENTS.SIMULATEUR_RESULT_NON_ELIGIBLE) ?? 0;
    return { mois: cle, total: eligibles + nonEligibles, eligibles, enCours: cle === moisEnCours };
  });
}

/** Plage Matomo du premier jour du mois de `depuis` à aujourd'hui : le mois en cours y est, partiel. */
export function plageDepuisLancement(depuis: Date, maintenant: Date): { debut: Date; fin: Date } {
  // Getters locaux, comme `formaterDateMatomo` : mélanger UTC et local décalerait le mois de départ.
  return {
    debut: new Date(depuis.getFullYear(), depuis.getMonth(), 1),
    fin: new Date(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate()),
  };
}

/** Clé Matomo du mois d'une date, dans le fuseau local comme les dates envoyées : "AAAA-MM". */
export function cleMois(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

/** "2026-01" → "janv. 2026", ou "janvier 2026" en format long. */
export function libelleMois(mois: string, format: "short" | "long" = "short"): string {
  const [annee, numero] = mois.split("-").map(Number);
  return new Date(Date.UTC(annee, numero - 1, 1)).toLocaleDateString("fr-FR", {
    month: format,
    year: "numeric",
    timeZone: "UTC",
  });
}
