import { parcoursRepo, vulnerabiliteSimulationsRepo } from "@/shared/database/repositories";
import type { VulnerabiliteSimulation } from "@/shared/database/schema/vulnerabilite-simulations";
import {
  CATEGORIES_AFFICHAGE,
  type CategorieAffichee,
} from "@/features/vulnerabilite-rga/domain/value-objects/grille-categorisation";
import {
  categoriserReponses,
  compterPoints,
} from "@/features/vulnerabilite-rga/domain/services/categorisation.service";
import {
  CRITERE_FIELDS,
  QUESTION_LABELS,
  getReponseLabel,
  reponsesDepuisColonnes,
} from "@/features/vulnerabilite-rga/domain/value-objects/vulnerabilite-critere-fields";
import { fetchMatomoFunnel } from "@/features/backoffice/administration/acquisition/adapters/matomo-api.adapter";
import { transformMatomoFunnelData } from "@/features/backoffice/administration/acquisition/services/matomo-funnel.service";
import type { FunnelStatistiques } from "@/features/backoffice/administration/acquisition/domain/types/matomo-funnels.types";
import { getClientEnv } from "@/shared/config/env.config";
import { plageDerniersJours } from "@/features/backoffice/administration/acquisition/domain/decoupage-periode";
import { PERIODES } from "@/features/backoffice/administration/tableau-de-bord/domain/types/tableau-de-bord.types";
import type { PeriodeId } from "@/features/backoffice/administration/tableau-de-bord/domain/types/tableau-de-bord.types";
import { getGranulariteForPeriode } from "@/features/backoffice/administration/acquisition/services/matomo.service";
import type { GranulariteVisites } from "@/features/backoffice/administration/acquisition/domain/types/matomo.types";
import type {
  FiltreEtatMaison,
  CritereReponsesStats,
  EvolutionSimulations,
  PointEvolutionSimulations,
  ReponseDistribution,
  VulnerabilitePointsMoyens,
  VulnerabiliteComptesStats,
  VulnerabiliteStatsBdd,
} from "../domain/types/vulnerabilite-stats.types";
import { compterParDepartement } from "../domain/repartition-departements";

function getDateRange(periodeId: PeriodeId): { debut: Date; fin: Date } {
  const fin = new Date();
  const periode = PERIODES.find((p) => p.id === periodeId);

  if (!periode || periode.jours === null) {
    return { debut: new Date(0), fin };
  }

  const debut = new Date();
  debut.setDate(debut.getDate() - periode.jours);
  return { debut, fin };
}

/**
 * Calcule, en un seul passage sur les lignes déjà chargées, la répartition en % de chaque
 * réponse pour chaque critère. Le dénominateur de chaque critère est le nombre de simulations
 * ayant répondu à CE critère (pas le total global) — un critère conditionnel (arbre_essence)
 * n'est répondu que par une partie des simulations.
 */
