import { describe, it, expect, vi, beforeEach } from "vitest";

const env = vi.hoisted(() => ({ dimension: "5" as string | undefined }));

vi.mock("@/shared/config/env.config", () => ({
  getClientEnv: vi.fn(() => ({ NEXT_PUBLIC_MATOMO_DIMENSION_DEPARTEMENT_ID: env.dimension })),
  getServerEnv: vi.fn(() => ({})),
}));

vi.mock("../adapters/matomo-api.adapter", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../adapters/matomo-api.adapter")>()),
  fetchMatomoEventsParSousPeriode: vi.fn(),
}));

import { fetchMatomoEventsParSousPeriode } from "../adapters/matomo-api.adapter";
import { getEvolutionSimulations } from "./evolution-simulations.service";

const MAINTENANT = new Date(2026, 11, 3);

const reponse = new Map([
  ["2025-12", new Map<string, number>()],
  [
    "2026-01",
    new Map([
      ["simulateur_result_eligible", 156],
      ["simulateur_result_non_eligible", 452],
    ]),
  ],
]);

describe("getEvolutionSimulations", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    env.dimension = "5";
    vi.mocked(fetchMatomoEventsParSousPeriode).mockResolvedValue(reponse);
  });

  it("demande en un appel tous les mois, du lancement à aujourd'hui", async () => {
    const points = await getEvolutionSimulations(undefined, null, MAINTENANT);

    expect(fetchMatomoEventsParSousPeriode).toHaveBeenCalledTimes(1);
    expect(fetchMatomoEventsParSousPeriode).toHaveBeenCalledWith({
      period: "month",
      date: "2025-10-01,2026-12-03",
      segment: undefined,
    });
    expect(points).toEqual([{ mois: "2026-01", total: 608, eligibles: 156, enCours: false }]);
  });

  it("marque le mois d'aujourd'hui comme mois en cours", async () => {
    vi.mocked(fetchMatomoEventsParSousPeriode).mockResolvedValue(
      new Map([
        ["2026-11", new Map([["simulateur_result_eligible", 716]])],
        ["2026-12", new Map([["simulateur_result_eligible", 63]])],
      ])
    );

    const points = await getEvolutionSimulations(undefined, null, MAINTENANT);

    expect(points.map((p) => [p.mois, p.enCours])).toEqual([
      ["2026-11", false],
      ["2026-12", true],
    ]);
  });

  it("filtre sur le département au format officiel", async () => {
    await getEvolutionSimulations("3", null, MAINTENANT);

    expect(vi.mocked(fetchMatomoEventsParSousPeriode).mock.calls[0][0].segment).toBe("dimension5==03");
  });

  it("combine le département et le partenaire", async () => {
    await getEvolutionSimulations("36", "maif", MAINTENANT);

    expect(vi.mocked(fetchMatomoEventsParSousPeriode).mock.calls[0][0].segment).toBe(
      "dimension5==36;referrerName==auxalentours.maif.fr"
    );
  });

  it("échoue sans appeler Matomo quand le département n'a pas de dimension, plutôt que de rendre le national", async () => {
    env.dimension = undefined;

    await expect(getEvolutionSimulations("36", null, MAINTENANT)).rejects.toThrow(/Dimension Matomo/);
    expect(fetchMatomoEventsParSousPeriode).not.toHaveBeenCalled();
  });

  it("laisse remonter une panne Matomo", async () => {
    vi.mocked(fetchMatomoEventsParSousPeriode).mockRejectedValue(new Error("timeout"));

    await expect(getEvolutionSimulations(undefined, null, MAINTENANT)).rejects.toThrow("timeout");
  });
});
