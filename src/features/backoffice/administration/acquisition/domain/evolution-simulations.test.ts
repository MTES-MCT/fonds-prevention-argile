import { describe, it, expect } from "vitest";
import { construireEvolutionSimulations, libelleMois, plageMoisComplets } from "./evolution-simulations";

const ELIGIBLE = "simulateur_result_eligible";
const NON_ELIGIBLE = "simulateur_result_non_eligible";

function mois(entrees: Record<string, Record<string, number>>): Map<string, Map<string, number>> {
  return new Map(Object.entries(entrees).map(([cle, events]) => [cle, new Map(Object.entries(events))]));
}

describe("construireEvolutionSimulations", () => {
  it("donne par mois le total des deux verdicts et la part éligible", () => {
    const points = construireEvolutionSimulations(
      mois({
        "2026-01": { [ELIGIBLE]: 156, [NON_ELIGIBLE]: 452, simulateur_start: 900 },
        "2026-02": { [ELIGIBLE]: 411, [NON_ELIGIBLE]: 2127 },
      })
    );

    expect(points).toEqual([
      { mois: "2026-01", total: 608, eligibles: 156 },
      { mois: "2026-02", total: 2538, eligibles: 411 },
    ]);
  });

  it("retire les mois de tête où Matomo ne mesurait rien, au lieu d'y afficher zéro", () => {
    const points = construireEvolutionSimulations(
      mois({ "2025-10": {}, "2025-11": {}, "2025-12": {}, "2026-01": { [ELIGIBLE]: 3 } })
    );

    expect(points.map((p) => p.mois)).toEqual(["2026-01"]);
  });

  it("garde à zéro un mois mesuré sans résultat, et un mois vide après la première mesure", () => {
    const points = construireEvolutionSimulations(
      mois({ "2026-01": { simulateur_start: 12 }, "2026-02": {}, "2026-03": { [NON_ELIGIBLE]: 4 } })
    );

    expect(points).toEqual([
      { mois: "2026-01", total: 0, eligibles: 0 },
      { mois: "2026-02", total: 0, eligibles: 0 },
      { mois: "2026-03", total: 4, eligibles: 0 },
    ]);
  });

  it("remet les mois dans l'ordre, quel que soit celui de la réponse", () => {
    const points = construireEvolutionSimulations(
      mois({ "2026-03": { [ELIGIBLE]: 1 }, "2026-01": { [ELIGIBLE]: 2 }, "2026-02": { [ELIGIBLE]: 3 } })
    );

    expect(points.map((p) => p.mois)).toEqual(["2026-01", "2026-02", "2026-03"]);
  });

  it("rend une série vide quand aucun mois n'a d'évènement", () => {
    expect(construireEvolutionSimulations(mois({ "2025-10": {}, "2025-11": {} }))).toEqual([]);
  });

  it("refuse une clé qui n'est pas un mois, plutôt que de la placer au hasard sur l'axe", () => {
    expect(() => construireEvolutionSimulations(mois({ "2026-01-05,2026-01-11": { [ELIGIBLE]: 1 } }))).toThrow(
      /cle de mois/
    );
  });
});

describe("plageMoisComplets", () => {
  it("va du premier jour du mois de départ au dernier jour du mois précédent", () => {
    const plage = plageMoisComplets(new Date(2025, 9, 16), new Date(2026, 11, 3));

    expect(plage?.debut).toEqual(new Date(2025, 9, 1));
    expect(plage?.fin).toEqual(new Date(2026, 10, 30));
  });

  it("s'arrête en décembre de l'année précédente quand on est en janvier", () => {
    expect(plageMoisComplets(new Date(2025, 9, 16), new Date(2026, 0, 15))?.fin).toEqual(new Date(2025, 11, 31));
  });

  it("ne rend rien tant qu'aucun mois n'est complet", () => {
    expect(plageMoisComplets(new Date(2025, 9, 16), new Date(2025, 9, 28))).toBeNull();
  });
});

describe("libelleMois", () => {
  it("abrège le mois pour l'axe et l'écrit en entier pour le texte", () => {
    expect(libelleMois("2026-01")).toBe("janv. 2026");
    expect(libelleMois("2026-01", "long")).toBe("janvier 2026");
  });
});
