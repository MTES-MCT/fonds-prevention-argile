import { MATOMO_EVENTS } from "@/shared/constants/matomo.constants";

/** Visites avec un résultat d'un mois calendaire. `mois` au format "AAAA-MM", sûr en JSON. */
export interface PointEvolutionSimulations {
  mois: string;
  total: number;
  eligibles: number;
}

const CLE_MOIS = /^\d{4}-(0[1-9]|1[0-2])$/;

/**
 * Série mensuelle à partir des évènements Matomo par mois (clé "AAAA-MM").
 * Les mois de tête sans aucun évènement sont retirés : Matomo n'y mesurait rien, un zéro y
 * passerait pour une absence de visites. Un mois vide après la première mesure reste à zéro.
 */
export function construireEvolutionSimulations(
  evenementsParMois: Map<string, Map<string, number>>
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
    return { mois: cle, total: eligibles + nonEligibles, eligibles };
  });
}

/** Plage Matomo des mois complets, du mois de `depuis` au mois précédant `maintenant` ; null s'il n'y en a aucun. */
export function plageMoisComplets(depuis: Date, maintenant: Date): { debut: Date; fin: Date } | null {
  // Getters locaux, comme `formaterDateMatomo` : mélanger UTC et local décalerait le mois de départ.
  const debut = new Date(depuis.getFullYear(), depuis.getMonth(), 1);
  const fin = new Date(maintenant.getFullYear(), maintenant.getMonth(), 0);
  return debut > fin ? null : { debut, fin };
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
