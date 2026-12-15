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

export interface MotifSimulation {
  raison: string;
  label: string;
  nombre: number;
  /** Part des simulations non éligibles, en %. */
  pourcentage: number;
}

export interface EtapeSortie {
  etape: string;
  label: string;
  nombre: number;
  /** Part des simulations non éligibles, en %. */
  pourcentage: number;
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

export interface SimulationsEligibiliteStats {
  chiffres: ChiffresSimulations;
  /** Toutes les raisons rencontrées, de la plus fréquente à la moins fréquente. */
  motifs: MotifSimulation[];
  /** Étapes dont la réponse élimine les non éligibles, dans l'ordre des questions. */
  etapesSortie: EtapeSortie[];
  reponses: CritereReponsesStats[];
  departements: LigneDepartementSimulations[];
  /** Code absent ou inconnu : hors du tableau. */
  sansDepartement: number;
  evolution: { granularite: GranulariteVisites; points: PointEvolutionVerdicts[] };
}
