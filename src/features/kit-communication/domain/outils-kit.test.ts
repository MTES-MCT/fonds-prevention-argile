import { describe, expect, it } from "vitest";

import { CONTENUS_OUTILS } from "@/app/(main)/kit-de-communication/outils/content";

import { OUTILS_LIVRES } from "./kit-routes";
import { CATEGORIES_OUTILS, trouverOutil, valeursDuTerritoire } from "./outils-kit";
import type { StructureLocale } from "./structure-locale";
import type { TerritoireKit } from "./territoire";

const ADIL: StructureLocale = {
  nom: "Adil 36",
  email: "rga@adil36.example",
  telephone: "02 00 00 00 00",
  adresse: null,
  horaires: null,
  zone: null,
};
const CHATEAUROUX: TerritoireKit = { type: "commune", nom: "Châteauroux", code: "36044", codesDepartement: ["36"] };
const BLOIS: TerritoireKit = { type: "commune", nom: "Blois", code: "41018", codesDepartement: ["41"] };

describe("outils du kit", () => {
  it("retrouve un outil et sa catégorie dans le catalogue", () => {
    expect(trouverOutil("panneaupocket")).toMatchObject({
      outil: { title: "PanneauPocket et IntraMuros" },
      categorie: { title: CATEGORIES_OUTILS[0].title },
    });
    expect(trouverOutil("inconnu")).toBeNull();
  });

  it("a un contenu pour chaque outil déclaré livré, et rien d'autre", () => {
    expect(Object.keys(CONTENUS_OUTILS).sort()).toEqual([...OUTILS_LIVRES].sort());
    for (const outil of OUTILS_LIVRES) {
      expect(trouverOutil(outil)).not.toBeNull();
    }
  });

  it("situe les textes dans le département d'un territoire éligible seulement", () => {
    expect(valeursDuTerritoire(CHATEAUROUX, "pilote", [ADIL])).toMatchObject({
      "[dans votre département]": "dans l'Indre",
      "[nom de la structure locale]": "Adil 36",
    });
    expect(valeursDuTerritoire(BLOIS, "hors", [])).toEqual({});
    expect(valeursDuTerritoire(null, "generique", [])).toEqual({});
  });
});
