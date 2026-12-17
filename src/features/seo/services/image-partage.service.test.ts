import { describe, expect, it } from "vitest";

import { clesImagesFixes, resoudreImagePartage } from "./image-partage.service";
import { getAllCommunes, getAllDepartements, getAllEpcis } from "./territoires.service";

describe("resoudreImagePartage", () => {
  it("résout chaque clé fixe, avec un titre et un sous-titre lisibles", () => {
    for (const cle of clesImagesFixes()) {
      const image = resoudreImagePartage([cle]);
      expect(image?.titre, cle).toBeTruthy();
      expect(image?.surtitre, cle).toBeTruthy();
    }
  });

  it("nomme le département, avec son code", () => {
    const departement = getAllDepartements()[0];
    expect(resoudreImagePartage(["rga", "departement", departement.slug])?.titre).toBe(
      `${departement.nom} (${departement.code})`
    );
  });

  it("nomme la commune et rappelle son département", () => {
    const commune = getAllCommunes()[0];
    const image = resoudreImagePartage(["rga", "commune", commune.slug]);
    expect(image?.titre).toBe(commune.nom);
    expect(image?.surtitre).toMatch(/^Argiles · /);
  });

  it("nomme l'EPCI", () => {
    const epci = getAllEpcis()[0];
    expect(resoudreImagePartage(["rga", "epci", epci.slug])?.titre).toBe(epci.nom);
  });

  it("ne rend rien pour un chemin ou un territoire inconnu", () => {
    expect(resoudreImagePartage(["inconnue"])).toBeNull();
    expect(resoudreImagePartage(["rga", "commune", "nexiste-pas"])).toBeNull();
    expect(resoudreImagePartage(["rga", "region", "bretagne"])).toBeNull();
    expect(resoudreImagePartage(["rga", "commune"])).toBeNull();
    expect(resoudreImagePartage(["rga", "commune", "a", "b"])).toBeNull();
    expect(resoudreImagePartage([])).toBeNull();
  });

  it("ne confond pas une clé avec une propriété d'objet", () => {
    expect(resoudreImagePartage(["constructor"])).toBeNull();
    expect(resoudreImagePartage(["rga", "constructor", "x"])).toBeNull();
    expect(resoudreImagePartage(["__proto__"])).toBeNull();
  });
});
