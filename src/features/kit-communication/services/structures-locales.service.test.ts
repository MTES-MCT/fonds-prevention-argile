import { beforeEach, describe, expect, it, vi } from "vitest";

import type { TerritoireKit } from "../domain/territoire";
import { trouverStructuresLocales } from "./structures-locales.service";

const getAllAllersVersWithRelations = vi.hoisted(() => vi.fn());
const getAllersVersByEpciWithFallback = vi.hoisted(() => vi.fn());

vi.mock("../data/logos-structures.json", () => ({
  default: [{ fichier: "soliha.png", largeur: 768, hauteur: 226 }],
}));
vi.mock("@/features/seo/allers-vers/services/allers-vers-query.service", () => ({
  getAllAllersVersWithRelations,
  getAllersVersByEpciWithFallback,
}));
// Le Grand Nancy est dans la Meurthe-et-Moselle : un Aller-vers déclaré par cette seule intercommunalité y compte.
vi.mock("@/features/seo/services/territoires.service", () => ({
  getEpciBySiren: (code: string) => (code === "245400676" ? { codesDepartements: ["54"] } : undefined),
}));

const ALOHE = {
  id: "alohe",
  nom: "Alohé",
  emails: ["contact@alohe.example", "second@alohe.example"],
  telephone: "03 00 00 00 01",
  adresse: "",
  libelleZone: " Pour la métropole de Nancy ",
};
const SOLIHA = {
  id: "soliha",
  nom: "Soliha 54",
  emails: [],
  telephone: "",
  adresse: "1 rue de la Paix, Nancy",
  horaires: " Du lundi au vendredi ",
};

const LUDRES: TerritoireKit = { type: "commune", nom: "Ludres", code: "54328", codesDepartement: ["54"] };
const GRAND_NANCY: TerritoireKit = { type: "epci", nom: "Grand Nancy", code: "245400676", codesDepartement: ["54"] };
const EPCI_FRONTALIER: TerritoireKit = {
  type: "epci",
  nom: "CC",
  code: "200000001",
  codesDepartement: ["41", "36", "54"],
};
const MEURTHE_ET_MOSELLE: TerritoireKit = { type: "departement", nom: "M-et-M", code: "54", codesDepartement: ["54"] };

describe("trouverStructuresLocales", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getAllersVersByEpciWithFallback.mockResolvedValue([ALOHE]);
  });

  it("cherche pour une commune par son intercommunalité, à défaut par son département", async () => {
    expect(await trouverStructuresLocales(LUDRES)).toEqual([
      {
        nom: "Alohé",
        email: "contact@alohe.example",
        telephone: "03 00 00 00 01",
        adresse: null,
        horaires: null,
        zone: "Pour la métropole de Nancy",
        logo: null,
      },
    ]);
    expect(getAllersVersByEpciWithFallback).toHaveBeenCalledWith("54", "245400676");
  });

  it("cherche pour une intercommunalité dans chacun de ses départements pilotes, sans doublon", async () => {
    await trouverStructuresLocales(GRAND_NANCY);
    expect(getAllersVersByEpciWithFallback).toHaveBeenCalledWith("54", "245400676");

    const structures = await trouverStructuresLocales(EPCI_FRONTALIER);
    expect(getAllersVersByEpciWithFallback.mock.calls.slice(1)).toEqual([
      ["36", "200000001"],
      ["54", "200000001"],
    ]);
    expect(structures).toHaveLength(1);
  });

  it("liste pour un département ceux qui le déclarent et ceux qui n'y déclarent qu'une intercommunalité", async () => {
    getAllAllersVersWithRelations.mockResolvedValue([
      { ...ALOHE, departements: [], epci: [{ codeEpci: "245400676" }] },
      { ...SOLIHA, departements: [{ codeDepartement: "54" }], epci: [] },
      {
        id: "autre",
        nom: "Adil 36",
        emails: [],
        telephone: "",
        adresse: "",
        departements: [{ codeDepartement: "36" }],
        epci: [],
      },
    ]);

    const structures = await trouverStructuresLocales(MEURTHE_ET_MOSELLE);

    expect(structures.map((structure) => structure.nom)).toEqual(["Alohé", "Soliha 54"]);
    expect(structures.map((structure) => structure.sectorisee)).toEqual([true, false]);
    expect(structures[1]).toEqual({
      nom: "Soliha 54",
      email: null,
      telephone: null,
      adresse: "1 rue de la Paix, Nancy",
      horaires: "Du lundi au vendredi",
      zone: null,
      logo: { url: "/images/kit-de-communication/logos/soliha.png", largeur: 768, hauteur: 226 },
      sectorisee: false,
    });
  });

  it("note, à plusieurs sur une commune, celles qui se sont réparti le département par intercommunalités", async () => {
    getAllersVersByEpciWithFallback.mockResolvedValue([SOLIHA, ALOHE]);
    getAllAllersVersWithRelations.mockResolvedValue([
      { ...ALOHE, departements: [{ codeDepartement: "54" }], epci: [] },
      { ...SOLIHA, departements: [{ codeDepartement: "54" }], epci: [{ codeEpci: "200000002" }] },
    ]);

    const structures = await trouverStructuresLocales(LUDRES);

    expect(structures.map(({ nom, sectorisee }) => [nom, sectorisee])).toEqual([
      ["Alohé", false],
      ["Soliha 54", true],
    ]);
  });

  it("ne lit pas la répartition pour une structure seule sur le territoire", async () => {
    const [structure] = await trouverStructuresLocales(LUDRES);

    expect(structure).not.toHaveProperty("sectorisee");
    expect(getAllAllersVersWithRelations).not.toHaveBeenCalled();
  });

  it("ne rend aucune structure quand la base ne répond pas, sans faire tomber la page", async () => {
    const journal = vi.spyOn(console, "error").mockImplementation(() => undefined);
    getAllersVersByEpciWithFallback.mockRejectedValue(new Error("connexion refusée"));

    expect(await trouverStructuresLocales(LUDRES)).toEqual([]);
    expect(journal).toHaveBeenCalledWith(expect.stringContaining("commune 54328"), expect.any(Error));
    journal.mockRestore();
  });
});
