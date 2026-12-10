import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import {
  COMMUNES_EPCI_URL,
  INDEX_TERRITOIRES_URL,
  chercherCommunes,
  chercherEpcis,
  communesDuCodePostal,
  construireIndex,
  normaliser,
  territoireNomme,
  type IndexTerritoiresBrut,
} from "./index-territoires";

// Du plus peuplé au moins peuplé, comme le fichier généré.
const BRUT: IndexTerritoiresBrut = {
  communes: [
    ["Nancy", "54395", "54000 54100"],
    ["Saint-Étienne", "42218", "42000 42100"],
    ["Ajaccio", "2A004", "20000 20090"],
    ["Saint-Denis", "97411", "97400 97417"],
    ["Ludres", "54328", "54710"],
    ["Fléville-devant-Nancy", "54197", "54710"],
    ["Indre", "44074", "44610"],
    ["Châtillon-sur-Indre", "36045", "36700"],
    ["Lud", "99001", "99000"],
  ],
  epcis: [
    ["Métropole du Grand Nancy", "245400676", "54"],
    ["CC Moselle et Madon", "245400601", "54"],
  ],
};

const index = construireIndex(BRUT);
const noms = (territoires: { nom: string }[]) => territoires.map(({ nom }) => nom);

describe("index des territoires", () => {
  it("compare sans accent ni ponctuation, et lit « st » comme « saint »", () => {
    expect(normaliser("  Saint-Étienne ")).toBe("saint etienne");
    expect(normaliser("St Etienne")).toBe("saint etienne");
    expect(normaliser("Ste-Marie")).toBe("sainte marie");
    expect(normaliser("L'Abergement-Clémenciat")).toBe("l abergement clemenciat");
    expect(normaliser("Marcq-en-Barœul")).toBe("marcq en baroeul");
    expect(normaliser("Lætitia")).toBe("laetitia");
  });

  it("propose d'abord le nom exact, puis les noms qui commencent par la saisie, puis ceux qui la contiennent", () => {
    expect(noms(chercherCommunes(index, "lud"))).toEqual(["Lud", "Ludres"]);
    expect(noms(chercherCommunes(index, "nancy"))).toEqual(["Nancy", "Fléville-devant-Nancy"]);
    expect(noms(chercherCommunes(index, "indre"))).toEqual(["Indre", "Châtillon-sur-Indre"]);
    expect(noms(chercherCommunes(index, "st et"))).toEqual(["Saint-Étienne"]);
  });

  it("garde l'ordre de population entre les communes de même rang, dans la limite demandée", () => {
    expect(noms(chercherCommunes(index, "saint"))).toEqual(["Saint-Étienne", "Saint-Denis"]);
    expect(noms(chercherCommunes(index, "saint", 1))).toEqual(["Saint-Étienne"]);
  });

  it("donne à une commune son département, corse et d'outre-mer compris", () => {
    expect(chercherCommunes(index, "ludres")).toEqual([
      { type: "commune", nom: "Ludres", code: "54328", codesPostaux: ["54710"], codesDepartement: ["54"] },
    ]);
    expect(chercherCommunes(index, "ajaccio")[0].codesDepartement).toEqual(["2A"]);
    expect(chercherCommunes(index, "saint-denis")[0].codesDepartement).toEqual(["974"]);
  });

  it("retrouve les communes d'un code postal, avec tous leurs codes postaux", () => {
    expect(noms(communesDuCodePostal(index, "54710"))).toEqual(["Ludres", "Fléville-devant-Nancy"]);
    expect(communesDuCodePostal(index, "54100")[0]).toMatchObject({ nom: "Nancy", codesPostaux: ["54000", "54100"] });
    expect(communesDuCodePostal(index, "00000")).toEqual([]);
  });

  it("cherche une intercommunalité par un mot de son nom", () => {
    expect(chercherEpcis(index, "nancy")).toEqual([
      { type: "epci", nom: "Métropole du Grand Nancy", code: "245400676", codesDepartement: ["54"] },
    ]);
    expect(noms(chercherEpcis(index, "moselle et"))).toEqual(["CC Moselle et Madon"]);
  });

  it("retrouve dans une liste le territoire dont le nom est la saisie", () => {
    const liste = [...chercherCommunes(index, "nancy"), ...chercherEpcis(index, "nancy")];

    expect(territoireNomme(liste, " NANCY ")?.code).toBe("54395");
    expect(territoireNomme(liste, "nanc")).toBeUndefined();
  });
});

describe("référentiel généré des territoires", () => {
  const fichier: IndexTerritoiresBrut = JSON.parse(
    readFileSync(resolve(process.cwd(), "public", INDEX_TERRITOIRES_URL.slice(1)), "utf8")
  );

  it("couvre la France entière : un fichier tronqué viderait la recherche en silence", () => {
    expect(fichier.communes.length).toBeGreaterThan(30_000);
    expect(fichier.epcis.length).toBeGreaterThan(1_000);
    expect(fichier.communes[0][0]).toBe("Paris");
  });

  it("retrouve les exemples proposés sous le champ", () => {
    const complet = construireIndex(fichier);

    expect(communesDuCodePostal(complet, "54710").map(({ code }) => code)).toContain("54328");
    expect(chercherCommunes(complet, "Domérat")[0]).toMatchObject({ code: "03101", codesDepartement: ["03"] });
    expect(chercherCommunes(complet, "Neuves-Maisons")[0]).toMatchObject({ code: "54397" });
  });

  it("rattache chaque commune d'exemple à son intercommunalité", () => {
    const communesEpci: Record<string, string> = JSON.parse(
      readFileSync(resolve(process.cwd(), "public", COMMUNES_EPCI_URL.slice(1)), "utf8")
    );

    expect(Object.keys(communesEpci).length).toBeGreaterThan(30_000);
    expect(communesEpci["54328"]).toBe("245400676");
    expect(communesEpci["36044"]).toBe("243600327");
  });
});
