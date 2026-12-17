import { describe, it, expect, vi, beforeEach } from "vitest";
import { UserRole } from "@/shared/domain/value-objects/user-role.enum";
import { AccessErrorCode } from "@/features/auth/permissions/domain";
import { createMockAuthUser } from "@/shared/testing/mocks";
import type { FiltreEtatMaison } from "../domain/types/vulnerabilite-stats.types";
import type { PeriodeId } from "@/features/backoffice/administration/tableau-de-bord/domain/types/tableau-de-bord.types";

vi.mock("@/features/auth/permissions/services/permissions.service", () => ({
  checkBackofficePermission: vi.fn(),
}));

vi.mock("../services/vulnerabilite-stats.service", () => ({
  getVulnerabiliteStatsBdd: vi.fn(),
  getVulnerabiliteFunnel: vi.fn(),
  getVulnerabiliteComptesStats: vi.fn(),
}));

import { checkBackofficePermission } from "@/features/auth/permissions/services/permissions.service";
import { getVulnerabiliteStatsBdd } from "../services/vulnerabilite-stats.service";
import { getVulnerabiliteStatsAction } from "./vulnerabilite-stats.actions";

describe("getVulnerabiliteStatsAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(checkBackofficePermission).mockResolvedValue({
      hasAccess: true,
      user: createMockAuthUser(UserRole.AMO),
    });
  });

  it("transmet la période et l'état de la maison au service", async () => {
    await getVulnerabiliteStatsAction("30j", "endommagee");

    expect(getVulnerabiliteStatsBdd).toHaveBeenCalledWith("30j", "endommagee");
  });

  it("ne filtre pas par défaut", async () => {
    await getVulnerabiliteStatsAction("30j");

    expect(getVulnerabiliteStatsBdd).toHaveBeenCalledWith("30j", "tous");
  });

  it("refuse un filtre inconnu sans lire la base", async () => {
    const result = await getVulnerabiliteStatsAction("30j", "fissuree" as FiltreEtatMaison);

    expect(result.success).toBe(false);
    expect(getVulnerabiliteStatsBdd).not.toHaveBeenCalled();
  });

  it("refuse une période inconnue sans lire la base", async () => {
    const result = await getVulnerabiliteStatsAction("2j" as PeriodeId, "tous");

    expect(result.success).toBe(false);
    expect(getVulnerabiliteStatsBdd).not.toHaveBeenCalled();
  });

  it("refuse sans la permission, sans lire la base", async () => {
    vi.mocked(checkBackofficePermission).mockResolvedValue({
      hasAccess: false,
      reason: "Permission insuffisante",
      errorCode: AccessErrorCode.INSUFFICIENT_PERMISSIONS,
    });

    const result = await getVulnerabiliteStatsAction("30j", "saine");

    expect(result.success).toBe(false);
    expect(getVulnerabiliteStatsBdd).not.toHaveBeenCalled();
  });
});
