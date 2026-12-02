import { beforeEach, describe, expect, it, vi } from "vitest";

import type { TerritoireKit } from "../domain/territoire";
import { trouverRisqueTerritoire } from "./risque-territoire.service";

const actions = vi.hoisted(() => ({
  getCatnatForCommuneAction: vi.fn(),
  getTotalCatnatForDepartementAction: vi.fn(),
  getTotalCatnatForEpciAction: vi.fn(),
}));

vi.mock("@/features/seo/catnat/actions", () => actions);

const territoire = (type: TerritoireKit["type"], code: string): TerritoireKit => ({
  type,
  nom: "Territoire",
  code,
  codesDepartement: [],
});

const ligne = (decision: string, dateDebut: string) => ({
  decision,
  codeNor: decision === "reconnue" ? "INTE0000000A" : null,
  dateDebut,
  dateFin: dateDebut,
  datePublicationJo: "2020-07-10",
  motif: null,
});

describe("trouverRisqueTerritoire", () => {
  beforeEach(() => {
    Object.values(actions).forEach((action) => action.mockReset());
  });

  it("donne pour une commune ses sécheresses reconnues, sans les demandes refusées", async () => {
    actions.getCatnatForCommuneAction.mockResolvedValue([
      ligne("reconnue", "2019-07-01"),
      ligne("non_reconnue", "2018-07-01"),
      ligne("reconnue", "2011-04-01"),
    ]);

    const risque = await trouverRisqueTerritoire(territoire("commune", "36044"));

    expect(actions.getCatnatForCommuneAction).toHaveBeenCalledWith("36044");
    expect(risque).toMatchObject({ echelle: "commune", total: 2 });
    expect(risque?.centre).toEqual({ lat: expect.any(Number), lon: expect.any(Number) });
    expect(risque?.secheresses).toEqual([
      { codeNor: "INTE0000000A", dateDebut: "2019-07-01", datePublicationJo: "2020-07-10" },
      { codeNor: "INTE0000000A", dateDebut: "2011-04-01", datePublicationJo: "2020-07-10" },
    ]);
  });

  it("donne pour un département ou une intercommunalité le total d'épisodes, sans tableau", async () => {
    actions.getTotalCatnatForDepartementAction.mockResolvedValue(86);
    actions.getTotalCatnatForEpciAction.mockResolvedValue(43);

    expect(await trouverRisqueTerritoire(territoire("departement", "36"))).toMatchObject({
      echelle: "departement",
      total: 86,
      secheresses: [],
    });
    expect(await trouverRisqueTerritoire(territoire("epci", "243600327"))).toMatchObject({
      echelle: "epci",
      total: 43,
      secheresses: [],
    });
  });

  it("ne donne rien pour un territoire dont le site n'a pas les données, sans interroger la base", async () => {
    expect(await trouverRisqueTerritoire(territoire("commune", "36135"))).toBeNull();
    expect(await trouverRisqueTerritoire(territoire("departement", "41"))).toBeNull();
    expect(await trouverRisqueTerritoire(territoire("epci", "000000000"))).toBeNull();
    Object.values(actions).forEach((action) => expect(action).not.toHaveBeenCalled());
  });
});
