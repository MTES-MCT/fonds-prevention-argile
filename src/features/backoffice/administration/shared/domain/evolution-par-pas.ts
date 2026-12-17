import type { GranulariteVisites } from "@/features/backoffice/administration/acquisition/domain/types/matomo.types";
import type {
  EvolutionSimulations,
  PointEvolutionSimulations,
} from "@/features/backoffice/administration/vulnerabilite/domain/types/vulnerabilite-stats.types";

// En UTC, comme les dates stockées en base ; semaine du lundi au dimanche, comme Matomo.
export function debutDuPas(date: Date, granularite: GranulariteVisites): Date {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  if (granularite === "month") d.setUTCDate(1);
  if (granularite === "week") d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d;
}

// Boucle plutôt que Math.min(...dates) : l'étalement dépasse la pile au-delà de 100 000 lignes environ.
export function premiereDate(dates: Date[]): Date | null {
  let premiere: Date | null = null;
  for (const date of dates) if (premiere === null || date < premiere) premiere = date;
  return premiere;
}

function pasSuivant(date: Date, granularite: GranulariteVisites): Date {
  const d = new Date(date);
  if (granularite === "month") d.setUTCMonth(d.getUTCMonth() + 1);
  else d.setUTCDate(d.getUTCDate() + (granularite === "week" ? 7 : 1));
  return d;
}

/** Un point par pas, du pas qui contient `debut` à celui qui contient `fin`, à zéro sans simulation. */
export function compterSimulationsParPas(
  dates: Date[],
  debut: Date,
  fin: Date,
  granularite: GranulariteVisites
): EvolutionSimulations {
  const points: PointEvolutionSimulations[] = [];
  for (let pas = debutDuPas(debut, granularite); pas < fin; pas = pasSuivant(pas, granularite)) {
    const point: PointEvolutionSimulations = { date: pas.toISOString().slice(0, 10), simulations: 0 };
    if (pasSuivant(pas, granularite) > fin) point.enCours = true;
    points.push(point);
  }
  const index = new Map(points.map((point) => [point.date, point]));
  for (const date of dates) {
    const point = index.get(debutDuPas(date, granularite).toISOString().slice(0, 10));
    if (point && date < fin) point.simulations++;
  }
  return { granularite, points };
}
