import { describe, it, expect } from "vitest";
import { cleMois, construireEvolutionSimulations, libelleMois, plageDepuisLancement } from "./evolution-simulations";

const ELIGIBLE = "simulateur_result_eligible";
const NON_ELIGIBLE = "simulateur_result_non_eligible";

function mois(entrees: Record<string, Record<string, number>>): Map<string, Map<string, number>> {
  return new Map(Object.entries(entrees).map(([cle, events]) => [cle, new Map(Object.entries(events))]));
}

const EN_COURS = "2026-12";

describe("construireEvolutionSimulations", () => {
  it("donne par mois le total des deux verdicts et la part éligible", () => {
    const points = construireEvolutionSimulations(
      mois({
        "2026-01": { [ELIGIBLE]: 156, [NON_ELIGIBLE]: 452, simulateur_start: 900 },
        "2026-02": { [ELIGIBLE]: 411, [NON_ELIGIBLE]: 2127 },
      }),
      EN_COURS
    );

    expect(points).toEqual([
      { mois: "2026-01", total: 608, eligibles: 156, enCours: false },
      { mois: "2026-02", total: 2538, eligibles: 411, enCours: false },
    ]);
  });

  it("garde le mois en cours et le marque comme partiel", () => {
    const points = construireEvolutionSimulations(
      mois({
        "2026-11": { [ELIGIBLE]: 716, [NON_ELIGIBLE]: 3556 },
        "2026-12": { [ELIGIBLE]: 63, [NON_ELIGIBLE]: 232 },
      }),
      EN_COURS
    );

    expect(points).toEqual([
      { mois: "2026-11", total: 4272, eligibles: 716, enCours: false },
      { mois: "2026-12", total: 295, eligibles: 63, enCours: true },
    ]);
  });

  it("garde à zéro le mois en cours quand il n'a encore aucun évènement, le premier du mois", () => {
    const points = construireEvolutionSimulations(mois({ "2026-11": { [ELIGIBLE]: 716 }, "2026-12": {} }), EN_COURS);

    expect(points[1]).toEqual({ mois: "2026-12", total: 0, eligibles: 0, enCours: true });
  });

  it("retire les mois de tête où Matomo ne mesurait rien, au lieu d'y afficher zéro", () => {
    const points = construireEvolutionSimulations(
      mois({ "2025-10": {}, "2025-11": {}, "2025-12": {}, "2026-01": { [ELIGIBLE]: 3 } }),
      EN_COURS
    );

    expect(points.map((p) => p.mois)).toEqual(["2026-01"]);
  });

  it("garde à zéro un mois mesuré sans résultat, et un mois vide après la première mesure", () => {
    const points = construireEvolutionSimulations(
      mois({ "2026-01": { simulateur_start: 12 }, "2026-02": {}, "2026-03": { [NON_ELIGIBLE]: 4 } }),
      EN_COURS
    );

    expect(points.map((p) => [p.mois, p.total, p.eligibles])).toEqual([
      ["2026-01", 0, 0],
      ["2026-02", 0, 0],
      ["2026-03", 4, 0],
    ]);
  });

  it("remet les mois dans l'ordre, quel que soit celui de la réponse", () => {
    const points = construireEvolutionSimulations(
      mois({ "2026-03": { [ELIGIBLE]: 1 }, "2026-01": { [ELIGIBLE]: 2 }, "2026-02": { [ELIGIBLE]: 3 } }),
      EN_COURS
    );

    expect(points.map((p) => p.mois)).toEqual(["2026-01", "2026-02", "2026-03"]);
  });

  it("rend une série vide quand aucun mois n'a d'évènement", () => {
    expect(construireEvolutionSimulations(mois({ "2025-10": {}, "2025-11": {} }), EN_COURS)).toEqual([]);
  });

  it("refuse une clé qui n'est pas un mois, plutôt que de la placer au hasard sur l'axe", () => {
    expect(() =>
      construireEvolutionSimulations(mois({ "2026-01-05,2026-01-11": { [ELIGIBLE]: 1 } }), EN_COURS)
    ).toThrow(/cle de mois/);
  });
});

describe("plageDepuisLancement", () => {
  it("va du premier jour du mois de départ à aujourd'hui, heure retirée", () => {
    const plage = plageDepuisLancement(new Date(2025, 9, 16), new Date(2026, 11, 3, 14, 30));

    expect(plage.debut).toEqual(new Date(2025, 9, 1));
    expect(plage.fin).toEqual(new Date(2026, 11, 3));
  });
});

describe("cleMois", () => {
  it("donne la clé Matomo du mois, sur deux chiffres", () => {
    expect(cleMois(new Date(2026, 11, 3))).toBe("2026-12");
    expect(cleMois(new Date(2026, 0, 31, 23, 59))).toBe("2026-01");
  });
});

describe("libelleMois", () => {
  it("abrège le mois pour l'axe et l'écrit en entier pour le texte", () => {
    expect(libelleMois("2026-01")).toBe("janv. 2026");
    expect(libelleMois("2026-01", "long")).toBe("janvier 2026");
  });
});
