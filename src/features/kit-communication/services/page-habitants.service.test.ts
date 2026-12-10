import { describe, expect, it } from "vitest";

import type { TerritoireKit } from "../domain/territoire";
import { trouverPageHabitants } from "./page-habitants.service";

const territoire = (type: TerritoireKit["type"], code: string): TerritoireKit => ({
  type,
  nom: "Territoire",
  code,
  codesDepartement: [],
});

describe("trouverPageHabitants", () => {
  it("donne l'adresse complète de la page d'une commune, d'un département et d'une intercommunalité", () => {
    expect(trouverPageHabitants(territoire("commune", "36044"))).toMatch(
      /^https?:\/\/.+\/rga\/commune\/chateauroux-36044$/
    );
    expect(trouverPageHabitants(territoire("departement", "03"))).toMatch(/\/rga\/departement\/allier$/);
    expect(trouverPageHabitants(territoire("epci", "200071082"))).toMatch(
      /\/rga\/epci\/ca-montlucon-communaute-200071082$/
    );
  });

  it("ne donne rien pour un territoire dont le site ne publie pas la page", () => {
    expect(trouverPageHabitants(territoire("commune", "41018"))).toBeNull();
    expect(trouverPageHabitants(territoire("departement", "41"))).toBeNull();
    expect(trouverPageHabitants(territoire("epci", "000000000"))).toBeNull();
  });
});
