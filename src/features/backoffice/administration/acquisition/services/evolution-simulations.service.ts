import { getClientEnv } from "@/shared/config/env.config";
import { toOfficialCodeDepartement } from "@/shared/constants/departements.constants";
import type { PartnerKey } from "@/shared/domain/partners";
import { SERVICE_START_DATE } from "@/features/backoffice/administration/tableau-de-bord/domain/types/tableau-de-bord.types";
import {
  buildDepartementSegment,
  buildPartnerSegment,
  combineSegments,
  fetchMatomoEventsParSousPeriode,
} from "../adapters/matomo-api.adapter";
import { formaterDateMatomo } from "../domain/decoupage-periode";
import {
  construireEvolutionSimulations,
  plageMoisComplets,
  type PointEvolutionSimulations,
} from "../domain/evolution-simulations";

/**
 * Visites avec un résultat par mois complet depuis le lancement, anonymes comprises.
 * Lève si Matomo échoue ou si le département demandé n'a pas de dimension configurée :
 * l'appelant affiche « Indisponible », jamais une courbe à zéro.
 */
export async function getEvolutionSimulations(
  codeDepartement?: string,
  partner?: PartnerKey | null,
  maintenant: Date = new Date()
): Promise<PointEvolutionSimulations[]> {
  const plage = plageMoisComplets(SERVICE_START_DATE, maintenant);
  if (!plage) return [];

  let segmentDepartement: string | undefined;
  if (codeDepartement) {
    const dimensionId = Number(getClientEnv().NEXT_PUBLIC_MATOMO_DIMENSION_DEPARTEMENT_ID);
    if (!dimensionId) throw new Error("Dimension Matomo du departement non configuree");
    segmentDepartement = buildDepartementSegment(toOfficialCodeDepartement(codeDepartement), dimensionId);
  }

  // Un seul appel en `month` sur des mois entiers : archives déjà calculées, aucun bord à combler (ADR-0033).
  const evenementsParMois = await fetchMatomoEventsParSousPeriode({
    period: "month",
    date: `${formaterDateMatomo(plage.debut)},${formaterDateMatomo(plage.fin)}`,
    segment: combineSegments(segmentDepartement, buildPartnerSegment(partner)),
  });

  return construireEvolutionSimulations(evenementsParMois);
}
