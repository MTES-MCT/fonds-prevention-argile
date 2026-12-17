import { and, count, eq, gte, inArray, lt, max, sql, type SQL } from "drizzle-orm";
import { db } from "../client";
import {
  simulationsEligibilite,
  type SimulationEligibilite,
  type NewSimulationEligibilite,
} from "../schema/simulations-eligibilite";

export interface FiltresSimulationsEligibilite {
  debut: Date;
  /** Borne exclusive. */
  fin: Date;
  /** Code officiel (« 03 »). */
  codeDepartement?: string;
  partenaire?: string;
  /** Restreint aux simulations éliminées par ce critère. */
  raison?: string;
}

/** Colonnes dont on peut demander la répartition des valeurs. */
export const COLONNES_REPARTITION = {
  raison: simulationsEligibilite.raison,
  etapeSortie: simulationsEligibilite.etapeSortie,
  typeLogement: simulationsEligibilite.typeLogement,
  zoneExposition: simulationsEligibilite.zoneExposition,
  anneeConstruction: simulationsEligibilite.anneeConstruction,
  niveaux: simulationsEligibilite.niveaux,
  etatMaison: simulationsEligibilite.etatMaison,
  mitoyen: simulationsEligibilite.mitoyen,
  indemnise: simulationsEligibilite.indemnise,
  demandeCatnatEnCours: simulationsEligibilite.demandeCatnatEnCours,
  assure: simulationsEligibilite.assure,
  proprietaireOccupant: simulationsEligibilite.proprietaireOccupant,
  trancheRevenu: simulationsEligibilite.trancheRevenu,
  personnes: simulationsEligibilite.personnes,
} as const;

export type ColonneRepartition = keyof typeof COLONNES_REPARTITION;

export interface LigneRepartition {
  valeur: string | number | boolean | null;
  nombre: number;
}

export interface LigneVerdict {
  eligible: boolean;
  connecte: boolean;
  nombre: number;
}

export interface LigneDepartement {
  codeDepartement: string | null;
  eligible: boolean;
  raison: string | null;
  nombre: number;
}

export interface LigneCommune {
  /** `null` : simulation enregistrée sans commune (avant la colonne, ou code écarté). */
  codeCommune: string | null;
  nomCommune: string | null;
  eligible: boolean;
  raison: string | null;
  nombre: number;
}

export interface LigneCroisementAdresse {
  raison: string | null;
  codeDepartement: string | null;
  zoneExposition: string | null;
  nombre: number;
}

export interface LigneAnneeConstruction {
  anneeConstruction: number | null;
  anneeSimulation: number;
  nombre: number;
}

function conditions(filtres: FiltresSimulationsEligibilite): SQL | undefined {
  return and(
    gte(simulationsEligibilite.createdAt, filtres.debut),
    lt(simulationsEligibilite.createdAt, filtres.fin),
    filtres.codeDepartement ? eq(simulationsEligibilite.codeDepartement, filtres.codeDepartement) : undefined,
    filtres.partenaire ? eq(simulationsEligibilite.partenaire, filtres.partenaire) : undefined,
    filtres.raison ? eq(simulationsEligibilite.raison, filtres.raison) : undefined
  );
}

export class SimulationsEligibiliteRepository {
  async create(data: NewSimulationEligibilite): Promise<SimulationEligibilite> {
    const [row] = await db.insert(simulationsEligibilite).values(data).returning();
    return row;
  }

  /** Une ligne par couple verdict × connecté : quatre lignes au plus. */
  async compterVerdicts(filtres: FiltresSimulationsEligibilite): Promise<LigneVerdict[]> {
    return db
      .select({
        eligible: simulationsEligibilite.eligible,
        connecte: simulationsEligibilite.connecte,
        nombre: count(),
      })
      .from(simulationsEligibilite)
      .where(conditions(filtres))
      .groupBy(simulationsEligibilite.eligible, simulationsEligibilite.connecte);
  }

  async compterPar(colonne: ColonneRepartition, filtres: FiltresSimulationsEligibilite): Promise<LigneRepartition[]> {
    const cible = COLONNES_REPARTITION[colonne];
    return db
      .select({ valeur: cible, nombre: count() })
      .from(simulationsEligibilite)
      .where(conditions(filtres))
      .groupBy(cible);
  }

  async compterParDepartement(filtres: FiltresSimulationsEligibilite): Promise<LigneDepartement[]> {
    return db
      .select({
        codeDepartement: simulationsEligibilite.codeDepartement,
        eligible: simulationsEligibilite.eligible,
        raison: simulationsEligibilite.raison,
        nombre: count(),
      })
      .from(simulationsEligibilite)
      .where(conditions(filtres))
      .groupBy(simulationsEligibilite.codeDepartement, simulationsEligibilite.eligible, simulationsEligibilite.raison);
  }

  async compterParCommune(filtres: FiltresSimulationsEligibilite): Promise<LigneCommune[]> {
    return db
      .select({
        codeCommune: simulationsEligibilite.codeCommune,
        nomCommune: max(simulationsEligibilite.nomCommune),
        eligible: simulationsEligibilite.eligible,
        raison: simulationsEligibilite.raison,
        nombre: count(),
      })
      .from(simulationsEligibilite)
      .where(conditions(filtres))
      .groupBy(simulationsEligibilite.codeCommune, simulationsEligibilite.eligible, simulationsEligibilite.raison);
  }

  /** Département et zone des simulations éliminées par l'une de ces raisons : les réponses connues dès l'adresse. */
  async compterCroisementAdresse(
    raisons: string[],
    filtres: FiltresSimulationsEligibilite
  ): Promise<LigneCroisementAdresse[]> {
    return db
      .select({
        raison: simulationsEligibilite.raison,
        codeDepartement: simulationsEligibilite.codeDepartement,
        zoneExposition: simulationsEligibilite.zoneExposition,
        nombre: count(),
      })
      .from(simulationsEligibilite)
      .where(and(conditions(filtres), inArray(simulationsEligibilite.raison, raisons)))
      .groupBy(
        simulationsEligibilite.raison,
        simulationsEligibilite.codeDepartement,
        simulationsEligibilite.zoneExposition
      );
  }

  /** Année de construction et année de la simulation : l'âge de la maison se juge le jour de la simulation. */
  async compterAnneesConstruction(filtres: FiltresSimulationsEligibilite): Promise<LigneAnneeConstruction[]> {
    const anneeSimulation = sql<number>`cast(extract(year from ${simulationsEligibilite.createdAt}) as integer)`;
    return db
      .select({ anneeConstruction: simulationsEligibilite.anneeConstruction, anneeSimulation, nombre: count() })
      .from(simulationsEligibilite)
      .where(conditions(filtres))
      .groupBy(simulationsEligibilite.anneeConstruction, anneeSimulation);
  }

  /** Date et verdict seulement : la courbe se découpe en pas côté service. */
  async datesEtVerdicts(filtres: FiltresSimulationsEligibilite): Promise<{ createdAt: Date; eligible: boolean }[]> {
    return db
      .select({ createdAt: simulationsEligibilite.createdAt, eligible: simulationsEligibilite.eligible })
      .from(simulationsEligibilite)
      .where(conditions(filtres));
  }

  async dateDeLaPremiere(): Promise<Date | null> {
    const [row] = await db
      .select({ createdAt: simulationsEligibilite.createdAt })
      .from(simulationsEligibilite)
      .orderBy(simulationsEligibilite.createdAt)
      .limit(1);
    return row?.createdAt ?? null;
  }
}

export const simulationsEligibiliteRepository = new SimulationsEligibiliteRepository();
