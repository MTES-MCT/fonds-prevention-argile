import { describe, expect, it } from "vitest";

import { libelleTerritoire, trierTerritoires, type TerritoireKit } from "./territoire";

const LUDRES: TerritoireKit = {
  type: "commune",
  nom: "Ludres",
  code: "54328",
  codesPostaux: ["54710"],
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
  it("donne la nature du territoire entre parenthèses, avec les codes postaux d'une commune", () => {
    expect(libelleTerritoire(LUDRES)).toBe("Ludres (Commune - 54710)");
    expect(libelleTerritoire({ ...LUDRES, nom: "Nancy", codesPostaux: ["54000", "54100"] })).toBe(
      "Nancy (Commune - 54000, 54100)"
    );
    expect(libelleTerritoire({ ...LUDRES, codesPostaux: undefined })).toBe("Ludres (Commune)");
    expect(libelleTerritoire(MEURTHE_ET_MOSELLE)).toBe("Meurthe-et-Moselle (Département)");
    expect(libelleTerritoire(GRAND_NANCY)).toBe("Métropole du Grand Nancy (EPCI)");
  });

  it("range un département avant la commune du même nom", () => {
    const indre = (type: TerritoireKit["type"], code: string): TerritoireKit => ({
      type,
      nom: "Indre",
      code,
      codesDepartement: [],
    });

    expect(trierTerritoires([indre("commune", "44074"), indre("departement", "36")]).map(({ type }) => type)).toEqual([
      "departement",
      "commune",
    ]);
  });

  it("trie par ordre alphanumérique, sans tenir compte des accents ni de la casse", () => {
    const commune = (nom: string, code: string): TerritoireKit => ({
      type: "commune",
      nom,
      code,
      codesDepartement: [],
    });
    const melange = [
      commune("Saint-Denis", "97411"),
      commune("Paris 10e Arrondissement", "75110"),
      commune("Étampes", "91223"),
      commune("Paris 2e Arrondissement", "75102"),
      commune("Saint-Denis", "93066"),
      commune("evry", "91228"),
    ];

    expect(trierTerritoires(melange).map(({ nom, code }) => `${nom} ${code}`)).toEqual([
      "Étampes 91223",
      "evry 91228",
      "Paris 2e Arrondissement 75102",
      "Paris 10e Arrondissement 75110",
      "Saint-Denis 93066",
      "Saint-Denis 97411",
    ]);
    expect(melange[0].code).toBe("97411");
  });
});
