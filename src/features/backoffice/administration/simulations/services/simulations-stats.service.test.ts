import { beforeEach, describe, expect, it, vi } from "vitest";
import { simulationsEligibiliteRepo } from "@/shared/database/repositories";
import { QUESTIONS_SIMULATION } from "../domain/libelles-simulations";
import {
  calculerChiffres,
  calculerDepartements,
  calculerEtapesSortie,
  calculerMotifs,
  calculerReponses,
  getSimulationsEligibiliteStats,
} from "./simulations-stats.service";

vi.mock("@/shared/database/repositories", () => ({
  simulationsEligibiliteRepo: {
    compterVerdicts: vi.fn(),
    compterPar: vi.fn(),
    compterParDepartement: vi.fn(),
    compterCroisementAdresse: vi.fn(),
    compterAnneesConstruction: vi.fn(),
    datesEtVerdicts: vi.fn(),
    dateDeLaPremiere: vi.fn(),
  },
}));

const repo = vi.mocked(simulationsEligibiliteRepo);
const question = (colonne: string) => QUESTIONS_SIMULATION.find((q) => q.colonne === colonne)!;

describe("calculerChiffres", () => {
  it("compte éligibles, non éligibles et simulations sans compte", () => {
    const chiffres = calculerChiffres(
      [
        { eligible: true, connecte: false, nombre: 20 },
        { eligible: true, connecte: true, nombre: 5 },
        { eligible: false, connecte: false, nombre: 70 },
        { eligible: false, connecte: true, nombre: 5 },
      ],
      [{ eligible: true, connecte: false, nombre: 50 }]
    );

    expect(chiffres).toEqual({
      total: { valeur: 100, variation: 100 },
      eligibles: { valeur: 25, variation: -50 },
      nonEligibles: 75,
      tauxEligibilite: 25,
      sansCompte: 90,
    });
  });

  it("sans simulation, ne donne pas un taux de 0 %", () => {
    expect(calculerChiffres([], null)).toMatchObject({
      total: { valeur: 0, variation: null },
      tauxEligibilite: null,
    });
  });
});

describe("calculerMotifs", () => {
  it("classe les raisons par fréquence et rapporte chacune aux non éligibles", () => {
    const motifs = calculerMotifs([
      { valeur: null, nombre: 40 },
      { valeur: "revenus_trop_eleves", nombre: 15 },
      { valeur: "zone_non_forte", nombre: 45 },
    ]);

    expect(motifs).toEqual([
      { raison: "zone_non_forte", label: "Hors zone d'aléa fort", nombre: 45, pourcentage: 75, details: [] },
      {
        raison: "revenus_trop_eleves",
        label: "Revenus au-dessus des plafonds",
        nombre: 15,
        pourcentage: 25,
        details: [],
      },
    ]);
  });

  it("rattache à chaque motif le détail de sa raison", () => {
    const detail = { titre: "Personnes dans le foyer", lignes: [] };
    const motifs = calculerMotifs(
      [
        { valeur: "revenus_trop_eleves", nombre: 15 },
        { valeur: "non_assure", nombre: 5 },
      ],
      { revenus_trop_eleves: [detail] }
    );

    expect(motifs.map((m) => m.details)).toEqual([[detail], []]);
  });

  it("garde une raison inconnue plutôt que de la perdre", () => {
    expect(calculerMotifs([{ valeur: "raison_future", nombre: 3 }])[0]).toMatchObject({ label: "raison_future" });
  });
});

describe("calculerEtapesSortie", () => {
  it("liste les étapes dans l'ordre des questions et laisse les éligibles de côté", () => {
    const etapes = calculerEtapesSortie([
      { valeur: "resultat", nombre: 100 },
      { valeur: "revenus", nombre: 10 },
      { valeur: "adresse", nombre: 30 },
    ]);

    expect(etapes.map((e) => e.etape).slice(0, 2)).toEqual(["type_logement", "adresse"]);
    expect(etapes.find((e) => e.etape === "adresse")).toMatchObject({ nombre: 30, pourcentage: 75 });
    expect(etapes.find((e) => e.etape === "revenus")).toMatchObject({ nombre: 10, pourcentage: 25 });
    expect(etapes.some((e) => e.etape === "resultat")).toBe(false);
  });

  it("rapporte les éliminées d'une question à celles qui y arrivent encore éligibles", () => {
    const etapes = calculerEtapesSortie([
      { valeur: "resultat", nombre: 150 },
      { valeur: "type_logement", nombre: 100 },
      { valeur: "adresse", nombre: 600 },
      { valeur: "revenus", nombre: 150 },
    ]);
    const etape = (nom: string) => etapes.find((e) => e.etape === nom);

    expect(etape("type_logement")).toMatchObject({ arrivees: 1000, tauxElimination: 10 });
    // Les appartements, déjà éliminés, ne comptent pas parmi les arrivées à l'adresse.
    expect(etape("adresse")).toMatchObject({ arrivees: 900, tauxElimination: 66.7 });
    expect(etape("caracteristiques")).toMatchObject({ arrivees: 300, nombre: 0, tauxElimination: 0 });
    expect(etape("revenus")).toMatchObject({ arrivees: 300, tauxElimination: 50, pourcentage: 18 });
  });

  it("sans aucune simulation, ne donne pas un taux de 0 %", () => {
    expect(calculerEtapesSortie([]).every((e) => e.tauxElimination === null && e.arrivees === 0)).toBe(true);
  });
});

