import { beforeEach, describe, expect, it, vi } from "vitest";
import { checkBackofficePermission, checkRoleAccess } from "@/features/auth/permissions/services/permissions.service";
import { BackofficePermission } from "@/features/auth/permissions/domain/value-objects/rbac-permissions";
import { UserRole } from "@/shared/domain/value-objects";
import { getSimulationsParCommune } from "../services/simulations-communes.service";
import { getSimulationsEligibiliteStats } from "../services/simulations-stats.service";
import { getSimulationsEligibiliteStatsAction, getSimulationsParCommuneAction } from "./simulations-stats.actions";

vi.mock("@/features/auth/permissions/services/permissions.service", () => ({
  checkBackofficePermission: vi.fn(),
  checkRoleAccess: vi.fn(),
}));
vi.mock("../services/simulations-stats.service", () => ({ getSimulationsEligibiliteStats: vi.fn() }));
vi.mock("../services/simulations-communes.service", () => ({ getSimulationsParCommune: vi.fn() }));

const permission = vi.mocked(checkBackofficePermission);
const lire = vi.mocked(getSimulationsEligibiliteStats);

describe("getSimulationsEligibiliteStatsAction", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    permission.mockResolvedValue({ hasAccess: true } as Awaited<ReturnType<typeof checkBackofficePermission>>);
    lire.mockResolvedValue({} as Awaited<ReturnType<typeof getSimulationsEligibiliteStats>>);
  });

  it("sans STATS_READ (demandeur, visiteur) → refus, sans lecture en base", async () => {
    permission.mockResolvedValue({ hasAccess: false } as Awaited<ReturnType<typeof checkBackofficePermission>>);

    const resultat = await getSimulationsEligibiliteStatsAction("30j");

    expect(permission).toHaveBeenCalledWith(BackofficePermission.STATS_READ);
    expect(resultat.success).toBe(false);
    expect(lire).not.toHaveBeenCalled();
  });

  it("transmet période, département et partenaire validés", async () => {
    const resultat = await getSimulationsEligibiliteStatsAction("90j", "36", "maif");

    expect(resultat.success).toBe(true);
    expect(lire).toHaveBeenCalledWith("90j", "36", "maif");
  });

  it.each([
    ["une période inconnue", ["1an", undefined, undefined]],
    ["un département qui n'en est pas un", ["30j", "36' OR 1=1", undefined]],
    ["un partenaire inconnu", ["30j", undefined, "site-inconnu"]],
  ])("refuse %s, sans lecture en base", async (_cas, [periode, departement, partenaire]) => {
    const resultat = await getSimulationsEligibiliteStatsAction(periode, departement, partenaire);

    expect(resultat).toEqual({ success: false, error: "Filtres invalides" });
    expect(lire).not.toHaveBeenCalled();
  });

  it("une panne de la base donne une erreur lisible, sans détail technique", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    lire.mockRejectedValue(new Error("connexion refusée à 10.0.0.4"));

    const resultat = await getSimulationsEligibiliteStatsAction("30j");

    expect(resultat).toEqual({
      success: false,
      error: "Une erreur est survenue lors de la lecture des statistiques.",
    });
    error.mockRestore();
  });
});

describe("getSimulationsParCommuneAction", () => {
  const role = vi.mocked(checkRoleAccess);
  const lireCommunes = vi.mocked(getSimulationsParCommune);

  beforeEach(() => {
    vi.clearAllMocks();
    role.mockResolvedValue({ hasAccess: true } as Awaited<ReturnType<typeof checkRoleAccess>>);
    lireCommunes.mockResolvedValue({ communes: [], sansCommune: 0 });
  });

  it("n'admet que l'administrateur et le super-administrateur", async () => {
    await getSimulationsParCommuneAction("30j");

    expect(role).toHaveBeenCalledWith([UserRole.SUPER_ADMINISTRATEUR, UserRole.ADMINISTRATEUR]);
  });

  it("autre rôle (AMO, Aller-vers, analyste, demandeur) → refus, sans lecture en base", async () => {
    role.mockResolvedValue({ hasAccess: false } as Awaited<ReturnType<typeof checkRoleAccess>>);

    const resultat = await getSimulationsParCommuneAction("30j", "36");

    expect(resultat.success).toBe(false);
    expect(lireCommunes).not.toHaveBeenCalled();
    // La permission de statistiques, ouverte à tout agent, ne suffit pas à ouvrir le détail par commune.
    expect(vi.mocked(checkBackofficePermission)).not.toHaveBeenCalled();
  });

  it("transmet période, département et partenaire validés", async () => {
    const resultat = await getSimulationsParCommuneAction("90j", "36", "maif");

    expect(resultat).toEqual({ success: true, data: { communes: [], sansCommune: 0 } });
    expect(lireCommunes).toHaveBeenCalledWith("90j", "36", "maif");
  });

  it("refuse des filtres hors format, sans lecture en base", async () => {
    expect(await getSimulationsParCommuneAction("30j", "36' OR 1=1")).toEqual({
      success: false,
      error: "Filtres invalides",
    });
    expect(lireCommunes).not.toHaveBeenCalled();
  });
});
