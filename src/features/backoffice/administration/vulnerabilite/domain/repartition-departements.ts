import { isDepartementEligible } from "@/shared/constants/rga.constants";
import {
  estCodeDepartementConnu,
  repartitionPilotes,
  type RepartitionPilotes,
} from "@/features/backoffice/administration/acquisition/domain/simulations-departement";
import { getDepartementName, toOfficialCodeDepartement } from "@/shared/constants/departements.constants";
import { remplitCriteresEligibiliteFondsDepuis } from "@/features/vulnerabilite-rga/domain/services/eligibilite-fonds.service";
import type { ReponseAleaRga } from "@/features/vulnerabilite-rga/domain/types/vulnerabilite-reponses.types";
import type { VulnerabiliteDepartementsStats, VulnerabiliteTopDepartement } from "./types/vulnerabilite-stats.types";

interface SimulationLocalisee {
  codeDepartement: string | null;
  aleaRga: string | null;
  mitoyennete: string | null;
  etatMaison?: string | null;
}

export function compterParDepartement(simulations: SimulationLocalisee[]): VulnerabiliteDepartementsStats {
  const parCode = new Map<string, number>();
  let eligiblesFonds = 0;
  let sansDepartement = 0;

  for (const s of simulations) {
    if (!s.codeDepartement || !estCodeDepartementConnu(s.codeDepartement)) {
      sansDepartement++;
      continue;
    }
    const code = toOfficialCodeDepartement(s.codeDepartement);
    parCode.set(code, (parCode.get(code) ?? 0) + 1);
    const eligible = remplitCriteresEligibiliteFondsDepuis({
      codeDepartement: code,
      aleaRga: (s.aleaRga ?? undefined) as ReponseAleaRga | undefined,
      mitoyennete: s.mitoyennete ?? undefined,
      etatMaison: s.etatMaison ?? undefined,
    });
    if (eligible) eligiblesFonds++;
  }

  const parDepartement = [...parCode]
    .map(([code, nombre]) => ({
      codeDepartement: code,
      nomDepartement: getDepartementName(code) ?? code,
      simulations: nombre,
    }))
    .sort((a, b) => b.simulations - a.simulations || a.codeDepartement.localeCompare(b.codeDepartement));

  return { parDepartement, eligiblesFonds, sansDepartement };
}

export interface LigneRepartitionDepartement extends VulnerabiliteTopDepartement {
  pilote: boolean;
  /** Part du total des lignes, en %, à une décimale. */
  part: number;
}

export interface RepartitionDepartements {
  lignes: LigneRepartitionDepartement[];
  total: number;
  pilotes: RepartitionPilotes | null;
  /** Sous-ensemble des pilotes ; part arrondie, bornée à celle des pilotes pour que la barre fasse 100. */
  eligiblesFonds: { nombre: number; part: number };
  sansDepartement: number;
}

function part(valeur: number, total: number): number {
  return total > 0 ? Math.round((valeur / total) * 1000) / 10 : 0;
}

export function repartirParDepartement(stats: VulnerabiliteDepartementsStats): RepartitionDepartements {
  const total = stats.parDepartement.reduce((somme, d) => somme + d.simulations, 0);
  const lignes = stats.parDepartement.map((d) => ({
    ...d,
    pilote: isDepartementEligible(d.codeDepartement),
    part: part(d.simulations, total),
  }));
  const pilotes = repartitionPilotes(lignes);
  const partEligibles = total > 0 ? Math.round((stats.eligiblesFonds / total) * 100) : 0;
  return {
    lignes,
    total,
    pilotes,
    eligiblesFonds: { nombre: stats.eligiblesFonds, part: Math.min(partEligibles, pilotes?.partPilotes ?? 0) },
    sansDepartement: stats.sansDepartement,
  };
}
