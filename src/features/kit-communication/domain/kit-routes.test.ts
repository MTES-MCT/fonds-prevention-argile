import { describe, expect, it } from "vitest";

import content from "@/app/(main)/kit-de-communication/territoire/content/content.json";

import {
  FICHES_NOTION_OUTILS,
  KIT_ACCES_URL,
  OUTILS_LIVRES,
  quitteLeSite,
  urlKitTerritoire,
  urlOutilKit,
} from "./kit-routes";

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

  it("renvoie un outil à sa fiche Notion tant que sa page n'est pas livrée", () => {
    expect(OUTILS_LIVRES).not.toContain("affiche");
    expect(urlOutilKit("affiche")).toBe(
      "https://fonds-prevention-argile.notion.site/Affiche-3e968d7196918053872ae0d518e234ba"
    );
    expect(urlOutilKit("inconnu")).toBe(KIT_ACCES_URL);
  });

  it("reconnaît une adresse qui sort du site : une fiche Notion, ou /kit qui y redirige", () => {
    expect(quitteLeSite(urlOutilKit("affiche"))).toBe(true);
    expect(quitteLeSite(KIT_ACCES_URL)).toBe(true);
    expect(quitteLeSite(urlOutilKit("panneaupocket"))).toBe(false);
    expect(quitteLeSite("/kit-de-communication")).toBe(false);
  });

  it("connaît la fiche Notion de chaque outil du catalogue", () => {
    const outils = content.outils.categories.flatMap((categorie) => categorie.outils.map(({ id }) => id));
    expect(Object.keys(FICHES_NOTION_OUTILS).sort()).toEqual([...outils].sort());
    for (const fiche of Object.values(FICHES_NOTION_OUTILS)) {
      expect(fiche).toMatch(/^https:\/\/fonds-prevention-argile\.notion\.site\/[\w-]+-[0-9a-f]{32}$/);
    }
  });
});
