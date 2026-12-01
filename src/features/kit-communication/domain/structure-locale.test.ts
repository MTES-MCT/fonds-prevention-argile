import { describe, expect, it } from "vitest";

import { valeursDesChamps, type StructureLocale } from "./structure-locale";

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
