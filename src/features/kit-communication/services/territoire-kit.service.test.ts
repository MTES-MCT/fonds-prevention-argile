import { describe, expect, it } from "vitest";

import { trouverKitTerritoire } from "./territoire-kit.service";

describe("trouverKitTerritoire", () => {
  it("trouve une commune d'un département pilote", () => {
    expect(trouverKitTerritoire("chateauroux-36044")).toEqual({
      territoire: {
        type: "commune",
        nom: "Châteauroux",
        code: "36044",
        codesPostaux: ["36000"],
        codesDepartement: ["36"],
      },
      etat: "pilote",
      slug: "chateauroux-36044",
    });
  });

  it("classe hors expérimentation une commune d'un autre département", () => {
    expect(trouverKitTerritoire("blois-41018")).toMatchObject({ etat: "hors", territoire: { nom: "Blois" } });
  });

  it("trouve un département et une intercommunalité", () => {
    expect(trouverKitTerritoire("indre-36")).toMatchObject({ etat: "pilote", territoire: { type: "departement" } });
    expect(trouverKitTerritoire("paris-75")).toMatchObject({ etat: "hors", territoire: { nom: "Paris" } });
    expect(trouverKitTerritoire("ca-chateauroux-metropole-243600327")).toMatchObject({
      etat: "pilote",
      territoire: { type: "epci", nom: "CA Châteauroux Métropole" },
    });
  });

  it("rend le slug de référence quand seul le code est juste", () => {
    expect(trouverKitTerritoire("nimporte-quoi-36044")?.slug).toBe("chateauroux-36044");
  });

  it("ne trouve rien pour un code inconnu ou un slug illisible", () => {
    expect(trouverKitTerritoire("inconnu-99999")).toBeNull();
    expect(trouverKitTerritoire("inconnu-999999999")).toBeNull();
    expect(trouverKitTerritoire("inconnu-99")).toBeNull();
    expect(trouverKitTerritoire("sans-code")).toBeNull();
  });
});
