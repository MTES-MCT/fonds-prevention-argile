import { describe, it, expect } from "vitest";
import { aggregerEvolution } from "./evolution-temporelle";

const serie = (...iso: string[]) => [{ nom: "A", dates: iso.map((d) => new Date(d)) }];

describe("aggregerEvolution", () => {
  it("retourne un axe vide, séries conservées, quand aucune date", () => {
    expect(aggregerEvolution([{ nom: "A", dates: [] }], "mois")).toEqual({
      labels: [],
      series: [{ nom: "A", counts: [] }],
      granularite: "mois",
    });
  });

  it("compte plusieurs dates dans le même jour", () => {
    const result = aggregerEvolution(serie("2026-01-15T08:00:00Z", "2026-01-15T22:00:00Z"), "jour");
    expect(result.labels).toEqual(["15/01"]);
    expect(result.series[0].counts).toEqual([2]);
  });

  it("initialise les jours intermédiaires sans données à 0", () => {
    const result = aggregerEvolution(serie("2026-01-01T12:00:00Z", "2026-01-04T12:00:00Z"), "jour");
    expect(result.labels).toEqual(["01/01", "02/01", "03/01", "04/01"]);
    expect(result.series[0].counts).toEqual([1, 0, 0, 1]);
  });

  it("groupe un dimanche avec le lundi précédent en granularité semaine", () => {
    // 2026-01-05 = lundi, 2026-01-11 = dimanche, 2026-02-15 = dimanche
    const result = aggregerEvolution(
      serie("2026-01-05T12:00:00Z", "2026-01-11T12:00:00Z", "2026-02-15T12:00:00Z"),
      "semaine"
    );
    const compte = (label: string) => result.series[0].counts[result.labels.indexOf(label)];
    expect(compte("05/01/26")).toBe(2);
    expect(compte("09/02/26")).toBe(1);
  });

  it("groupe par mois calendaire, mois vides compris, à travers un changement d'année", () => {
    const result = aggregerEvolution(
      serie("2025-11-30T23:00:00Z", "2025-11-01T00:00:00Z", "2026-01-31T12:00:00Z", "2026-02-01T00:00:00Z"),
      "mois"
    );
    expect(result.labels).toEqual(["nov. 2025", "déc. 2025", "janv. 2026", "févr. 2026"]);
    expect(result.series[0].counts).toEqual([2, 0, 1, 1]);
  });

  it("aligne toutes les séries sur un axe commun couvrant l'ensemble des dates", () => {
    const result = aggregerEvolution(
      [
        { nom: "Demandeurs", dates: [new Date("2026-01-10T00:00:00Z")] },
        { nom: "Éligibilités", dates: [new Date("2026-03-02T00:00:00Z")] },
        { nom: "Diagnostics", dates: [] },
      ],
      "mois"
    );
    expect(result.labels).toHaveLength(3);
    expect(result.series.map((s) => s.counts)).toEqual([
      [1, 0, 0],
      [0, 0, 1],
      [0, 0, 0],
    ]);
  });
});
