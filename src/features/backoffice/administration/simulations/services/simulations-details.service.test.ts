import { describe, expect, it } from "vitest";
import { calculerCumulsAdresse, calculerDetailsMotifs, type SourcesDetails } from "./simulations-details.service";

const AUCUNE: SourcesDetails = { croisementAdresse: [], annees: [], niveaux: [], personnes: [] };
const lignes = (detail: { lignes: { cle: string; nombre: number; pourcentage: number }[] }) =>
  detail.lignes.map((l) => [l.cle, l.nombre, l.pourcentage]);

describe("calculerDetailsMotifs", () => {
  it("répartit les adresses hors aléa fort par zone, de la plus forte à l'absence d'argile", () => {
    const details = calculerDetailsMotifs({
      ...AUCUNE,
      croisementAdresse: [
        { raison: "zone_non_forte", codeDepartement: "36", zoneExposition: "aucune", nombre: 10 },
        { raison: "zone_non_forte", codeDepartement: "36", zoneExposition: "moyen", nombre: 50 },
        { raison: "zone_non_forte", codeDepartement: "63", zoneExposition: "moyen", nombre: 10 },
        { raison: "zone_non_forte", codeDepartement: "63", zoneExposition: "faible", nombre: 25 },
        { raison: "zone_non_forte", codeDepartement: "63", zoneExposition: null, nombre: 5 },
        { raison: "appartement", codeDepartement: "63", zoneExposition: "moyen", nombre: 99 },
      ],
    });

    const [zones] = details.zone_non_forte;
    expect(zones.titre).toBe("Zone d'aléa de l'adresse");
    expect(lignes(zones)).toEqual([
      ["moyen", 60, 60],
      ["faible", 25, 25],
      ["aucune", 10, 10],
      ["non_releve", 5, 5],
    ]);
  });

  it("hors expérimentation : donne la zone, puis les départements avec leurs adresses en aléa fort", () => {
    const details = calculerDetailsMotifs({
      ...AUCUNE,
      croisementAdresse: [
        { raison: "departement_non_eligible", codeDepartement: "33", zoneExposition: "fort", nombre: 30 },
        { raison: "departement_non_eligible", codeDepartement: "33", zoneExposition: "faible", nombre: 30 },
        { raison: "departement_non_eligible", codeDepartement: "75", zoneExposition: "aucune", nombre: 40 },
      ],
    });

    const [zones, departements] = details.departement_non_eligible;
    expect(lignes(zones)).toEqual([
      ["fort", 30, 30],
      ["faible", 30, 30],
      ["aucune", 40, 40],
    ]);
    expect(departements.lignes).toEqual([
      { cle: "33", label: "Gironde (33)", nombre: 60, pourcentage: 60, precision: "dont 30 en aléa fort" },
      { cle: "75", label: "Paris (75)", nombre: 40, pourcentage: 40, precision: undefined },
    ]);
  });

  it("regroupe les départements au-delà des huit premiers, codes inconnus compris", () => {
    const codes = ["13", "31", "33", "44", "45", "69", "75", "86", "18", "37"];
    const details = calculerDetailsMotifs({
      ...AUCUNE,
      croisementAdresse: [
        ...codes.map((codeDepartement, i) => ({
          raison: "departement_non_eligible",
          codeDepartement,
          zoneExposition: "fort",
          nombre: 20 - i,
        })),
        { raison: "departement_non_eligible", codeDepartement: "ZZ", zoneExposition: "moyen", nombre: 1 },
      ],
    });

    const departements = details.departement_non_eligible[1].lignes;
    expect(departements).toHaveLength(9);
    expect(departements.at(-1)).toMatchObject({
      cle: "autres",
      label: "Autres départements (3)",
      nombre: 12 + 11 + 1,
      precision: "dont 23 en aléa fort",
    });
  });

  it("classe les maisons trop récentes par âge le jour de la simulation", () => {
    const details = calculerDetailsMotifs({
      ...AUCUNE,
      annees: [
        { anneeConstruction: 2024, anneeSimulation: 2026, nombre: 4 },
        { anneeConstruction: 2019, anneeSimulation: 2026, nombre: 3 },
        // Même année de construction, simulation l'année suivante : la maison a un an de plus.
        { anneeConstruction: 2017, anneeSimulation: 2026, nombre: 2 },
        { anneeConstruction: 2017, anneeSimulation: 2027, nombre: 1 },
      ],
    });

    const [ages] = details.construction_recente;
    expect(ages.lignes.map((l) => [l.label, l.nombre])).toEqual([
      ["Moins de 5 ans", 4],
      ["5 à 9 ans", 5],
      ["10 à 14 ans", 1],
    ]);
  });

  it("distingue un niveau de trop de deux et plus", () => {
    const details = calculerDetailsMotifs({
      ...AUCUNE,
      niveaux: [
        { valeur: 4, nombre: 9 },
        { valeur: 5, nombre: 2 },
        { valeur: 7, nombre: 1 },
      ],
    });

    expect(details.trop_de_niveaux[0].lignes.map((l) => [l.label, l.nombre, l.pourcentage])).toEqual([
      ["4 niveaux", 9, 75],
      ["5 niveaux et plus", 3, 25],
    ]);
  });

  it("donne la taille des foyers au-dessus des plafonds", () => {
    const details = calculerDetailsMotifs({
      ...AUCUNE,
      personnes: [
        { valeur: 2, nombre: 6 },
        { valeur: 1, nombre: 3 },
        { valeur: null, nombre: 1 },
      ],
    });

    expect(details.revenus_trop_eleves[0].lignes.map((l) => [l.label, l.nombre])).toEqual([
      ["1 personne", 3],
      ["2 personnes", 6],
      ["Non relevé", 1],
    ]);
  });

  it("sans donnée, ne rend aucun détail vide à déplier", () => {
    expect(Object.values(calculerDetailsMotifs(AUCUNE)).every((details) => details.length === 0)).toBe(true);
  });
});

