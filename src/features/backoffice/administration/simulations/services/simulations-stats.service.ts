import { simulationsEligibiliteRepo } from "@/shared/database/repositories";
import type {
  FiltresSimulationsEligibilite,
  LigneDepartement,
  LigneRepartition,
  LigneVerdict,
} from "@/shared/database/repositories/simulations-eligibilite.repository";
import { getDepartementName, toOfficialCodeDepartement } from "@/shared/constants/departements.constants";
import { isDepartementEligible } from "@/shared/constants/rga.constants";
import type { PartnerKey } from "@/shared/domain/partners";
import { estCodeDepartementConnu } from "@/features/backoffice/administration/acquisition/domain/simulations-departement";
import { getGranulariteForPeriode } from "@/features/backoffice/administration/acquisition/services/matomo.service";
import {
  compterSimulationsParPas,
  debutDuPas,
} from "@/features/backoffice/administration/shared/domain/evolution-par-pas";
import {
  getFenetrePeriode,
  getFenetrePeriodePrecedente,
} from "@/features/backoffice/administration/tableau-de-bord/domain/periode-window";
import type { PeriodeId } from "@/features/backoffice/administration/tableau-de-bord/domain/types/tableau-de-bord.types";
import type { CritereReponsesStats } from "@/features/backoffice/administration/vulnerabilite/domain/types/vulnerabilite-stats.types";
import { EligibilityReason } from "@/features/simulateur/domain/value-objects/eligibility-reason.enum";
import {
  LIBELLES_ETAPES_SORTIE,
  LIBELLES_RAISONS,
  QUESTIONS_SIMULATION,
  type QuestionSimulation,
} from "../domain/libelles-simulations";
import { RAISONS_ADRESSE, calculerCumulsAdresse, calculerDetailsMotifs } from "./simulations-details.service";
import type {
  ChiffresSimulations,
  DetailMotif,
  EtapeSortie,
  LigneDepartementSimulations,
  MotifSimulation,
  SimulationsEligibiliteStats,
} from "../domain/simulations-stats.types";

export const pourcent = (partie: number, total: number) => (total > 0 ? Math.round((partie / total) * 100) : 0);

function variation(actuelle: number, precedente: number | null): number | null {
  if (precedente === null) return null;
  if (precedente === 0) return actuelle > 0 ? 100 : 0;
  return Math.round(((actuelle - precedente) / precedente) * 100);
}

export const libelleRaison = (raison: string) => (LIBELLES_RAISONS as Record<string, string>)[raison] ?? raison;

function totaliser(verdicts: LigneVerdict[]) {
  let total = 0;
  let eligibles = 0;
  let sansCompte = 0;
  for (const { eligible, connecte, nombre } of verdicts) {
    total += nombre;
    if (eligible) eligibles += nombre;
    if (!connecte) sansCompte += nombre;
  }
  return { total, eligibles, sansCompte };
}

export function calculerChiffres(courants: LigneVerdict[], precedents: LigneVerdict[] | null): ChiffresSimulations {
  const { total, eligibles, sansCompte } = totaliser(courants);
  const avant = precedents ? totaliser(precedents) : null;

  return {
    total: { valeur: total, variation: variation(total, avant?.total ?? null) },
    eligibles: { valeur: eligibles, variation: variation(eligibles, avant?.eligibles ?? null) },
    nonEligibles: total - eligibles,
    tauxEligibilite: total > 0 ? pourcent(eligibles, total) : null,
    sansCompte,
  };
}

export function calculerMotifs(
  lignes: LigneRepartition[],
  details: Record<string, DetailMotif[]> = {}
): MotifSimulation[] {
  const motifs = lignes.filter((l): l is LigneRepartition & { valeur: string } => typeof l.valeur === "string");
  const total = motifs.reduce((somme, l) => somme + l.nombre, 0);

  return motifs
    .map((l) => ({
      raison: l.valeur,
      label: libelleRaison(l.valeur),
      nombre: l.nombre,
      pourcentage: pourcent(l.nombre, total),
      details: details[l.valeur] ?? [],
    }))
    .sort((a, b) => b.nombre - a.nombre || a.label.localeCompare(b.label));
}

