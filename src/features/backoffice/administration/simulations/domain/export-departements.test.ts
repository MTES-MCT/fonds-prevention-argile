import { describe, expect, it } from "vitest";
import { versCsvCommunesSimulations, versCsvDepartementsSimulations } from "./export-departements";

describe("versCsvDepartementsSimulations", () => {
  it("écrit une ligne par département, lisible par Excel en français", () => {
    const csv = versCsvDepartementsSimulations([
      {
        codeDepartement: "03",
        nomDepartement: "Allier",
        pilote: true,
        simulations: 40,
        eligibles: 10,
        tauxEligibilite: 25,
        premierMotif: "Hors zone d'aléa fort",
      },
      {
        codeDepartement: "75",
        nomDepartement: "Paris",
        pilote: false,
        simulations: 4,
        eligibles: 0,
        tauxEligibilite: 0,
        premierMotif: null,
      },
    ]);

    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv.slice(1).split("\r\n")).toEqual([
      "Code;Département;Pilote;Simulations;Éligibles;Taux d'éligibilité (%);Premier motif d'inéligibilité",
      "03;Allier;Oui;40;10;25;Hors zone d'aléa fort",
      "75;Paris;Non;4;0;0;",
      "",
    ]);
  });
});

describe("versCsvCommunesSimulations", () => {
  it("écrit une ligne par commune, avec son code INSEE et son département", () => {
    const csv = versCsvCommunesSimulations([
      {
        codeCommune: "36044",
        nomCommune: "Châteauroux",
        codeDepartement: "36",
        simulations: 10,
        eligibles: 4,
        tauxEligibilite: 40,
        premierMotif: "Hors zone d'aléa fort",
      },
    ]);

    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv.slice(1).split("\r\n")).toEqual([
      "Code INSEE;Commune;Département;Simulations;Éligibles;Taux d'éligibilité (%);Premier motif d'inéligibilité",
      "36044;Châteauroux;36;10;4;40;Hors zone d'aléa fort",
      "",
    ]);
  });
});
