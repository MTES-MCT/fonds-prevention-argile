import { describe, expect, it } from "vitest";

import { dateArrete, suiteTitreRisque } from "./risque-territoire";
import type { TerritoireKit } from "./territoire";

const territoire = (type: TerritoireKit["type"], nom: string, code: string): TerritoireKit => ({
  type,
  nom,
  code,
  codesDepartement: [],
});

describe("risque du territoire", () => {
  it("situe le risque selon la nature du territoire", () => {
    expect(suiteTitreRisque(territoire("commune", "Châteauroux", "36044"))).toBe(" à Châteauroux");
    expect(suiteTitreRisque(territoire("epci", "CA Châteauroux Métropole", "243600327"))).toBe(
      "\u00a0: CA Châteauroux Métropole"
    );
  });

  it("accorde le nom du département", () => {
    expect(suiteTitreRisque(territoire("departement", "Indre", "36"))).toBe(" dans l'Indre");
    expect(suiteTitreRisque(territoire("departement", "Gers", "32"))).toBe(" dans le Gers");
    expect(suiteTitreRisque(territoire("departement", "Dordogne", "24"))).toBe(" dans la Dordogne");
    expect(suiteTitreRisque(territoire("departement", "Alpes-de-Haute-Provence", "04"))).toBe(
      " dans les Alpes-de-Haute-Provence"
    );
  });

  it("écrit la date d'un arrêté au format français", () => {
    expect(dateArrete("2019-07-01")).toBe("01/07/2019");
    expect(dateArrete("2020-07-10T00:00:00.000Z")).toBe("10/07/2020");
  });
});
