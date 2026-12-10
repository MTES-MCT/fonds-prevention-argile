import { describe, expect, it } from "vitest";

import { structureQuiSigne, valeursDesChamps, type StructureLocale } from "./structure-locale";

const ADIL: StructureLocale = {
  nom: "Adil 36",
  email: "rga@adil36.example",
  telephone: "02 00 00 00 00",
  adresse: null,
  horaires: null,
  zone: null,
};

describe("valeursDesChamps", () => {
  it("complète les champs des messages quand une seule structure couvre le territoire", () => {
    expect(valeursDesChamps([ADIL])).toEqual({
      "[nom de la structure locale]": "Adil 36",
      "[Nom de la structure locale]": "Adil 36",
      "[numéro]": "02 00 00 00 00",
      "[e-mail]": "rga@adil36.example",
    });
  });

  it("laisse à compléter ce que la structure ne renseigne pas", () => {
    expect(Object.keys(valeursDesChamps([{ ...ADIL, telephone: null, email: null }]))).toEqual([
      "[nom de la structure locale]",
      "[Nom de la structure locale]",
    ]);
  });

  it("ne choisit pas entre plusieurs structures : la collectivité sait laquelle est la sienne", () => {
    expect(valeursDesChamps([ADIL, { ...ADIL, nom: "Soliha" }])).toEqual({});
    expect(valeursDesChamps([])).toEqual({});
  });
});

describe("structureQuiSigne", () => {
  const ADIL_24 = { ...ADIL, nom: "Adil 24" };
  const SOLIHA_24 = { ...ADIL, nom: "Soliha Dordogne - Périgord" };

  it("retient la seule structure du territoire", () => {
    expect(structureQuiSigne([ADIL], "36044")).toBe(ADIL);
  });

  it("ne retient personne sans structure", () => {
    expect(structureQuiSigne([], "41018")).toBeNull();
  });

  it("partage les territoires entre plusieurs structures, par le code", () => {
    expect(structureQuiSigne([ADIL_24, SOLIHA_24], "24322")).toBe(ADIL_24);
    expect(structureQuiSigne([ADIL_24, SOLIHA_24], "24037")).toBe(SOLIHA_24);
    expect(structureQuiSigne([ADIL_24, SOLIHA_24], "24")).toBe(ADIL_24);
    expect(structureQuiSigne([ADIL_24, SOLIHA_24], "200040392")).toBe(ADIL_24);
  });

  it("rend la même structure pour un territoire, quel que soit l'ordre reçu", () => {
    expect(structureQuiSigne([SOLIHA_24, ADIL_24], "24037")).toBe(SOLIHA_24);
    expect(structureQuiSigne([SOLIHA_24, ADIL_24], "24322")).toBe(ADIL_24);
  });

  it("tourne sur toutes les structures quand elles sont plus de deux", () => {
    const troisieme = { ...ADIL, nom: "Caue 24" };
    const signataires = ["24001", "24002", "24003"].map(
      (code) => structureQuiSigne([ADIL_24, SOLIHA_24, troisieme], code)?.nom
    );

    expect(new Set(signataires).size).toBe(3);
  });
});