describe("calculerCumulsAdresse", () => {
  it("compte les critères en échec de chaque simulation éliminée à l'adresse", () => {
    const cumuls = calculerCumulsAdresse([
      // Maison en département pilote, hors aléa fort : la zone seule.
      { raison: "zone_non_forte", codeDepartement: "36", zoneExposition: "moyen", nombre: 50 },
      // Maison hors expérimentation : en aléa fort, le département seul ; sinon les deux.
      { raison: "departement_non_eligible", codeDepartement: "33", zoneExposition: "fort", nombre: 20 },
      { raison: "departement_non_eligible", codeDepartement: "33", zoneExposition: "aucune", nombre: 10 },
      // Appartements : seul, avec la zone, avec le département, avec les deux.
      { raison: "appartement", codeDepartement: "36", zoneExposition: "fort", nombre: 8 },
      { raison: "appartement", codeDepartement: "36", zoneExposition: "faible", nombre: 6 },
      { raison: "appartement", codeDepartement: "75", zoneExposition: "fort", nombre: 4 },
      { raison: "appartement", codeDepartement: "75", zoneExposition: "aucune", nombre: 2 },
    ]);

    expect(cumuls.lignes.map((l) => [l.cle, l.nombre, l.pourcentage])).toEqual([
      ["zone", 50, 50],
      ["departement", 20, 20],
      ["appartement", 8, 8],
      ["departement+zone", 10, 10],
      ["appartement+zone", 6, 6],
      ["appartement+departement", 4, 4],
      ["appartement+departement+zone", 2, 2],
    ]);
    expect(cumuls).toMatchObject({ total: 100, unSeulCritere: 78, indetermines: 0 });
  });

  it("met de côté les simulations dont un critère suivant est inconnu, sans les supposer conformes", () => {
    const cumuls = calculerCumulsAdresse([
      { raison: "appartement", codeDepartement: null, zoneExposition: "fort", nombre: 3 },
      { raison: "appartement", codeDepartement: "36", zoneExposition: null, nombre: 2 },
      { raison: "departement_non_eligible", codeDepartement: "33", zoneExposition: null, nombre: 1 },
      // La zone est le critère enregistré : elle est connue même si la colonne est vide.
      { raison: "zone_non_forte", codeDepartement: "36", zoneExposition: null, nombre: 4 },
    ]);

    expect(cumuls).toMatchObject({ total: 4, unSeulCritere: 4, indetermines: 6 });
    expect(cumuls.lignes.map((l) => l.cle)).toEqual(["zone"]);
  });

  it("lit un département enregistré sans son zéro initial", () => {
    const cumuls = calculerCumulsAdresse([
      { raison: "appartement", codeDepartement: "3", zoneExposition: "fort", nombre: 1 },
    ]);

    expect(cumuls.lignes.map((l) => l.cle)).toEqual(["appartement"]);
  });
});
