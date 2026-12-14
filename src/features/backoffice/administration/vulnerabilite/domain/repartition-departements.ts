import { isDepartementEligible } from "@/shared/constants/rga.constants";
import type { VulnerabiliteTopDepartement } from "./types/vulnerabilite-stats.types";

export interface LigneRepartitionDepartement extends VulnerabiliteTopDepartement {
  pilote: boolean;
  /** Part du total des lignes, en %, à une décimale. */
  part: number;
}

export interface RepartitionDepartements {
  lignes: LigneRepartitionDepartement[];
  total: number;
  horsPilotes: number;
  partHorsPilotes: number;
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
  const horsPilotes = lignes.filter((l) => !l.pilote).reduce((somme, l) => somme + l.simulations, 0);
  return { lignes, total, horsPilotes, partHorsPilotes: part(horsPilotes, total) };
}
