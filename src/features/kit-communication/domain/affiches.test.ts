import { existsSync, readdirSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { getAllDepartements } from "@/features/seo/services/territoires.service";

import {
  AFFICHES_LIVREES,
  DOSSIER_PDF_AFFICHES,
  afficheDuTerritoire,
  formaterPoids,
  urlAffichePdf,
  type AffichesLivrees,
} from "./affiches";
import type { TerritoireKit } from "./territoire";

const LIVREES: AffichesLivrees = { "32": { poids: 4_112_173, largeur: 840, hauteur: 1188 } };

const AUCH: TerritoireKit = { type: "commune", nom: "Auch", code: "32013", codesDepartement: ["32"] };
const CHATEAUROUX: TerritoireKit = { type: "commune", nom: "Châteauroux", code: "36044", codesDepartement: ["36"] };
const A_CHEVAL: TerritoireKit = { type: "epci", nom: "CC à cheval", code: "200000000", codesDepartement: ["65", "32"] };

const dansPublic = (chemin: string) => resolve(process.cwd(), `public${chemin}`);

describe("afficheDuTerritoire", () => {
  it("donne le PDF et l'aperçu du département de la commune", () => {
    expect(afficheDuTerritoire(AUCH, LIVREES)).toEqual({
      codeDepartement: "32",
      pdf: "/documents/kit-de-communication/affiches/affiche-32.pdf",
      apercu: "/images/kit-de-communication/affiches/affiche-32.jpg",
      poids: 4_112_173,
      largeur: 840,
      hauteur: 1188,
    });
  });

  it("retient, pour une intercommunalité à cheval, le département dont l'affiche est livrée", () => {
    expect(afficheDuTerritoire(A_CHEVAL, LIVREES)?.codeDepartement).toBe("32");
  });

  it("ne donne rien tant que le PDF du département n'est pas livré, ni sans territoire", () => {
    expect(afficheDuTerritoire(CHATEAUROUX, LIVREES)).toBeNull();
    expect(afficheDuTerritoire(null, LIVREES)).toBeNull();
  });
});

describe("affiches livrées", () => {
  const codesPilotes = getAllDepartements().map((departement) => departement.code);

  it("ne liste que des départements de l'expérimentation", () => {
    expect(Object.keys(AFFICHES_LIVREES).filter((code) => !codesPilotes.includes(code))).toEqual([]);
  });

  it("a pour chaque affiche listée son PDF et son aperçu", () => {
    for (const territoire of Object.keys(AFFICHES_LIVREES)) {
      const affiche = afficheDuTerritoire({
        type: "departement",
        nom: "",
        code: territoire,
        codesDepartement: [territoire],
      });
      expect(existsSync(dansPublic(affiche?.pdf ?? "")), `PDF du ${territoire}`).toBe(true);
      expect(existsSync(dansPublic(affiche?.apercu ?? "")), `aperçu du ${territoire}`).toBe(true);
    }
  });

  it("liste chaque PDF déposé : sinon relancer pnpm kit:generate-affiches", () => {
    const deposes = readdirSync(dansPublic(DOSSIER_PDF_AFFICHES)).filter((nom) => nom.endsWith(".pdf"));

    expect(deposes.sort()).toEqual(
      Object.keys(AFFICHES_LIVREES)
        .map((code) => urlAffichePdf(code).split("/").pop())
        .sort()
    );
  });
});

describe("formaterPoids", () => {
  it("annonce les mégaoctets à une décimale, à la française", () => {
    expect(formaterPoids(4_112_173)).toBe("4,1 Mo");
  });

  it("annonce les kilooctets sans décimale", () => {
    expect(formaterPoids(624_581)).toBe("625 Ko");
  });
});
