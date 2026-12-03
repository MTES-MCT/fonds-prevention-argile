import { describe, expect, it } from "vitest";

import { lieuCommune, phraseSecheresses, suiteTitreRisque, type RisqueTerritoire } from "./risque-territoire";
import type { TerritoireKit } from "./territoire";

const territoire = (type: TerritoireKit["type"], nom: string, code: string): TerritoireKit => ({
  type,
  nom,
  code,
  codesDepartement: [],
});

describe("risque du territoire", () => {
  it("situe le risque selon la nature du territoire", () => {
    expect(suiteTitreRisque(territoire("commune", "Châteauroux", "36044"))).toBe(" à Châteauroux");
    expect(suiteTitreRisque(territoire("epci", "CA Châteauroux Métropole", "243600327"))).toBe(
      "\u00a0: CA Châteauroux Métropole"
    );
  });

  it("accorde le nom du département", () => {
    expect(suiteTitreRisque(territoire("departement", "Indre", "36"))).toBe(" dans l'Indre");
    expect(suiteTitreRisque(territoire("departement", "Gers", "32"))).toBe(" dans le Gers");
    expect(suiteTitreRisque(territoire("departement", "Dordogne", "24"))).toBe(" en Dordogne");
    expect(suiteTitreRisque(territoire("departement", "Meurthe-et-Moselle", "54"))).toBe(" en Meurthe-et-Moselle");
    expect(suiteTitreRisque(territoire("departement", "Paris", "75"))).toBe(" à Paris");
    expect(suiteTitreRisque(territoire("departement", "Alpes-de-Haute-Provence", "04"))).toBe(
      " dans les Alpes-de-Haute-Provence"
    );
  });

  it("contracte l'article d'une commune avec « à »", () => {
    expect(lieuCommune("Châteauroux")).toBe("à Châteauroux");
    expect(lieuCommune("Le Blanc")).toBe("au Blanc");
    expect(lieuCommune("Les Ulis")).toBe("aux Ulis");
    expect(lieuCommune("La Châtre")).toBe("à La Châtre");
    expect(suiteTitreRisque(territoire("commune", "Le Blanc", "36018"))).toBe(" au Blanc");
  });

  it("résume pour l'affiche les sécheresses classées d'une commune, depuis la plus ancienne", () => {
    const modeles = {
      un: "{lieu}, 1 sécheresse en {annee}.",
      plusieurs: "{lieu}, {nombre} sécheresses depuis {annee}.",
    };
    const decision = (dateDebut: string, reconnue = true) => ({
      decision: reconnue ? ("reconnue" as const) : ("non_reconnue" as const),
      codeNor: null,
      dateDebut,
      dateFin: dateDebut,
      datePublicationJo: dateDebut,
      motif: null,
    });
    const risque = (dates: string[], echelle: RisqueTerritoire["echelle"] = "commune"): RisqueTerritoire => ({
      centre: { lat: 0, lon: 0 },
      echelle,
      total: dates.length,
      // Une demande non reconnue plus ancienne ne doit ni compter ni dater la phrase.
      historique: [...dates.map((date) => decision(date)), decision("1980-01-01", false)],
    });
    const blanc = territoire("commune", "Le Blanc", "36018");

    expect(phraseSecheresses(blanc, risque(["2019-07-01", "2011-04-01", "1989-05-01"]), modeles)).toBe(
      "Au Blanc, 3 sécheresses depuis 1989."
    );
    expect(phraseSecheresses(blanc, risque(["2019-07-01"]), modeles)).toBe("Au Blanc, 1 sécheresse en 2019.");
    expect(phraseSecheresses(blanc, risque([]), modeles)).toBeNull();
    expect(phraseSecheresses(blanc, null, modeles)).toBeNull();
    expect(phraseSecheresses(territoire("departement", "Indre", "36"), risque([], "departement"), modeles)).toBeNull();
  });
});
