export type GranulariteEvolution = "jour" | "semaine" | "mois";

/** Plage comptée sur le graphique : `debut` inclus, `fin` exclue. */
export interface FenetreEvolution {
  granularite: GranulariteEvolution;
  debut: Date;
  fin: Date;
}

/** Dates d'un évènement à compter sur le graphique, sous le nom de sa courbe. */
export interface SerieDates {
  nom: string;
  dates: Date[];
}

export interface SerieEvolution {
  nom: string;
  counts: number[];
}

/** Évolution de plusieurs comptages sur un axe de temps commun. */
export interface EvolutionDemandeurs {
  labels: string[];
  series: SerieEvolution[];
  granularite: GranulariteEvolution;
}

/** Début UTC du pas contenant la date : le jour même, le lundi de la semaine ou le 1er du mois. */
export function debutDuPas(date: Date, granularite: GranulariteEvolution): Date {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  if (granularite === "semaine") d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  if (granularite === "mois") d.setUTCDate(1);
  return d;
}

export function pasSuivant(date: Date, granularite: GranulariteEvolution): Date {
  const d = new Date(date);
  if (granularite === "mois") d.setUTCMonth(d.getUTCMonth() + 1);
  else d.setUTCDate(d.getUTCDate() + (granularite === "semaine" ? 7 : 1));
  return d;
}

// L'année lève l'ambiguïté entre deux « 01/01 » dès qu'une plage dépasse un an.
const FORMATS: Record<GranulariteEvolution, Intl.DateTimeFormatOptions> = {
  jour: { day: "2-digit", month: "2-digit", timeZone: "UTC" },
  semaine: { day: "2-digit", month: "2-digit", year: "2-digit", timeZone: "UTC" },
  mois: { month: "short", year: "numeric", timeZone: "UTC" },
};

/** Agrège chaque série sur tous les pas de la fenêtre ; axe vide quand aucune date n'y tombe. */
export function aggregerEvolution(
  series: SerieDates[],
  { granularite, debut, fin }: FenetreEvolution
): EvolutionDemandeurs {
  const retenues = series.map(({ nom, dates }) => ({ nom, dates: dates.filter((d) => d >= debut && d < fin) }));
  if (retenues.every((s) => s.dates.length === 0)) {
    return { labels: [], series: series.map(({ nom }) => ({ nom, counts: [] })), granularite };
  }

  const cles: string[] = [];
  for (let pas = debutDuPas(debut, granularite); pas < fin; pas = pasSuivant(pas, granularite)) {
    cles.push(pas.toISOString().slice(0, 10));
  }
  const index = new Map(cles.map((cle, i) => [cle, i]));

  return {
    labels: cles.map((cle) => new Date(cle).toLocaleDateString("fr-FR", FORMATS[granularite])),
    series: retenues.map(({ nom, dates }) => {
      const counts = cles.map(() => 0);
      for (const date of dates) {
        const i = index.get(debutDuPas(date, granularite).toISOString().slice(0, 10));
        if (i !== undefined) counts[i]++;
      }
      return { nom, counts };
    }),
    granularite,
  };
}