// L'étape « resultat » est celle des éligibles : elle n'est pas une sortie.
export function calculerEtapesSortie(lignes: LigneRepartition[]): EtapeSortie[] {
  const parEtape = new Map(lignes.map((l) => [String(l.valeur), l.nombre]));
  const etapes = Object.entries(LIBELLES_ETAPES_SORTIE);
  const total = etapes.reduce((somme, [etape]) => somme + (parEtape.get(etape) ?? 0), 0);
  // Chaque question ne voit que les simulations que les précédentes n'ont pas éliminées.
  let arrivees = lignes.reduce((somme, l) => somme + l.nombre, 0);

  return etapes.map(([etape, label]) => {
    const nombre = parEtape.get(etape) ?? 0;
    const tauxElimination = arrivees > 0 ? Math.round((nombre / arrivees) * 1000) / 10 : null;
    const ligne = { etape, label, nombre, pourcentage: pourcent(nombre, total), arrivees, tauxElimination };
    arrivees -= nombre;
    return ligne;
  });
}

/** Répartition des réponses à une question, parmi les simulations qui y ont répondu. */
export function calculerReponses(question: QuestionSimulation, lignes: LigneRepartition[]): CritereReponsesStats {
  const comptes = new Map<string, number>();
  for (const { valeur, nombre } of lignes) {
    if (valeur === null) continue;
    const cle = question.regrouper && typeof valeur === "number" ? question.regrouper(valeur) : String(valeur);
    comptes.set(cle, (comptes.get(cle) ?? 0) + nombre);
  }
  const total = [...comptes.values()].reduce((somme, nombre) => somme + nombre, 0);

  // Ordre de la question, pas celui des fréquences : une tranche de revenus se lit de bas en haut.
  const connues = Object.entries(question.valeurs).map(([reponse, label]) => ({ reponse, label }));
  const inconnues = [...comptes.keys()]
    .filter((reponse) => !(reponse in question.valeurs))
    .map((reponse) => ({ reponse, label: reponse }));

  return {
    critereId: question.colonne,
    label: question.label,
    total,
    reponses: [...connues, ...inconnues]
      .map(({ reponse, label }) => {
        const count = comptes.get(reponse) ?? 0;
        return { reponse, label, count, pourcentage: pourcent(count, total) };
      })
      .filter((reponse) => reponse.count > 0),
  };
}

export function calculerDepartements(lignes: LigneDepartement[]): {
  departements: LigneDepartementSimulations[];
  sansDepartement: number;
} {
  const parCode = new Map<string, { simulations: number; eligibles: number; motifs: Map<string, number> }>();
  let sansDepartement = 0;

  for (const { codeDepartement, eligible, raison, nombre } of lignes) {
    if (!codeDepartement || !estCodeDepartementConnu(codeDepartement)) {
      sansDepartement += nombre;
      continue;
    }
    const code = toOfficialCodeDepartement(codeDepartement);
    const cumul = parCode.get(code) ?? { simulations: 0, eligibles: 0, motifs: new Map<string, number>() };
    cumul.simulations += nombre;
    if (eligible) cumul.eligibles += nombre;
    else if (raison) cumul.motifs.set(raison, (cumul.motifs.get(raison) ?? 0) + nombre);
    parCode.set(code, cumul);
  }

  const departements = [...parCode]
    .map(([code, { simulations, eligibles, motifs }]) => {
      const premier = [...motifs].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
      return {
        codeDepartement: code,
        nomDepartement: getDepartementName(code),
        pilote: isDepartementEligible(code),
        simulations,
        eligibles,
        tauxEligibilite: pourcent(eligibles, simulations),
        premierMotif: premier ? libelleRaison(premier[0]) : null,
      };
    })
    .sort((a, b) => b.simulations - a.simulations || a.codeDepartement.localeCompare(b.codeDepartement));

  return { departements, sansDepartement };
}

