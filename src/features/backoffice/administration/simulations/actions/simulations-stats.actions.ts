"use server";

import { z } from "zod";
import { checkBackofficePermission, checkRoleAccess } from "@/features/auth/permissions/services/permissions.service";
import { BackofficePermission } from "@/features/auth/permissions/domain/value-objects/rbac-permissions";
import { isPartnerKey } from "@/shared/domain/partners";
import type { ActionResult } from "@/shared/types";
import { ROLES_SIMULATIONS_PAR_COMMUNE } from "../domain/acces-communes";
import { getSimulationsParCommune } from "../services/simulations-communes.service";
import { getSimulationsEligibiliteStats } from "../services/simulations-stats.service";
import type { SimulationsEligibiliteStats, SimulationsParCommune } from "../domain/simulations-stats.types";

const FiltresSchema = z.object({
  periodeId: z.enum(["7j", "30j", "90j", "6m", "12m", "tout"]),
  codeDepartement: z
    .string()
    .regex(/^(\d{1,3}|2[AB])$/)
    .optional(),
  partner: z.string().refine(isPartnerKey).nullish(),
});

// Agrégats anonymes, ouverts à tout agent comme les autres onglets de statistiques (ADR-0017).
export async function getSimulationsEligibiliteStatsAction(
  periodeId: unknown,
  codeDepartement?: unknown,
  partner?: unknown
): Promise<ActionResult<SimulationsEligibiliteStats>> {
  const permissionCheck = await checkBackofficePermission(BackofficePermission.STATS_READ);

  if (!permissionCheck.hasAccess) {
    return { success: false, error: "Permission insuffisante pour consulter les statistiques" };
  }

  const filtres = FiltresSchema.safeParse({ periodeId, codeDepartement, partner });
  if (!filtres.success) {
    return { success: false, error: "Filtres invalides" };
  }

  try {
    const { periodeId: periode, codeDepartement: departement, partner: partenaire } = filtres.data;
    return { success: true, data: await getSimulationsEligibiliteStats(periode, departement, partenaire) };
  } catch (error) {
    console.error(
      "[getSimulationsEligibiliteStatsAction] échec de la lecture:",
      error instanceof Error ? error.message : "erreur inconnue"
    );
    return { success: false, error: "Une erreur est survenue lors de la lecture des statistiques." };
  }
}

// Réservé aux administrateurs : dans une petite commune, une ligne décrit presque un foyer (ADR-0059 amendé).
export async function getSimulationsParCommuneAction(
  periodeId: unknown,
  codeDepartement?: unknown,
  partner?: unknown
): Promise<ActionResult<SimulationsParCommune>> {
  const acces = await checkRoleAccess(ROLES_SIMULATIONS_PAR_COMMUNE);

  if (!acces.hasAccess) {
    return { success: false, error: "Le détail par commune est réservé aux administrateurs" };
  }

  const filtres = FiltresSchema.safeParse({ periodeId, codeDepartement, partner });
  if (!filtres.success) {
    return { success: false, error: "Filtres invalides" };
  }

  try {
    const { periodeId: periode, codeDepartement: departement, partner: partenaire } = filtres.data;
    return { success: true, data: await getSimulationsParCommune(periode, departement, partenaire) };
  } catch (error) {
    console.error(
      "[getSimulationsParCommuneAction] échec de la lecture:",
      error instanceof Error ? error.message : "erreur inconnue"
    );
    return { success: false, error: "Une erreur est survenue lors de la lecture des statistiques." };
  }
}
