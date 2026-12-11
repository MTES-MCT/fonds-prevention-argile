import { describe, it, expect } from "vitest";
import { aggregerEvolution, type FenetreEvolution, type GranulariteEvolution } from "./evolution-temporelle";

const serie = (...iso: string[]) => [{ nom: "A", dates: iso.map((d) => new Date(d)) }];
// Après toutes les fenêtres des tests : aucun pas n'est en cours, sauf mention contraire.
const APRES = new Date("2030-01-01T00:00:00Z");
const fenetre = (granularite: GranulariteEvolution, debut: string, fin: string): FenetreEvolution => ({
  granularite,
  debut: new Date(debut),
  fin: new Date(fin),
});

describe("aggregerEvolution", () => {
  it("retourne un axe vide, séries conservées, quand aucune date ne tombe dans la fenêtre", () => {
    expect(
      aggregerEvolution(serie("2025-12-31T23:59:59Z"), fenetre("mois", "2026-01-01T00:00:00Z", "2026-03-01T00:00:00Z"))
    ).toEqual({ labels: [], series: [{ nom: "A", counts: [] }], granularite: "mois", dernierPasEnCours: false });
  });

  it("compte plusieurs dates dans le même jour", () => {
    const result = aggregerEvolution(
      serie("2026-01-15T08:00:00Z", "2026-01-15T22:00:00Z"),
      fenetre("jour", "2026-01-15T00:00:00Z", "2026-01-16T00:00:00Z"),
      APRES
    );
    expect(result.labels).toEqual(["15/01"]);
    expect(result.series[0].counts).toEqual([2]);
  });

  it("couvre toute la fenêtre, pas vides à 0 compris en tête et en queue", () => {
    const result = aggregerEvolution(
      serie("2026-01-02T12:00:00Z"),
      fenetre("jour", "2026-01-01T00:00:00Z", "2026-01-05T00:00:00Z"),
      APRES
    );
    expect(result.labels).toEqual(["01/01", "02/01", "03/01", "04/01"]);
    expect(result.series[0].counts).toEqual([0, 1, 0, 0]);
  });

  it("ignore les dates hors fenêtre, la fin étant exclue", () => {
    const result = aggregerEvolution(
      serie("2026-01-31T23:59:59Z", "2026-02-10T00:00:00Z", "2026-03-01T00:00:00Z"),
      fenetre("mois", "2026-02-01T00:00:00Z", "2026-03-01T00:00:00Z"),
      APRES
    );
    expect(result.labels).toEqual(["févr. 2026"]);
    expect(result.series[0].counts).toEqual([1]);
  });

  it("groupe un dimanche avec le lundi précédent en granularité semaine", () => {
    // 2026-01-05 = lundi, 2026-01-11 = dimanche, 2026-02-15 = dimanche
    const result = aggregerEvolution(
      serie("2026-01-05T12:00:00Z", "2026-01-11T12:00:00Z", "2026-02-15T12:00:00Z"),
      fenetre("semaine", "2026-01-05T00:00:00Z", "2026-02-16T00:00:00Z"),
      APRES
    );
    const compte = (label: string) => result.series[0].counts[result.labels.indexOf(label)];
    expect(compte("05/01/26")).toBe(2);
    expect(compte("09/02/26")).toBe(1);
  });

  it("groupe par mois calendaire, mois vides compris, à travers un changement d'année", () => {
    const result = aggregerEvolution(
      serie("2025-11-30T23:00:00Z", "2025-11-01T00:00:00Z", "2026-01-31T12:00:00Z", "2026-02-01T00:00:00Z"),
      fenetre("mois", "2025-11-01T00:00:00Z", "2026-03-01T00:00:00Z"),
      APRES
    );
    expect(result.labels).toEqual(["nov. 2025", "déc. 2025", "janv. 2026", "févr. 2026"]);
    expect(result.series[0].counts).toEqual([2, 0, 1, 1]);
  });

  it("aligne toutes les séries sur l'axe de la fenêtre", () => {
    const result = aggregerEvolution(
      [
        { nom: "Demandeurs", dates: [new Date("2026-01-10T00:00:00Z")] },
        { nom: "Éligibilités", dates: [new Date("2026-03-02T00:00:00Z")] },
        { nom: "Diagnostics", dates: [] },
      ],
      fenetre("mois", "2026-01-01T00:00:00Z", "2026-04-01T00:00:00Z"),
      APRES
    );
    expect(result.labels).toHaveLength(3);
    expect(result.series.map((s) => s.counts)).toEqual([
      [1, 0, 0],
      [0, 0, 1],
      [0, 0, 0],
    ]);
  });

  it("signale le dernier pas quand il n'est pas terminé", () => {
    const result = aggregerEvolution(
      serie("2026-02-10T12:00:00Z"),
      fenetre("mois", "2026-01-01T00:00:00Z", "2026-03-01T00:00:00Z"),
      new Date("2026-02-15T12:00:00Z")
    );
    expect(result.labels).toEqual(["janv. 2026", "févr. 2026 (en cours)"]);
    expect(result.series[0].counts).toEqual([0, 1]);
    expect(result.dernierPasEnCours).toBe(true);
  });

  it("ne signale rien quand la fenêtre se termine avant maintenant", () => {
    const result = aggregerEvolution(
      serie("2026-02-10T12:00:00Z"),
      fenetre("mois", "2026-01-01T00:00:00Z", "2026-03-01T00:00:00Z"),
      new Date("2026-03-01T00:00:00Z")
    );
    expect(result.labels).toEqual(["janv. 2026", "févr. 2026"]);
    expect(result.dernierPasEnCours).toBe(false);
  });
});
