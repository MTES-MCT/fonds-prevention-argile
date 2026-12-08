import { describe, it, expect, vi, beforeEach } from "vitest";
import { UserRole } from "@/shared/domain/value-objects/user-role.enum";
import { AccessErrorCode } from "@/features/auth/permissions/domain";
import { BackofficePermission } from "@/features/auth/permissions/domain/value-objects/rbac-permissions";
import { createMockAuthUser, createEnvConfigMock } from "@/shared/testing/mocks";

vi.mock("@/features/auth/permissions/services/permissions.service", () => ({
  checkBackofficePermission: vi.fn(),
}));

vi.mock("../services/evolution-simulations.service", () => ({
  getEvolutionSimulations: vi.fn(),
}));

vi.mock("@/shared/config/env.config", () => createEnvConfigMock());

import { checkBackofficePermission } from "@/features/auth/permissions/services/permissions.service";
import { getEvolutionSimulations } from "../services/evolution-simulations.service";
import { getEvolutionSimulationsAction } from "./get-evolution-simulations.action";

const POINTS = [{ mois: "2026-01", total: 608, eligibles: 156, enCours: false }];

describe("getEvolutionSimulationsAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(checkBackofficePermission).mockResolvedValue({
      hasAccess: true,
      user: createMockAuthUser(UserRole.AMO),
    });
    vi.mocked(getEvolutionSimulations).mockResolvedValue(POINTS);
  });

  it("rend la série à un agent qui a STATS_READ", async () => {
    const result = await getEvolutionSimulationsAction("36", "maif");

    expect(result).toEqual({ success: true, data: POINTS });
    expect(checkBackofficePermission).toHaveBeenCalledWith(BackofficePermission.STATS_READ);
    expect(getEvolutionSimulations).toHaveBeenCalledWith("36", "maif");
  });

  it("accepte l'absence de filtre", async () => {
    await getEvolutionSimulationsAction(undefined, null);

    expect(getEvolutionSimulations).toHaveBeenCalledWith(undefined, null);
  });

  it("refuse sans la permission, sans interroger Matomo", async () => {
    vi.mocked(checkBackofficePermission).mockResolvedValue({
      hasAccess: false,
      reason: "Permission insuffisante",
      errorCode: AccessErrorCode.INSUFFICIENT_PERMISSIONS,
    });

    const result = await getEvolutionSimulationsAction();

    expect(result.success).toBe(false);
    expect(getEvolutionSimulations).not.toHaveBeenCalled();
  });

  it.each([
    ["un département qui porterait un second segment", "36;visitCount>0", null],
    ["un département hors format", "Indre", null],
    ["un partenaire inconnu", undefined, "inconnu"],
    ["un partenaire qui n'est pas une chaîne", undefined, { cle: "maif" }],
  ])("refuse %s, sans interroger Matomo", async (_cas, codeDepartement, partner) => {
    const result = await getEvolutionSimulationsAction(codeDepartement, partner);

    expect(result).toEqual({ success: false, error: "Filtres invalides" });
    expect(getEvolutionSimulations).not.toHaveBeenCalled();
  });

  it("rend un échec quand Matomo ne répond pas, jamais une série vide", async () => {
    vi.mocked(getEvolutionSimulations).mockRejectedValue(new Error("timeout"));

    const result = await getEvolutionSimulationsAction();

    expect(result.success).toBe(false);
  });
});