async function chargerEvolution(
  periodeId: PeriodeId,
  filtres: FiltresSimulationsEligibilite
): Promise<SimulationsEligibiliteStats["evolution"]> {
  const granularite = getGranulariteForPeriode(periodeId);
  // « Depuis le début » : la courbe part de la première simulation, pas de l'ouverture du service.
  const debutSerie = periodeId === "tout" ? await simulationsEligibiliteRepo.dateDeLaPremiere() : filtres.debut;
  if (!debutSerie) return { granularite, points: [] };

  // Premier pas chargé en entier : tronqué, il creuserait le début de la courbe.
  const lignes = await simulationsEligibiliteRepo.datesEtVerdicts({
    ...filtres,
    debut: debutDuPas(debutSerie, granularite),
  });
  const toutes = compterSimulationsParPas(
    lignes.map((l) => l.createdAt),
    debutSerie,
    filtres.fin,
    granularite
  );
  const eligibles = compterSimulationsParPas(
    lignes.filter((l) => l.eligible).map((l) => l.createdAt),
    debutSerie,
    filtres.fin,
    granularite
  );

  return {
    granularite,
    points: toutes.points.map((point, i) => ({ ...point, eligibles: eligibles.points[i]?.simulations ?? 0 })),
  };
}

/** Statistiques de la table `simulations_eligibilite`, toutes simulations comprises (ADR-0059). */
export async function getSimulationsEligibiliteStats(
  periodeId: PeriodeId,
  codeDepartement?: string,
  partenaire?: PartnerKey | null
): Promise<SimulationsEligibiliteStats> {
  const fenetre = getFenetrePeriode(periodeId);
  const precedente = getFenetrePeriodePrecedente(periodeId);
  const perimetre = {
    codeDepartement: codeDepartement ? toOfficialCodeDepartement(codeDepartement) : undefined,
    partenaire: partenaire ?? undefined,
  };
  const filtres: FiltresSimulationsEligibilite = { debut: fenetre.debut, fin: fenetre.fin, ...perimetre };

  const de = (raison: EligibilityReason) => ({ ...filtres, raison });

  const [
    verdicts,
    verdictsPrecedents,
    raisons,
    etapes,
    parDepartement,
    evolution,
    croisementAdresse,
    annees,
    niveaux,
    personnes,
    premiere,
    ...reponses
  ] = await Promise.all([
    simulationsEligibiliteRepo.compterVerdicts(filtres),
    precedente
      ? simulationsEligibiliteRepo.compterVerdicts({ debut: precedente.debut, fin: precedente.fin, ...perimetre })
      : Promise.resolve(null),
    simulationsEligibiliteRepo.compterPar("raison", filtres),
    simulationsEligibiliteRepo.compterPar("etapeSortie", filtres),
    simulationsEligibiliteRepo.compterParDepartement(filtres),
    chargerEvolution(periodeId, filtres),
    simulationsEligibiliteRepo.compterCroisementAdresse(RAISONS_ADRESSE, filtres),
    simulationsEligibiliteRepo.compterAnneesConstruction(de(EligibilityReason.CONSTRUCTION_RECENTE)),
    simulationsEligibiliteRepo.compterPar("niveaux", de(EligibilityReason.TROP_DE_NIVEAUX)),
    simulationsEligibiliteRepo.compterPar("personnes", de(EligibilityReason.REVENUS_TROP_ELEVES)),
    simulationsEligibiliteRepo.dateDeLaPremiere(),
    ...QUESTIONS_SIMULATION.map((question) => simulationsEligibiliteRepo.compterPar(question.colonne, filtres)),
  ]);

  return {
    chiffres: calculerChiffres(verdicts, verdictsPrecedents),
    motifs: calculerMotifs(raisons, calculerDetailsMotifs({ croisementAdresse, annees, niveaux, personnes })),
    etapesSortie: calculerEtapesSortie(etapes),
    cumulsAdresse: calculerCumulsAdresse(croisementAdresse),
    reponses: QUESTIONS_SIMULATION.map((question, i) => calculerReponses(question, reponses[i])),
    ...calculerDepartements(parDepartement),
    evolution,
    collecteDepuis: premiere?.toISOString() ?? null,
  };
}
