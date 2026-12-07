import { describe, expect, it } from "vitest";

import { etatDuKit, titreTerritoire } from "./etat-kit";
import type { TerritoireKit } from "./territoire";
import { lireSlugTerritoire, slugTerritoire } from "./territoire-slug";

const CHATEAUROUX: TerritoireKit = {
  type: "commune",
  nom: "Châteauroux",
  code: "36044",
  codesPostaux: ["36000"],
  codesDepartement: ["36"],
};
const BLOIS: TerritoireKit = { type: "commune", nom: "Blois", code: "41018", codesDepartement: ["41"] };
const EPCI_FRONTALIER: TerritoireKit = {
  type: "epci",
  nom: "CC à cheval",
  code: "200000001",
  codesDepartement: ["41", "36"],
};
const PILOTES = ["03", "36", "54"];

describe("slug d'un territoire du kit", () => {
  it("écrit le nom sans accent, suivi du code", () => {
    expect(slugTerritoire(CHATEAUROUX)).toBe("chateauroux-36044");
    expect(slugTerritoire({ nom: "Corse-du-Sud", code: "2A" })).toBe("corse-du-sud-2a");
    expect(slugTerritoire({ nom: "Marcq-en-Barœul", code: "59378" })).toBe("marcq-en-baroeul-59378");
    expect(slugTerritoire({ nom: "CA Châteauroux Métropole", code: "243600327" })).toBe(
      "ca-chateauroux-metropole-243600327"
    );
  });

  it("reconnaît la nature du territoire à la longueur de son code", () => {
    expect(lireSlugTerritoire("chateauroux-36044")).toEqual({ type: "commune", code: "36044" });
    expect(lireSlugTerritoire("ajaccio-2a004")).toEqual({ type: "commune", code: "2A004" });
    expect(lireSlugTerritoire("ca-chateauroux-metropole-243600327")).toEqual({ type: "epci", code: "243600327" });
    expect(lireSlugTerritoire("indre-36")).toEqual({ type: "departement", code: "36" });
    expect(lireSlugTerritoire("la-reunion-974")).toEqual({ type: "departement", code: "974" });
    expect(lireSlugTerritoire("corse-du-sud-2a")).toEqual({ type: "departement", code: "2A" });
  });

  it("refuse un slug sans code lisible", () => {
    for (const slug of ["chateauroux", "indre-", "x-1234", "x-36044a", "../etc"]) {
      expect(lireSlugTerritoire(slug)).toBeNull();
    }
  });
});

describe("état du kit", () => {
  it("est générique sans territoire, pilote dans un département de l'expérimentation, hors ailleurs", () => {
    expect(etatDuKit(null, PILOTES)).toBe("generique");
    expect(etatDuKit(CHATEAUROUX, PILOTES)).toBe("pilote");
    expect(etatDuKit(BLOIS, PILOTES)).toBe("hors");
  });

  it("tient pour pilote une intercommunalité dont un seul département l'est", () => {
    expect(etatDuKit(EPCI_FRONTALIER, PILOTES)).toBe("pilote");
  });

  it("titre le territoire de son nom et de ses départements", () => {
    expect(titreTerritoire(CHATEAUROUX)).toBe("Châteauroux (36)");
    expect(titreTerritoire(EPCI_FRONTALIER)).toBe("CC à cheval (41, 36)");
  });
});
