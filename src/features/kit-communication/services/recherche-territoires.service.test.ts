import { beforeEach, describe, expect, it, vi } from "vitest";

import { construireIndex } from "../domain/index-territoires";
import { prechargerTerritoires, rechercherTerritoires } from "./recherche-territoires.service";

const chargerIndexTerritoires = vi.hoisted(() => vi.fn());

vi.mock("../adapters/index-territoires.adapter", () => ({ chargerIndexTerritoires }));

const INDEX = construireIndex({
  communes: [
    ["Ajaccio", "2A004", "20000 20090"],
    ["Ludres", "54328", "54710"],
    ["Fléville-devant-Nancy", "54197", "54710"],
    ["Moselle", "39999", "39000"],
    ["Mosellerie", "39998", "39000"],
  ],
  epcis: [["CC Moselle et Madon", "245400601", "54"]],
});

const resume = (territoires: { type: string; nom: string }[] = []) =>
  territoires.map(({ type, nom }) => `${type}:${nom}`);

describe("rechercherTerritoires", () => {
  beforeEach(() => {
    chargerIndexTerritoires.mockReset().mockResolvedValue(INDEX);
  });

  it("ne cherche rien en dessous de deux caractères", () => {
    expect(rechercherTerritoires(" L ")).toEqual({ departements: [] });
    expect(chargerIndexTerritoires).not.toHaveBeenCalled();
  });

  it("donne tout de suite le département d'un code postal, puis ses communes à sa suite", async () => {
    const { departements, suite } = rechercherTerritoires("54710");

    expect(resume(departements)).toEqual(["departement:Meurthe-et-Moselle"]);
    expect(resume(await suite)).toEqual([
      "departement:Meurthe-et-Moselle",
      "commune:Fléville-devant-Nancy",
      "commune:Ludres",
    ]);
  });

  it("propose les deux Corses pour un code postal en 20, puis celle de ses communes", async () => {
    const { departements, suite } = rechercherTerritoires("20000");

    expect(resume(departements)).toEqual(["departement:Corse-du-Sud", "departement:Haute-Corse"]);
    expect(resume(await suite)).toEqual(["departement:Corse-du-Sud", "commune:Ajaccio"]);
  });

  it("garde le département d'un code postal qu'aucune commune ne porte", async () => {
    expect(resume(await rechercherTerritoires("54999").suite)).toEqual(["departement:Meurthe-et-Moselle"]);
  });

  it("propose le département dès les premiers chiffres d'un code postal, sans charger le référentiel", () => {
    for (const [saisie, departement] of [
      ["54", "Meurthe-et-Moselle"],
      ["5471", "Meurthe-et-Moselle"],
      ["9741", "La Réunion"],
      ["2b", "Haute-Corse"],
    ]) {
      const { departements, suite } = rechercherTerritoires(saisie);
      expect(resume(departements)).toEqual([`departement:${departement}`]);
      expect(suite).toBeUndefined();
    }
    expect(chargerIndexTerritoires).not.toHaveBeenCalled();
  });

  it("cherche par nom les départements, puis les communes et les intercommunalités, chaque groupe par ordre alphanumérique", async () => {
    const { departements, suite } = rechercherTerritoires("Moselle");

    expect(resume(departements)).toEqual(["departement:Meurthe-et-Moselle", "departement:Moselle"]);
    expect(resume(await suite)).toEqual([
      "departement:Meurthe-et-Moselle",
      "departement:Moselle",
      "epci:CC Moselle et Madon",
      "commune:Moselle",
      "commune:Mosellerie",
    ]);
  });

  it("laisse les départements quand le référentiel ne se charge pas", async () => {
    chargerIndexTerritoires.mockRejectedValue(new Error("Référentiel des territoires : 500"));

    const { departements, suite } = rechercherTerritoires("Indre");

    expect(resume(departements)).toEqual(["departement:Indre", "departement:Indre-et-Loire"]);
    await expect(suite).rejects.toThrow("Référentiel des territoires : 500");
  });

  it("précharge le référentiel sans faire remonter un échec", () => {
    chargerIndexTerritoires.mockRejectedValue(new Error("hors ligne"));

    expect(() => prechargerTerritoires()).not.toThrow();
    expect(chargerIndexTerritoires).toHaveBeenCalledTimes(1);
  });
});
