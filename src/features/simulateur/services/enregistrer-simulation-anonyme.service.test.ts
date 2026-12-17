import { beforeEach, describe, expect, it, vi } from "vitest";
import { simulationsEligibiliteRepo } from "@/shared/database/repositories";
import type { SimulationAnonymePayload } from "../domain/value-objects/simulation-anonyme-payload";
import {
  PERSONNES_MAX_ENREGISTREES,
  ZONE_HORS_ALEA,
  enregistrerSimulationAnonyme,
} from "./enregistrer-simulation-anonyme.service";

vi.mock("@/shared/database/repositories", () => ({ simulationsEligibiliteRepo: { create: vi.fn() } }));

const create = vi.mocked(simulationsEligibiliteRepo.create);

// Simulation complète et éligible dans l'Indre (département pilote).
const complete: SimulationAnonymePayload = {
  codeDepartement: "36",
  typeLogement: "maison",
  zoneExposition: "fort",
  anneeConstruction: 1975,
  niveaux: 2,
  etatMaison: "saine",
  mitoyen: false,
  indemnise: false,
  demandeCatnatEnCours: false,
  assure: true,
  proprietaireOccupant: true,
  personnes: 2,
  revenu: 21000,
};

const ligne = () => create.mock.calls[0][0];

describe("enregistrerSimulationAnonyme", () => {
  beforeEach(() => vi.clearAllMocks());

  it("enregistre une simulation éligible, avec sa tranche et sans le revenu", async () => {
    expect(await enregistrerSimulationAnonyme(complete, { connecte: false })).toBe(true);

    expect(ligne()).toMatchObject({
      codeDepartement: "36",
      connecte: false,
      eligible: true,
      raison: null,
      etapeSortie: "resultat",
      trancheRevenu: "très modeste",
      personnes: 2,
    });
    expect(JSON.stringify(ligne())).not.toContain("21000");
  });

  it("garde la commune quand elle est bien dans le département déclaré", async () => {
    await enregistrerSimulationAnonyme(
      { ...complete, codeCommune: "36044", nomCommune: "Châteauroux" },
      { connecte: false }
    );

    expect(ligne()).toMatchObject({ codeDepartement: "36", codeCommune: "36044", nomCommune: "Châteauroux" });
  });

  it.each([
    ["d'un autre département", { codeCommune: "59350", nomCommune: "Lille" }],
    ["sans département", { codeDepartement: undefined, codeCommune: "36044", nomCommune: "Châteauroux" }],
  ])("n'enregistre pas une commune %s", async (_cas, champs) => {
    await enregistrerSimulationAnonyme({ ...complete, typeLogement: "appartement", ...champs }, { connecte: false });

    expect(ligne()).toMatchObject({ codeCommune: null, nomCommune: null });
  });

  it("sans commune : la simulation est enregistrée au département", async () => {
    await enregistrerSimulationAnonyme(complete, { connecte: false });

    expect(ligne()).toMatchObject({ codeDepartement: "36", codeCommune: null, nomCommune: null });
  });

  it("donne la zone d'aléa pour raison quand elle n'est pas forte", async () => {
    await enregistrerSimulationAnonyme(
      { codeDepartement: "36", typeLogement: "maison", zoneExposition: "moyen" },
      { connecte: false }
    );

    expect(ligne()).toMatchObject({
      eligible: false,
      raison: "zone_non_forte",
      etapeSortie: "adresse",
      zoneExposition: "moyen",
      etatMaison: null,
      trancheRevenu: null,
    });
  });

  it("donne les revenus pour raison quand tout le reste passe", async () => {
    await enregistrerSimulationAnonyme({ ...complete, revenu: 90000 }, { connecte: true });

    expect(ligne()).toMatchObject({
      connecte: true,
      eligible: false,
      raison: "revenus_trop_eleves",
      etapeSortie: "revenus",
      trancheRevenu: "supérieure",
    });
  });

  // 50 000 € à deux : au-dessus du plafond hors Île-de-France (45 842 €), en dessous en Île-de-France (60 051 €).
  it("applique le barème d'Île-de-France d'après le département", async () => {
    await enregistrerSimulationAnonyme({ ...complete, revenu: 50000 }, { connecte: false });
    const horsIdf = ligne().trancheRevenu;
    create.mockClear();

    await enregistrerSimulationAnonyme({ ...complete, codeDepartement: "77", revenu: 50000 }, { connecte: false });

    expect(horsIdf).toBe("supérieure");
    expect(ligne().trancheRevenu).toBe("intermédiaire");
  });

  it("ne croit pas le navigateur : le verdict vient des réponses, pas d'un champ envoyé", async () => {
    await enregistrerSimulationAnonyme({ ...complete, typeLogement: "appartement" }, { connecte: false });

    expect(ligne()).toMatchObject({ eligible: false, raison: "appartement", etapeSortie: "type_logement" });
  });

  it("note à part une adresse hors de toute zone argileuse", async () => {
    await enregistrerSimulationAnonyme(
      { codeDepartement: "36", typeLogement: "maison", zoneExposition: null },
      { connecte: false }
    );

    expect(ligne().zoneExposition).toBe(ZONE_HORS_ALEA);
  });

  it("plafonne la taille du foyer enregistrée", async () => {
    await enregistrerSimulationAnonyme({ ...complete, personnes: 11, revenu: 10000 }, { connecte: false });

    expect(ligne().personnes).toBe(PERSONNES_MAX_ENREGISTREES);
  });

  it("n'écrit rien quand les réponses ne mènent à aucun résultat", async () => {
    expect(
      await enregistrerSimulationAnonyme({ codeDepartement: "36", typeLogement: "maison" }, { connecte: false })
    ).toBe(false);
    expect(create).not.toHaveBeenCalled();
  });
});
