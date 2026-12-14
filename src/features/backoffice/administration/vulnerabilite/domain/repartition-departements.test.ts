import { describe, it, expect } from "vitest";
import { repartirParDepartement } from "./repartition-departements";

describe("repartirParDepartement", () => {
  it("calcule la part de chaque ligne et celle des départements hors pilotes", () => {
    const repartition = repartirParDepartement([
      { codeDepartement: "03", nomDepartement: "Allier", simulations: 50 },
      { codeDepartement: "75", nomDepartement: "Paris", simulations: 9 },
      { codeDepartement: "13", nomDepartement: "Bouches-du-Rhône", simulations: 1 },
    ]);

    expect(repartition.lignes.map((l) => [l.codeDepartement, l.pilote, l.part])).toEqual([
      ["03", true, 83.3],
      ["75", false, 15],
      ["13", false, 1.7],
    ]);
    expect(repartition).toMatchObject({
      total: 60,
      pilotes: { pilotes: 50, horsPilotes: 10, partPilotes: 83, partHorsPilotes: 17 },
    });
  });

  it("ne divise pas par zéro sans simulation", () => {
    expect(repartirParDepartement([])).toEqual({ lignes: [], total: 0, pilotes: null });
  });
});
