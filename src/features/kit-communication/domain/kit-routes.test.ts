import { describe, expect, it } from "vitest";

import { KIT_ACCES_URL, OUTILS_LIVRES, urlKitTerritoire, urlOutilKit } from "./kit-routes";

describe("routes du kit", () => {
  it("mène au kit du territoire, ou au kit générique sans territoire", () => {
    expect(urlKitTerritoire()).toBe("/kit-de-communication/territoire");
    expect(urlKitTerritoire({ type: "departement", nom: "Indre", code: "36", codesDepartement: ["36"] })).toBe(
      "/kit-de-communication/territoire/indre-36"
    );
  });

  it("mène à la page d'un outil livré, pour un territoire ou générique", () => {
    const indre = { type: "departement" as const, nom: "Indre", code: "36", codesDepartement: ["36"] };

    expect(urlOutilKit("panneaupocket")).toBe("/kit-de-communication/outils/panneaupocket");
    expect(urlOutilKit("panneaupocket", null)).toBe("/kit-de-communication/outils/panneaupocket");
    expect(urlOutilKit("panneaupocket", indre)).toBe("/kit-de-communication/territoire/indre-36/outils/panneaupocket");
  });

  it("renvoie un outil au kit Notion tant que sa page n'est pas livrée", () => {
    for (const outil of ["affiche", "langage", "inconnu"]) {
      expect(OUTILS_LIVRES).not.toContain(outil);
      expect(urlOutilKit(outil)).toBe(KIT_ACCES_URL);
    }
  });
});
