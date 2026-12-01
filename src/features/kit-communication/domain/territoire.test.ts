import { describe, expect, it } from "vitest";

import { libelleChamp, precisionTerritoire, type TerritoireKit } from "./territoire";

const LUDRES: TerritoireKit = {
  type: "commune",
  nom: "Ludres",
  code: "54328",
  codePostal: "54710",
  codesDepartement: ["54"],
};
const MEURTHE_ET_MOSELLE: TerritoireKit = {
  type: "departement",
  nom: "Meurthe-et-Moselle",
  code: "54",
  codesDepartement: ["54"],
};
const GRAND_NANCY: TerritoireKit = {
  type: "epci",
  nom: "Métropole du Grand Nancy",
  code: "245400676",
  codesDepartement: ["54"],
};

describe("territoire du kit", () => {
  it("distingue dans la liste une commune, un département et une intercommunalité", () => {
    expect(precisionTerritoire(LUDRES)).toBe("54710 · Meurthe-et-Moselle");
    expect(precisionTerritoire(MEURTHE_ET_MOSELLE)).toBe("Département · 54");
    expect(precisionTerritoire(GRAND_NANCY)).toBe("Intercommunalité · Meurthe-et-Moselle");
  });

  it("rappelle dans le champ le code postal de la commune ou le code du département", () => {
    expect(libelleChamp(LUDRES)).toBe("Ludres (54710)");
    expect(libelleChamp(MEURTHE_ET_MOSELLE)).toBe("Meurthe-et-Moselle (54)");
    expect(libelleChamp(GRAND_NANCY)).toBe("Métropole du Grand Nancy");
  });
});