describe("calculerReponses", () => {
  it("rapporte chaque réponse aux simulations qui ont répondu, pas au total", () => {
    const stats = calculerReponses(question("trancheRevenu"), [
      { valeur: null, nombre: 900 },
      { valeur: "supérieure", nombre: 25 },
      { valeur: "très modeste", nombre: 75 },
    ]);

    expect(stats.total).toBe(100);
    expect(stats.reponses).toEqual([
      { reponse: "très modeste", label: "Très modeste", count: 75, pourcentage: 75 },
      { reponse: "supérieure", label: "Supérieure (hors plafond)", count: 25, pourcentage: 25 },
    ]);
  });

  it("regroupe les années de construction en périodes", () => {
    const stats = calculerReponses(question("anneeConstruction"), [
      { valeur: 1930, nombre: 1 },
      { valeur: 1947, nombre: 1 },
      { valeur: 1948, nombre: 1 },
      { valeur: 2015, nombre: 2 },
    ]);

    expect(stats.reponses.map((r) => [r.reponse, r.count])).toEqual([
      ["avant_1948", 2],
      ["1948_1974", 1],
      ["1990_et_apres", 2],
    ]);
  });

  it("lit les réponses oui/non stockées en booléens", () => {
    const stats = calculerReponses(question("mitoyen"), [
      { valeur: true, nombre: 1 },
      { valeur: false, nombre: 3 },
    ]);

    expect(stats.reponses).toEqual([
      { reponse: "true", label: "Oui", count: 1, pourcentage: 25 },
      { reponse: "false", label: "Non", count: 3, pourcentage: 75 },
    ]);
  });
});

describe("calculerDepartements", () => {
  it("cumule par département, donne le premier motif et met de côté les codes inconnus", () => {
    const { departements, sansDepartement } = calculerDepartements([
      { codeDepartement: "36", eligible: true, raison: null, nombre: 10 },
      { codeDepartement: "36", eligible: false, raison: "zone_non_forte", nombre: 25 },
      { codeDepartement: "36", eligible: false, raison: "revenus_trop_eleves", nombre: 5 },
      { codeDepartement: "75", eligible: false, raison: "departement_non_eligible", nombre: 4 },
      { codeDepartement: null, eligible: false, raison: "appartement", nombre: 7 },
      { codeDepartement: "ZZ", eligible: false, raison: "appartement", nombre: 1 },
    ]);

    expect(departements).toEqual([
      {
        codeDepartement: "36",
        nomDepartement: "Indre",
        pilote: true,
        simulations: 40,
        eligibles: 10,
        tauxEligibilite: 25,
        premierMotif: "Hors zone d'aléa fort",
      },
      {
        codeDepartement: "75",
        nomDepartement: "Paris",
        pilote: false,
        simulations: 4,
        eligibles: 0,
        tauxEligibilite: 0,
        premierMotif: "Département hors expérimentation",
      },
    ]);
    expect(sansDepartement).toBe(8);
  });
});

