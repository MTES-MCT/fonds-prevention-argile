import type { GranulariteVisites } from "@/features/backoffice/administration/acquisition/domain/types/matomo.types";
import type { StatAvecVariation } from "@/features/backoffice/administration/tableau-de-bord/domain/types/tableau-de-bord.types";
import type { CritereReponsesStats } from "@/features/backoffice/administration/vulnerabilite/domain/types/vulnerabilite-stats.types";

export interface ChiffresSimulations {
  total: StatAvecVariation;
  eligibles: StatAvecVariation;
  nonEligibles: number;
  /** Part d'éligibles en %, `null` sans simulation. */
  tauxEligibilite: number | null;
  /** Simulations faites sans session de demandeur. */
  sansCompte: number;
}

export interface LigneDetail {
  cle: string;
  label: string;
  nombre: number;
  /** Part des lignes du détail, en %. */
  pourcentage: number;
  /** Complément affiché sous le libellé (« dont 12 en aléa fort »). */
  precision?: string;
}

/** Ce que les réponses enregistrées disent de plus sur un motif. */
export interface DetailMotif {
  titre: string;
  lignes: LigneDetail[];
}

export interface MotifSimulation {
  raison: string;
  label: string;
  nombre: number;
  /** Part des simulations non éligibles, en %. */
  pourcentage: number;
  /** Vide pour un motif à réponse oui ou non. */
  details: DetailMotif[];
}

export interface EtapeSortie {
  etape: string;
  label: string;
  /** Simulations éliminées par cette question. */
  nombre: number;
  /** Part des simulations non éligibles, en %. */
  pourcentage: number;
  /** Simulations qu'aucune question précédente n'avait éliminées. */
  arrivees: number;
  /** Éliminées ÷ arrivées, en % à une décimale ; `null` sans arrivée. */
  tauxElimination: number | null;
}

/** Critères de l'adresse (appartement, département, zone) en échec ensemble, parmi les sorties à l'adresse. */
export interface CumulsAdresse {
  /** Simulations réparties : celles dont le département et la zone sont connus. */
  total: number;
  /** Exclues par un seul des trois critères. */
  unSeulCritere: number;
  lignes: LigneDetail[];
  /** Département ou zone manquant : hors de la répartition. */
  indetermines: number;
}

export interface LigneDepartementSimulations {
  /** Code officiel (« 03 »). */
  codeDepartement: string;
  nomDepartement: string;
  pilote: boolean;
  simulations: number;
  eligibles: number;
  /** Part d'éligibles en %. */
  tauxEligibilite: number;
  /** Raison la plus fréquente parmi les non éligibles du département. */
  premierMotif: string | null;
}

export interface PointEvolutionVerdicts {
  /** Premier jour du pas, au format AAAA-MM-JJ. */
  date: string;
  simulations: number;
  eligibles: number;
  enCours?: boolean;
}

export interface LigneCommuneSimulations {
  /** Code INSEE. */
  codeCommune: string;
  /** Nom relevé à la simulation ; le code INSEE à défaut. */
  nomCommune: string;
  /** Code officiel du département (« 03 »). */
  codeDepartement: string;
  simulations: number;
  eligibles: number;
  /** Part d'éligibles en %. */
  tauxEligibilite: number;
  /** Raison la plus fréquente parmi les non éligibles de la commune. */
  premierMotif: string | null;
}

export interface SimulationsParCommune {
  /** Toutes les communes de la période, de la plus forte volumétrie à la plus faible. */
  communes: LigneCommuneSimulations[];
  /** Simulations enregistrées sans commune : hors du tableau. */
  sansCommune: number;
}

export interface SimulationsEligibiliteStats {
  chiffres: ChiffresSimulations;
  /** Toutes les raisons rencontrées, de la plus fréquente à la moins fréquente. */
  motifs: MotifSimulation[];
  /** Étapes dont la réponse élimine les non éligibles, dans l'ordre des questions. */
  etapesSortie: EtapeSortie[];
  cumulsAdresse: CumulsAdresse;
  reponses: CritereReponsesStats[];
  departements: LigneDepartementSimulations[];
  /** Code absent ou inconnu : hors du tableau. */
  sansDepartement: number;
  evolution: { granularite: GranulariteVisites; points: PointEvolutionVerdicts[] };
  /** Date ISO de la première simulation en base, tous filtres confondus ; `null` tant que la table est vide. */
  collecteDepuis: string | null;
}
