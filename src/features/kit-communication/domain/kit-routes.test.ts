import { describe, expect, it } from "vitest";

import { KIT_ACCES_URL, urlKitTerritoire, urlOutilKit } from "./kit-routes";

describe("routes du kit", () => {
  it("mène au kit du territoire, ou au kit générique sans territoire", () => {
    expect(urlKitTerritoire()).toBe("/kit-de-communication/territoire");
    expect(urlKitTerritoire({ type: "departement", nom: "Indre", code: "36", codesDepartement: ["36"] })).toBe(
      "/kit-de-communication/territoire/indre-36"
    );
  });

  it("renvoie les outils au kit Notion tant que leur page n'est pas livrée", () => {
    for (const outil of ["panneaupocket", "affiche", "langage"]) {
      expect(urlOutilKit(outil)).toBe(KIT_ACCES_URL);
    }
  });
});
