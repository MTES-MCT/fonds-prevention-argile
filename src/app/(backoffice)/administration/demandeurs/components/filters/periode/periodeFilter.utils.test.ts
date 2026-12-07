import { describe, it, expect } from "vitest";
import { aggregerEvolution } from "@/shared/utils/evolution-temporelle";
import { SERVICE_START_DATE } from "@/features/backoffice/administration/tableau-de-bord/domain/types/tableau-de-bord.types";
import { getFenetreEvolution, getGranulariteEvolution } from "./periodeFilter.utils";

// Un mercredi après-midi : aucune période ne tombe sur un début de pas.
const MAINTENANT = new Date("2026-12-02T15:00:00Z");

describe("getGranulariteEvolution", () => {
  it.each([
    ["7j", "jour"],
    ["30j", "jour"],
    ["90j", "semaine"],
    ["6m", "semaine"],
    ["12m", "mois"],
    ["tout", "mois"],
  ] as const)("%s → %s", (periodeId, granularite) => {
    expect(getGranulariteEvolution(periodeId)).toBe(granularite);
  });
});

describe("getFenetreEvolution", () => {
  it("au jour, garde la fenêtre glissante et va jusqu'à la fin du jour en cours", () => {
    expect(getFenetreEvolution("7j", MAINTENANT)).toEqual({
      granularite: "jour",
      debut: new Date("2026-11-25T15:00:00Z"),
      fin: new Date("2026-12-03T00:00:00Z"),
    });
  });

  it("en semaines, part du lundi du premier pas et s'arrête au lundi de la semaine en cours", () => {
    // 90 jours avant = jeudi 3 septembre 2026
    expect(getFenetreEvolution("90j", MAINTENANT)).toEqual({
      granularite: "semaine",
      debut: new Date("2026-08-31T00:00:00Z"),
      fin: new Date("2026-11-30T00:00:00Z"),
    });
  });

  it("en mois, part du 1er du premier mois et s'arrête au 1er du mois en cours", () => {
    expect(getFenetreEvolution("12m", MAINTENANT)).toEqual({
      granularite: "mois",
      debut: new Date("2025-12-01T00:00:00Z"),
      fin: new Date("2026-12-01T00:00:00Z"),
    });
  });

  it("depuis le début, ne remonte pas avant l'ouverture du service", () => {
    expect(getFenetreEvolution("tout", MAINTENANT)).toEqual({
      granularite: "mois",
      debut: SERVICE_START_DATE,
      fin: new Date("2026-12-01T00:00:00Z"),
    });
  });

  it("en 12 mois, montre 12 mois complets sans le mois en cours", () => {
    const evolution = aggregerEvolution(
      [
        {
          nom: "A",
          dates: [
            new Date("2025-12-01T08:00:00Z"), // avant le début glissant, mais dans le premier mois
            new Date("2026-11-30T23:00:00Z"),
            new Date("2026-12-01T10:00:00Z"), // mois en cours : écarté
          ],
        },
      ],
      getFenetreEvolution("12m", MAINTENANT)
    );
    expect(evolution.labels).toHaveLength(12);
    expect(evolution.labels[0]).toBe("déc. 2025");
    expect(evolution.labels[11]).toBe("nov. 2026");
    expect(evolution.series[0].counts[0]).toBe(1);
    expect(evolution.series[0].counts[11]).toBe(1);
    expect(evolution.series[0].counts.reduce((a, b) => a + b, 0)).toBe(2);
  });
});
