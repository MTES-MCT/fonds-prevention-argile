import { describe, it, expect } from "vitest";
import { compterParDepartement, repartirParDepartement } from "./repartition-departements";

const simulation = (codeDepartement: string | null, aleaRga = "fort", mitoyennete: string | null = "pas_mitoyen") => ({
  codeDepartement,
  aleaRga,
  mitoyennete,
});

describe("compterParDepartement", () => {
  it("compte les éligibles au fonds : zone forte, maison non mitoyenne, département pilote", () => {
    const stats = compterParDepartement([
      simulation("36"),
      simulation("3"), // ancien format, pilote
      simulation("36", "moyen"),
      simulation("36", "fort", "mitoyen_voisin_sans_travaux"),
      simulation("36", "fort", null), // mitoyenneté non répondue
      simulation("75"), // hors pilotes
    ]);

    expect(stats.eligiblesFonds).toBe(2);
    expect(stats.parDepartement).toEqual([
      { codeDepartement: "36", nomDepartement: "Indre", simulations: 4 },
      { codeDepartement: "03", nomDepartement: "Allier", simulations: 1 },
      { codeDepartement: "75", nomDepartement: "Paris", simulations: 1 },
    ]);
  });

  it("met à part les simulations sans département connu", () => {
    const stats = compterParDepartement([simulation(null), simulation("999"), simulation("36")]);

    expect(stats).toMatchObject({ sansDepartement: 2, eligiblesFonds: 1 });
    expect(stats.parDepartement).toHaveLength(1);
  });
});

describe("repartirParDepartement", () => {
  it("calcule la part de chaque ligne, des pilotes et des éligibles au fonds", () => {
    const repartition = repartirParDepartement({
      parDepartement: [
        { codeDepartement: "03", nomDepartement: "Allier", simulations: 50 },
        { codeDepartement: "75", nomDepartement: "Paris", simulations: 9 },
        { codeDepartement: "13", nomDepartement: "Bouches-du-Rhône", simulations: 1 },
      ],
      eligiblesFonds: 20,
      sansDepartement: 0,
    });

    expect(repartition.lignes.map((l) => [l.codeDepartement, l.pilote, l.part])).toEqual([
      ["03", true, 83.3],
      ["75", false, 15],
      ["13", false, 1.7],
    ]);
    expect(repartition).toMatchObject({
      total: 60,
      pilotes: { pilotes: 50, horsPilotes: 10, partPilotes: 83, partHorsPilotes: 17 },
      eligiblesFonds: { nombre: 20, part: 33 },
    });
  });

  it("borne la part des éligibles à celle des pilotes quand les arrondis débordent", () => {
    const { pilotes, eligiblesFonds } = repartirParDepartement({
      parDepartement: [
        { codeDepartement: "36", nomDepartement: "Indre", simulations: 101 },
        { codeDepartement: "75", nomDepartement: "Paris", simulations: 99 },
      ],
      eligiblesFonds: 101,
      sansDepartement: 0,
    });

    expect(pilotes?.partPilotes).toBe(50);
    expect(eligiblesFonds.part).toBe(50);
  });

  it("ne divise pas par zéro sans simulation", () => {
    expect(repartirParDepartement({ parDepartement: [], eligiblesFonds: 0, sansDepartement: 0 })).toMatchObject({
      total: 0,
      pilotes: null,
      eligiblesFonds: { nombre: 0, part: 0 },
    });
  });
});
