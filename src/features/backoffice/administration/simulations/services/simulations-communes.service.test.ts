import { beforeEach, describe, expect, it, vi } from "vitest";
import { simulationsEligibiliteRepo } from "@/shared/database/repositories";
import { calculerCommunes, getSimulationsParCommune } from "./simulations-communes.service";

vi.mock("@/shared/database/repositories", () => ({ simulationsEligibiliteRepo: { compterParCommune: vi.fn() } }));

const compter = vi.mocked(simulationsEligibiliteRepo.compterParCommune);

describe("calculerCommunes", () => {
  it("cumule par commune, donne le premier motif et trie par volumétrie", () => {
    const { communes, sansCommune } = calculerCommunes([
      { codeCommune: "36044", nomCommune: "Châteauroux", eligible: true, raison: null, nombre: 4 },
      { codeCommune: "36044", nomCommune: "Châteauroux", eligible: false, raison: "zone_non_forte", nombre: 5 },
      { codeCommune: "36044", nomCommune: "Châteauroux", eligible: false, raison: "revenus_trop_eleves", nombre: 1 },
      { codeCommune: "59350", nomCommune: "Lille", eligible: false, raison: "appartement", nombre: 20 },
      { codeCommune: null, nomCommune: null, eligible: false, raison: "zone_non_forte", nombre: 7 },
    ]);

    expect(communes).toEqual([
      {
        codeCommune: "59350",
        nomCommune: "Lille",
        codeDepartement: "59",
        simulations: 20,
        eligibles: 0,
        tauxEligibilite: 0,
        premierMotif: "Appartement",
      },
      {
        codeCommune: "36044",
        nomCommune: "Châteauroux",
        codeDepartement: "36",
        simulations: 10,
        eligibles: 4,
        tauxEligibilite: 40,
        premierMotif: "Hors zone d'aléa fort",
      },
    ]);
    expect(sansCommune).toBe(7);
  });

  it("sans nom relevé : affiche le code ; outre-mer et Corse gardent leur département", () => {
    const { communes } = calculerCommunes([
      { codeCommune: "97411", nomCommune: null, eligible: true, raison: null, nombre: 2 },
      { codeCommune: "2A004", nomCommune: "Ajaccio", eligible: true, raison: null, nombre: 1 },
    ]);

    expect(communes.map((c) => [c.nomCommune, c.codeDepartement])).toEqual([
      ["97411", "974"],
      ["Ajaccio", "2A"],
    ]);
  });
});

describe("getSimulationsParCommune", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    compter.mockResolvedValue([]);
  });

  it("applique la période, le département au format officiel et le partenaire", async () => {
    await getSimulationsParCommune("30j", "3", "maif");

    const filtres = compter.mock.calls[0][0];
    expect(filtres).toMatchObject({ codeDepartement: "03", partenaire: "maif" });
    expect(filtres.fin.getTime()).toBeGreaterThan(filtres.debut.getTime());
  });
});
