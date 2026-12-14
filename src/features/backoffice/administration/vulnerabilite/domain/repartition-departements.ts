import { isDepartementEligible } from "@/shared/constants/rga.constants";
import {
  repartitionPilotes,
  type RepartitionPilotes,
} from "@/features/backoffice/administration/acquisition/domain/simulations-departement";
import type { VulnerabiliteTopDepartement } from "./types/vulnerabilite-stats.types";

export interface LigneRepartitionDepartement extends VulnerabiliteTopDepartement {
  pilote: boolean;
  /** Part du total des lignes, en %, à une décimale. */
  part: number;
}

export interface RepartitionDepartements {
  lignes: LigneRepartitionDepartement[];
  total: number;
  pilotes: RepartitionPilotes | null;
}

function part(valeur: number, total: number): number {
  return total > 0 ? Math.round((valeur / total) * 1000) / 10 : 0;
}

export function repartirParDepartement(departements: VulnerabiliteTopDepartement[]): RepartitionDepartements {
  const total = departements.reduce((somme, d) => somme + d.simulations, 0);
  const lignes = departements.map((d) => ({
    ...d,
    pilote: isDepartementEligible(d.codeDepartement),
    part: part(d.simulations, total),
  }));
  return { lignes, total, pilotes: repartitionPilotes(lignes) };
}
