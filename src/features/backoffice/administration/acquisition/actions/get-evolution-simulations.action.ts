"use server";

import { z } from "zod";
import { checkBackofficePermission } from "@/features/auth/permissions/services/permissions.service";
import { BackofficePermission } from "@/features/auth/permissions/domain/value-objects/rbac-permissions";
import { isPartnerKey } from "@/shared/domain/partners";
import type { ActionResult } from "@/shared/types";
import { getEvolutionSimulations } from "../services/evolution-simulations.service";
import type { PointEvolutionSimulations } from "../domain/evolution-simulations";

// Le code part dans un segment Matomo : seul un code de département y entre.
const FiltresSchema = z.object({
  codeDepartement: z
    .string()
    .regex(/^(\d{1,3}|2[AB])$/)
    .optional(),
  partner: z.string().refine(isPartnerKey).nullish(),
});

/**
 * Visites avec un résultat par mois depuis le lancement (agrégats Matomo, non nominatifs).
 * Permission : STATS_READ, périmètre national comme le reste de l'onglet (ADR-0017).
 */
export async function getEvolutionSimulationsAction(
  codeDepartement?: unknown,
  partner?: unknown
): Promise<ActionResult<PointEvolutionSimulations[]>> {
  const permissionCheck = await checkBackofficePermission(BackofficePermission.STATS_READ);

  if (!permissionCheck.hasAccess) {
    return { success: false, error: "Permission insuffisante pour consulter les statistiques" };
  }

  const filtres = FiltresSchema.safeParse({ codeDepartement, partner });
  if (!filtres.success) {
    return { success: false, error: "Filtres invalides" };
  }

  try {
    return {
      success: true,
      data: await getEvolutionSimulations(filtres.data.codeDepartement, filtres.data.partner),
    };
  } catch (error) {
    console.error(
      "[matomo] echec evolution des simulations:",
      error instanceof Error ? error.message : "erreur inconnue"
    );
    return { success: false, error: "Matomo n'a pas répondu." };
  }
}
