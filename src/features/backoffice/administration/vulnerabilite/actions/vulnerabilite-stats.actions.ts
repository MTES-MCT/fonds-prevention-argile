"use server";

import { checkBackofficePermission } from "@/features/auth/permissions/services/permissions.service";
import { BackofficePermission } from "@/features/auth/permissions/domain/value-objects/rbac-permissions";
import {
  getVulnerabiliteStatsBdd,
  getVulnerabiliteFunnel,
  getVulnerabiliteComptesStats,
} from "../services/vulnerabilite-stats.service";
import { z } from "zod";
import type { ActionResult } from "@/shared/types";
import {
  FILTRES_ETAT_MAISON,
  type FiltreEtatMaison,
  type VulnerabiliteComptesStats,
  type VulnerabiliteStatsBdd,
} from "../domain/types/vulnerabilite-stats.types";
import type { FunnelStatistiques } from "@/features/backoffice/administration/acquisition/domain/types/matomo-funnels.types";
import {
  PERIODES,
  type PeriodeId,
} from "@/features/backoffice/administration/tableau-de-bord/domain/types/tableau-de-bord.types";

const FiltresStatsSchema = z.object({
  periodeId: z.enum(PERIODES.map((p) => p.id) as [PeriodeId, ...PeriodeId[]]),
  etatMaison: z.enum(FILTRES_ETAT_MAISON),
});

/**
 * Récupère les statistiques d'usage du simulateur de vulnérabilité RGA : total de simulations,
 * répartition par réponse et points moyens (table anonyme `vulnerabilite_simulations`), filtrables par état de la maison.
 */
export async function getVulnerabiliteStatsAction(
  periodeId: PeriodeId,
  etatMaison: FiltreEtatMaison = "tous"
): Promise<ActionResult<VulnerabiliteStatsBdd>> {
  const permissionCheck = await checkBackofficePermission(BackofficePermission.STATS_READ);

  if (!permissionCheck.hasAccess) {
    return { success: false, error: "Permission insuffisante pour consulter les statistiques" };
  }

  const filtres = FiltresStatsSchema.safeParse({ periodeId, etatMaison });
  if (!filtres.success) return { success: false, error: "Filtres invalides" };

  try {
    const stats = await getVulnerabiliteStatsBdd(filtres.data.periodeId, filtres.data.etatMaison);
    return { success: true, data: stats };
  } catch (error) {
    console.error("Erreur lors de la recuperation des statistiques de vulnerabilite:", error);
    return { success: false, error: "Une erreur est survenue lors de la recuperation des statistiques." };
  }
}

/**
 * Récupère le funnel de conversion du simulateur de vulnérabilité (Matomo, 7 derniers jours).
 * `data: null` = funnel non configuré ou Matomo injoignable.
 */
export async function getVulnerabiliteFunnelAction(): Promise<ActionResult<FunnelStatistiques | null>> {
  const permissionCheck = await checkBackofficePermission(BackofficePermission.STATS_READ);

  if (!permissionCheck.hasAccess) {
    return { success: false, error: "Permission insuffisante" };
  }

  try {
    const funnel = await getVulnerabiliteFunnel();
    return { success: true, data: funnel };
  } catch (error) {
    console.error("Erreur lors de la recuperation du funnel vulnerabilite:", error);
    return { success: false, error: "Une erreur est survenue." };
  }
}

/**
 * Récupère, parmi les comptes créés sur la période, ceux ayant fait une simulation de vulnérabilité.
 */
export async function getVulnerabiliteComptesStatsAction(
  periodeId: PeriodeId
): Promise<ActionResult<VulnerabiliteComptesStats>> {
  const permissionCheck = await checkBackofficePermission(BackofficePermission.STATS_READ);

  if (!permissionCheck.hasAccess) {
    return { success: false, error: "Permission insuffisante" };
  }

  try {
    const stats = await getVulnerabiliteComptesStats(periodeId);
    return { success: true, data: stats };
  } catch (error) {
    console.error("Erreur lors de la recuperation des comptes avec simulation de vulnerabilite:", error);
    return { success: false, error: "Une erreur est survenue." };
  }
}
