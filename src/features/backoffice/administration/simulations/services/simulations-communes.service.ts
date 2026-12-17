import { simulationsEligibiliteRepo } from "@/shared/database/repositories";
import type { LigneCommune } from "@/shared/database/repositories/simulations-eligibilite.repository";
import { toOfficialCodeDepartement } from "@/shared/constants/departements.constants";
import type { PartnerKey } from "@/shared/domain/partners";
import { getFenetrePeriode } from "@/features/backoffice/administration/tableau-de-bord/domain/periode-window";
import type { PeriodeId } from "@/features/backoffice/administration/tableau-de-bord/domain/types/tableau-de-bord.types";
import type { LigneCommuneSimulations, SimulationsParCommune } from "../domain/simulations-stats.types";
import { libelleRaison, pourcent } from "./simulations-stats.service";

// Outre-mer : trois caractères. Sans exception levée, un code inattendu ne doit pas vider le tableau.
const departementDeLaCommune = (code: string) => code.slice(0, /^9[78]/.test(code) ? 3 : 2);

export function calculerCommunes(lignes: LigneCommune[]): SimulationsParCommune {
  const parCode = new Map<
    string,
    { nom: string | null; simulations: number; eligibles: number; motifs: Map<string, number> }
  >();
  let sansCommune = 0;

  for (const { codeCommune, nomCommune, eligible, raison, nombre } of lignes) {
    if (!codeCommune) {
      sansCommune += nombre;
      continue;
    }
    const cumul = parCode.get(codeCommune) ?? { nom: null, simulations: 0, eligibles: 0, motifs: new Map() };
    cumul.nom ??= nomCommune;
    cumul.simulations += nombre;
    if (eligible) cumul.eligibles += nombre;
    else if (raison) cumul.motifs.set(raison, (cumul.motifs.get(raison) ?? 0) + nombre);
    parCode.set(codeCommune, cumul);
  }

  const communes: LigneCommuneSimulations[] = [...parCode]
    .map(([code, { nom, simulations, eligibles, motifs }]) => {
      const premier = [...motifs].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
      return {
        codeCommune: code,
        nomCommune: nom ?? code,
        codeDepartement: departementDeLaCommune(code),
        simulations,
        eligibles,
        tauxEligibilite: pourcent(eligibles, simulations),
        premierMotif: premier ? libelleRaison(premier[0]) : null,
      };
    })
    .sort((a, b) => b.simulations - a.simulations || a.codeCommune.localeCompare(b.codeCommune));

  return { communes, sansCommune };
}

/** Simulations par commune (ADR-0059 amendé) : une commune à une seule simulation décrit presque un foyer. */
export async function getSimulationsParCommune(
  periodeId: PeriodeId,
  codeDepartement?: string,
  partenaire?: PartnerKey | null
): Promise<SimulationsParCommune> {
  const fenetre = getFenetrePeriode(periodeId);
  const lignes = await simulationsEligibiliteRepo.compterParCommune({
    debut: fenetre.debut,
    fin: fenetre.fin,
    codeDepartement: codeDepartement ? toOfficialCodeDepartement(codeDepartement) : undefined,
    partenaire: partenaire ?? undefined,
  });
  return calculerCommunes(lignes);
}
