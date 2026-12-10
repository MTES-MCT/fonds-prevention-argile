import { describe, expect, it } from "vitest";

import {
  DEPARTEMENTS_KIT,
  chercherDepartements,
  departementParCode,
  departementsDuCodePostal,
} from "./departements-kit";

const noms = (departements: { nom: string }[]) => departements.map(({ nom }) => nom);

describe("départements du kit", () => {
  it("compte les 101 départements, au code officiel et sans doublon", () => {
    const codes = DEPARTEMENTS_KIT.map(({ code }) => code);

    expect(codes).toHaveLength(101);
    expect(new Set(codes).size).toBe(101);
    expect(codes).toEqual(expect.arrayContaining(["01", "03", "2A", "2B", "974", "976"]));
    expect(codes).not.toEqual(expect.arrayContaining(["3"]));
    expect(codes).not.toContain("20");
    expect(codes).not.toContain("975");
  });

  it("trouve un département par le début de son nom, sans tenir compte des accents ni des tirets", () => {
    expect(noms(chercherDepartements("indre"))).toEqual(["Indre", "Indre-et-Loire"]);
    expect(noms(chercherDepartements("Puy de do"))).toEqual(["Puy-de-Dôme"]);
    expect(noms(chercherDepartements("COTE D OR"))).toEqual(["Côte-d'Or"]);
  });

  it("trouve un département par un mot de son nom, après ceux qui commencent par la saisie", () => {
    expect(noms(chercherDepartements("moselle"))).toEqual(["Moselle", "Meurthe-et-Moselle"]);
    expect(noms(chercherDepartements("garonne"))).toEqual(["Haute-Garonne", "Lot-et-Garonne", "Tarn-et-Garonne"]);
  });

  it("ne propose rien pour une saisie qui n'est le début d'aucun mot", () => {
    expect(chercherDepartements("udres")).toEqual([]);
    expect(chercherDepartements("  ")).toEqual([]);
  });

  it("retrouve le département d'un code postal, complet ou en cours de saisie", () => {
    expect(noms(departementsDuCodePostal("54"))).toEqual(["Meurthe-et-Moselle"]);
    expect(noms(departementsDuCodePostal("03410"))).toEqual(["Allier"]);
    expect(noms(departementsDuCodePostal("97410"))).toEqual(["La Réunion"]);
    expect(noms(departementsDuCodePostal("20000"))).toEqual(["Corse-du-Sud", "Haute-Corse"]);
    expect(departementsDuCodePostal("97")).toEqual([]);
    expect(departementsDuCodePostal("00")).toEqual([]);
  });

  it("lit un code de département quelle que soit la casse", () => {
    expect(departementParCode("2a")?.nom).toBe("Corse-du-Sud");
    expect(departementParCode("99")).toBeUndefined();
  });
});