function computeReponsesStats(rows: VulnerabiliteSimulation[]): CritereReponsesStats[] {
  return CRITERE_FIELDS.map(({ critereId, field }) => {
    const counts = new Map<string, number>();
    let total = 0;

    for (const row of rows) {
      const reponse = row[field as keyof VulnerabiliteSimulation] as string | null;
      if (!reponse) continue;
      counts.set(reponse, (counts.get(reponse) ?? 0) + 1);
      total += 1;
    }

    const reponses: ReponseDistribution[] = [...counts.entries()]
      .map(([reponse, count]) => ({
        reponse,
        label: getReponseLabel(critereId, reponse),
        count,
        pourcentage: total > 0 ? Math.round((count / total) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count);

    return { critereId, label: QUESTION_LABELS[critereId] ?? critereId, total, reponses };
  });
}

// Les catégories sont relues dans la grille courante, pas figées à la simulation : une
// grille révisée requalifie aussi l'historique.
function computePointsMoyens(rows: VulnerabiliteSimulation[]): VulnerabilitePointsMoyens {
  const categories = Object.keys(CATEGORIES_AFFICHAGE) as CategorieAffichee[];
  const totaux = Object.fromEntries(categories.map((c) => [c, 0])) as Record<CategorieAffichee, number>;

  for (const row of rows) {
    const compte = compterPoints(categoriserReponses(reponsesDepuisColonnes(row)));
    for (const categorie of categories) totaux[categorie] += compte[categorie];
  }

  return Object.fromEntries(
    categories.map((c) => [c, rows.length > 0 ? Math.round((totaux[c] / rows.length) * 10) / 10 : null])
  ) as VulnerabilitePointsMoyens;
}

// En UTC, comme les dates stockées en base ; semaine du lundi au dimanche, comme Matomo.
function debutDuPas(date: Date, granularite: GranulariteVisites): Date {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  if (granularite === "month") d.setUTCDate(1);
  if (granularite === "week") d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d;
}

// Boucle plutôt que Math.min(...dates) : l'étalement dépasse la pile au-delà de 100 000 lignes environ.
function premiereDate(dates: Date[]): Date | null {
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

export function filtrerParEtatMaison(
  rows: VulnerabiliteSimulation[],
  filtre: FiltreEtatMaison
): VulnerabiliteSimulation[] {
  if (filtre === "tous") return rows;
  if (filtre === "non_renseigne") return rows.filter((r) => !r.etatMaison);
  return rows.filter((r) => r.etatMaison === filtre);
}

/**
 * Statistiques issues de la table anonyme `vulnerabilite_simulations` : total de simulations
 * terminées, répartition par réponse et points moyens par catégorie — Matomo ne sait pas calculer de moyenne
 * ni agréger des champs de formulaire, cf. ADR sur les stats du simulateur de vulnérabilité.
 */
export async function getVulnerabiliteStatsBdd(
  periodeId: PeriodeId,
  etatMaison: FiltreEtatMaison = "tous"
): Promise<VulnerabiliteStatsBdd> {
  const { debut, fin } = getDateRange(periodeId);
  const granularite = getGranulariteForPeriode(periodeId);
  // « Depuis le début » part de 1970 : la série commence à la première simulation.
  const depuisLeDebut = debut.getTime() === 0;
  // Premier pas chargé en entier : tronqué, il creuserait le début de la courbe.
  const rows = filtrerParEtatMaison(
    await vulnerabiliteSimulationsRepo.findSince(depuisLeDebut ? debut : debutDuPas(debut, granularite)),
    etatMaison
  );
  const rowsPeriode = rows.filter((r) => r.createdAt >= debut);
  const dates = rows.map((r) => r.createdAt);
  const debutSerie = depuisLeDebut ? premiereDate(dates) : debut;

  return {
    totalSimulations: rowsPeriode.length,
    evolution: debutSerie ? compterSimulationsParPas(dates, debutSerie, fin, granularite) : { granularite, points: [] },
    reponses: computeReponsesStats(rowsPeriode),
    pointsMoyens: computePointsMoyens(rowsPeriode),
    departements: compterParDepartement(rowsPeriode),
  };
}

/**
 * Comptes créés sur la période rattachés à une simulation de vulnérabilité, via le pointeur du
 * parcours (ADR-0032) : la table `vulnerabilite_simulations` étant anonyme, c'est la seule source.
 */
export async function getVulnerabiliteComptesStats(periodeId: PeriodeId): Promise<VulnerabiliteComptesStats> {
  const { debut } = getDateRange(periodeId);
  const { total, avecSimulation } = await parcoursRepo.countCreesAvecSimulationVulnerabilite(debut);
  return { totalComptes: total, comptesAvecSimulation: avecSimulation };
}

/** Cf. Gotcha CLAUDE.md : l'API Matomo Funnels timeout sur les périodes longues, limité à 7 jours. */
const FUNNEL_PERIODE_JOURS = 7;

/**
 * Funnel de conversion du simulateur de vulnérabilité, depuis Matomo (funnel dédié, distinct
 * de celui du simulateur d'éligibilité). Retourne `null` si le funnel n'est pas encore configuré
 * côté Matomo (`NEXT_PUBLIC_MATOMO_FUNNEL_ID_VULNERABILITE` absente) ou en cas d'échec Matomo —
 * `DetailEtapesFunnel` affiche alors "données non disponibles" sans bloquer le reste de l'onglet.
 */
export async function getVulnerabiliteFunnel(): Promise<FunnelStatistiques | null> {
  const funnelId = getClientEnv().NEXT_PUBLIC_MATOMO_FUNNEL_ID_VULNERABILITE;
  if (!funnelId) return null;

  try {
    const dateRange = plageDerniersJours(FUNNEL_PERIODE_JOURS);

    const data = await fetchMatomoFunnel(funnelId, "range", dateRange);
    return transformMatomoFunnelData(data);
  } catch (error) {
    console.error("[getVulnerabiliteFunnel] echec Matomo:", error instanceof Error ? error.message : error);
    return null;
  }
}
