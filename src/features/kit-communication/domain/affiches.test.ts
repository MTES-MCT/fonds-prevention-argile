import { existsSync, readdirSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

import { getAllDepartements } from "@/features/seo/services/territoires.service";

import {
  AFFICHE_GENERIQUE,
  AFFICHES_LIVREES,
  DOSSIER_LOGOS_STRUCTURES,
  DOSSIER_PDF_AFFICHES,
  FOND_AFFICHE_GENERIQUE,
  afficheDuTerritoire,
  formaterPoids,
  logoDeLaStructure,
  urlAffichePdf,
  type AffichesLivrees,
  type LogosLivres,
} from "./affiches";
import logosLivres from "../data/logos-structures.json";
import type { TerritoireKit } from "./territoire";

const LIVREES: AffichesLivrees = { "32": { poids: 4_112_173, largeur: 840, hauteur: 1188 } };
const AVEC_GENERIQUE: AffichesLivrees = { ...LIVREES, generique: { poids: 5_633_499, largeur: 840, hauteur: 1188 } };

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

  it("se replie sur l'affiche générique sans territoire, ou quand le département n'a pas la sienne", () => {
    const generique = {
      codeDepartement: null,
      pdf: "/documents/kit-de-communication/affiches/affiche-generique.pdf",
      apercu: "/images/kit-de-communication/affiches/affiche-generique.jpg",
      poids: 5_633_499,
      largeur: 840,
      hauteur: 1188,
    };

    expect(afficheDuTerritoire(CHATEAUROUX, AVEC_GENERIQUE)).toEqual(generique);
    expect(afficheDuTerritoire(null, AVEC_GENERIQUE)).toEqual(generique);
    expect(afficheDuTerritoire(AUCH, AVEC_GENERIQUE)?.codeDepartement).toBe("32");
  });

  it("ne donne rien quand ni l'affiche du département ni la générique ne sont livrées", () => {
    expect(afficheDuTerritoire(CHATEAUROUX, LIVREES)).toBeNull();
    expect(afficheDuTerritoire(null, LIVREES)).toBeNull();
  });
});

describe("affiches livrées", () => {
  const codesPilotes = getAllDepartements().map((departement) => departement.code);

  it("ne liste, outre la générique, que des départements de l'expérimentation", () => {
    const inattendues = Object.keys(AFFICHES_LIVREES).filter(
      (cle) => cle !== AFFICHE_GENERIQUE && !codesPilotes.includes(cle)
    );

    expect(inattendues).toEqual([]);
  });

  it("a pour chaque affiche listée son PDF et son aperçu", () => {
    for (const cle of Object.keys(AFFICHES_LIVREES)) {
      const territoire: TerritoireKit | null =
        cle === AFFICHE_GENERIQUE ? null : { type: "departement", nom: "", code: cle, codesDepartement: [cle] };
      const affiche = afficheDuTerritoire(territoire);

      expect(existsSync(dansPublic(affiche?.pdf ?? "")), `PDF ${cle}`).toBe(true);
      expect(existsSync(dansPublic(affiche?.apercu ?? "")), `aperçu ${cle}`).toBe(true);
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

describe("fond d'impression de l'affiche générique", () => {
  it("est déposé avec son poids dès que l'affiche générique est listée", () => {
    const generique = AFFICHES_LIVREES[AFFICHE_GENERIQUE];
    if (!generique) return;

    expect(existsSync(dansPublic(FOND_AFFICHE_GENERIQUE))).toBe(true);
    expect(generique.poidsImpression).toBeGreaterThan(0);
  });
});

describe("logoDeLaStructure", () => {
  const ADIL = { fichier: "adil.png", largeur: 244, hauteur: 244 };
  const ADIL_32 = { fichier: "adil-32.png", largeur: 600, hauteur: 200 };
  const CAUE_47 = { fichier: "caue-47.png", largeur: 657, hauteur: 304 };

  it("retrouve le logo rangé sous le nom de la structure, accents et espaces normalisés", () => {
    expect(logoDeLaStructure("CAUE 47", [ADIL, CAUE_47])).toEqual({
      url: "/images/kit-de-communication/logos/caue-47.png",
      largeur: 657,
      hauteur: 304,
    });
    expect(logoDeLaStructure("Alohé", [{ fichier: "alohe.png", largeur: 818, hauteur: 148 }])?.url).toBe(
      "/images/kit-de-communication/logos/alohe.png"
    );
  });

  it("retombe sur le logo du réseau, que le nom de la structure prolonge", () => {
    expect(logoDeLaStructure("Adil du Puy de Dôme", [ADIL])?.url).toBe("/images/kit-de-communication/logos/adil.png");
    expect(
      logoDeLaStructure("Soliha-Hauts-de-France", [{ fichier: "soliha.png", largeur: 768, hauteur: 226 }])?.url
    ).toBe("/images/kit-de-communication/logos/soliha.png");
  });

  it("préfère le logo propre à la structure à celui de son réseau", () => {
    expect(logoDeLaStructure("Adil 32", [ADIL, ADIL_32])?.url).toBe("/images/kit-de-communication/logos/adil-32.png");
    expect(logoDeLaStructure("Adil 36", [ADIL, ADIL_32])?.url).toBe("/images/kit-de-communication/logos/adil.png");
  });

  it("ne donne rien pour une structure sans logo, ni pour un nom qui commence seulement comme un autre", () => {
    expect(logoDeLaStructure("Soliha 54", [ADIL])).toBeNull();
    expect(logoDeLaStructure("Adilo 12", [ADIL])).toBeNull();
    expect(logoDeLaStructure("CAUE 82", [CAUE_47])).toBeNull();
  });

  it("liste exactement les logos déposés : sinon relancer pnpm kit:generate-affiches", () => {
    const dossier = dansPublic(DOSSIER_LOGOS_STRUCTURES);
    const deposes = existsSync(dossier) ? readdirSync(dossier).filter((nom) => !nom.startsWith(".")) : [];

    // Typé à la main : vide, le fichier généré est lu comme un tableau sans élément possible.
    const logos: LogosLivres = logosLivres;

    expect(deposes.sort()).toEqual(logos.map((logo) => logo.fichier).sort());
    for (const logo of logos) expect(logo.largeur * logo.hauteur).toBeGreaterThan(0);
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
