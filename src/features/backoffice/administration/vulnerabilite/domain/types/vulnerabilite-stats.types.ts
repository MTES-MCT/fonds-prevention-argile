import type { GranulariteVisites } from "@/features/backoffice/administration/acquisition/domain/types/matomo.types";
import type { CategorieAffichee } from "@/features/vulnerabilite-rga/domain/value-objects/grille-categorisation";

/** « non_renseigne » : simulations antérieures à la question sur l'état de la maison. */
export const FILTRES_ETAT_MAISON = [
  "tous",
  "saine",
  "tres_peu_endommagee",
  "endommagee",
  "tres_endommagee",
  "non_renseigne",
] as const;
export type FiltreEtatMaison = (typeof FILTRES_ETAT_MAISON)[number];

export interface ReponseDistribution {
  reponse: string;
  label: string;
  count: number;
  /** Pourcentage par rapport au total des réponses données pour ce critère (ex: 42 pour 42%). */
  pourcentage: number;
}

export interface CritereReponsesStats {
  critereId: string;
  label: string;
  /** Nombre de simulations ayant répondu à ce critère (dénominateur des pourcentages). */
  total: number;
  reponses: ReponseDistribution[];
}

/** Nombre moyen de réponses de chaque catégorie par simulation ; null si aucune simulation sur la période. */
export type VulnerabilitePointsMoyens = Record<CategorieAffichee, number | null>;

export interface PointEvolutionSimulations {
  /** Premier jour du pas (jour, lundi ou 1er du mois), au format AAAA-MM-JJ. */
  date: string;
  simulations: number;
  /** Pas pas encore terminé : sa valeur monte encore. */
  enCours?: boolean;
}

export interface EvolutionSimulations {
  points: PointEvolutionSimulations[];
  granularite: GranulariteVisites;
}

export interface VulnerabiliteStatsBdd {
  totalSimulations: number;
  evolution: EvolutionSimulations;
  reponses: CritereReponsesStats[];
  pointsMoyens: VulnerabilitePointsMoyens;
  departements: VulnerabiliteDepartementsStats;
}

export interface VulnerabiliteTopDepartement {
  /** Code officiel (ex: "03") */
  codeDepartement: string;
  nomDepartement: string;
  simulations: number;
}

export interface VulnerabiliteDepartementsStats {
  parDepartement: VulnerabiliteTopDepartement[];
  /** Zone forte, maison non mitoyenne, dans un des départements pilotes : les critères que ce simulateur connaît. */
  eligiblesFonds: number;
  /** Code absent ou inconnu : hors du tableau et des parts. */
  sansDepartement: number;
}

/** Cohorte des comptes créés sur la période. */
export interface VulnerabiliteComptesStats {
  totalComptes: number;
  comptesAvecSimulation: number;
}
