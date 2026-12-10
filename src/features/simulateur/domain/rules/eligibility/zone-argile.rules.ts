import { EligibilityReason } from "../../value-objects/eligibility-reason.enum";
import { DEPARTEMENTS_ELIGIBLES_RGA } from "@/shared/constants/rga.constants";
import { RuleResult } from "../rule-result.types";

const ZONES_ELIGIBLES: readonly string[] = ["fort", "moyen"];

/**
 * Vérifie si le département est éligible (11 départements pilotes)
 */
export function checkDepartementEligible(codeDepartement: string | undefined): RuleResult {
  if (!codeDepartement) {
    return { passed: false, reason: EligibilityReason.DEPARTEMENT_NON_ELIGIBLE };
  }

  const passed = DEPARTEMENTS_ELIGIBLES_RGA.includes(codeDepartement as never);
  return {
    passed,
    reason: passed ? undefined : EligibilityReason.DEPARTEMENT_NON_ELIGIBLE,
  };
}

// L'aléa moyen est éligible au même titre que l'aléa fort.
export function checkZoneEligible(zoneExposition: string | null | undefined): RuleResult {
  if (!zoneExposition) {
    return { passed: false, reason: EligibilityReason.ZONE_NON_ELIGIBLE };
  }

  const passed = ZONES_ELIGIBLES.includes(zoneExposition);
  return {
    passed,
    reason: passed ? undefined : EligibilityReason.ZONE_NON_ELIGIBLE,
  };
}
