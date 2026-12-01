import { describe, expect, it } from "vitest";

import {
  grouperTerritoires,
  libelleChamp,
  precisionTerritoire,
  trierTerritoires,
  type TerritoireKit,
} from "./territoire";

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

  it("sépare les départements des communes et intercommunalités, sans garder de groupe vide", () => {
    expect(grouperTerritoires([LUDRES, MEURTHE_ET_MOSELLE, GRAND_NANCY])).toEqual([
      { cle: "departements", territoires: [MEURTHE_ET_MOSELLE] },
      { cle: "autres", territoires: [LUDRES, GRAND_NANCY] },
    ]);
    expect(grouperTerritoires([LUDRES, GRAND_NANCY])).toEqual([{ cle: "autres", territoires: [LUDRES, GRAND_NANCY] }]);
    expect(grouperTerritoires([])).toEqual([]);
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