describe("getSimulationsEligibiliteStats", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    repo.compterVerdicts.mockResolvedValue([{ eligible: false, connecte: false, nombre: 2 }]);
    repo.compterPar.mockResolvedValue([]);
    repo.compterParDepartement.mockResolvedValue([]);
    repo.compterCroisementAdresse.mockResolvedValue([]);
    repo.compterAnneesConstruction.mockResolvedValue([]);
    repo.datesEtVerdicts.mockResolvedValue([]);
    repo.dateDeLaPremiere.mockResolvedValue(null);
  });

  it("applique le département au format officiel et le partenaire à toutes les lectures", async () => {
    await getSimulationsEligibiliteStats("30j", "3", "maif");

    for (const appel of [...repo.compterVerdicts.mock.calls, ...repo.compterParDepartement.mock.calls]) {
      expect(appel[0]).toMatchObject({ codeDepartement: "03", partenaire: "maif" });
    }
    for (const appel of repo.compterPar.mock.calls) {
      expect(appel[1]).toMatchObject({ codeDepartement: "03", partenaire: "maif" });
    }
    expect(repo.compterCroisementAdresse.mock.calls[0][1]).toMatchObject({ codeDepartement: "03", partenaire: "maif" });
    expect(repo.compterAnneesConstruction.mock.calls[0][0]).toMatchObject({
      codeDepartement: "03",
      partenaire: "maif",
    });
  });

  it("ne restreint à une raison que les lectures de détail", async () => {
    await getSimulationsEligibiliteStats("30j");

    const parRaison = repo.compterPar.mock.calls.filter((appel) => appel[1].raison !== undefined);
    expect(parRaison.map((appel) => [appel[0], appel[1].raison])).toEqual([
      ["niveaux", "trop_de_niveaux"],
      ["personnes", "revenus_trop_eleves"],
    ]);
    expect(repo.compterAnneesConstruction.mock.calls[0][0].raison).toBe("construction_recente");
    expect(repo.compterCroisementAdresse.mock.calls[0][0]).toEqual([
      "appartement",
      "departement_non_eligible",
      "zone_non_forte",
    ]);
    expect(repo.compterVerdicts.mock.calls[0][0].raison).toBeUndefined();
  });

  it("joint le détail aux motifs et calcule les cumuls à l'adresse", async () => {
    repo.compterPar.mockImplementation(async (colonne, filtres) => {
      if (colonne === "raison") return [{ valeur: "zone_non_forte", nombre: 2 }];
      if (colonne === "personnes" && filtres.raison) return [{ valeur: 2, nombre: 1 }];
      return [];
    });
    repo.compterCroisementAdresse.mockResolvedValue([
      { raison: "zone_non_forte", codeDepartement: "36", zoneExposition: "moyen", nombre: 2 },
    ]);

    const stats = await getSimulationsEligibiliteStats("30j");

    expect(stats.motifs[0].details[0]).toMatchObject({
      titre: "Zone d'aléa de l'adresse",
      lignes: [{ cle: "moyen", nombre: 2, pourcentage: 100 }],
    });
    expect(stats.cumulsAdresse).toMatchObject({ total: 2, unSeulCritere: 2, indetermines: 0 });
  });

  it("donne la date de la première simulation, quels que soient la période et les filtres", async () => {
    expect((await getSimulationsEligibiliteStats("7j", "36", "maif")).collecteDepuis).toBeNull();

    repo.dateDeLaPremiere.mockResolvedValue(new Date("2026-12-10T12:00:00.000Z"));

    expect((await getSimulationsEligibiliteStats("7j", "36", "maif")).collecteDepuis).toBe("2026-12-10T12:00:00.000Z");
  });

  it("compare à la période précédente, sauf « depuis le début »", async () => {
    await getSimulationsEligibiliteStats("30j");
    expect(repo.compterVerdicts).toHaveBeenCalledTimes(2);

    repo.compterVerdicts.mockClear();
    const stats = await getSimulationsEligibiliteStats("tout");

    expect(repo.compterVerdicts).toHaveBeenCalledTimes(1);
    expect(stats.chiffres.total).toEqual({ valeur: 2, variation: null });
  });

  it("« depuis le début » sans aucune simulation : courbe vide, pas une série de zéros depuis l'ouverture", async () => {
    const stats = await getSimulationsEligibiliteStats("tout");

    expect(stats.evolution.points).toEqual([]);
    expect(repo.datesEtVerdicts).not.toHaveBeenCalled();
  });

  it("trace éligibles et total sur les mêmes pas", async () => {
    const hier = new Date(Date.now() - 24 * 3600 * 1000);
    repo.datesEtVerdicts.mockResolvedValue([
      { createdAt: hier, eligible: true },
      { createdAt: hier, eligible: false },
    ]);

    const { points } = (await getSimulationsEligibiliteStats("7j")).evolution;

    expect(points.reduce((somme, p) => somme + p.simulations, 0)).toBe(2);
    expect(points.reduce((somme, p) => somme + p.eligibles, 0)).toBe(1);
  });
});
