import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { rechercherTerritoires } from "./recherche-territoires.adapter";

const fetchMock = vi.fn();

function reponse(corps: unknown, ok = true) {
  return Promise.resolve({ ok, status: ok ? 200 : 500, json: () => Promise.resolve(corps) });
}

describe("rechercherTerritoires", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("n'interroge pas l'API Géo en dessous de deux caractères", async () => {
    expect(await rechercherTerritoires(" L ")).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("cherche les communes d'un code postal", async () => {
    fetchMock.mockReturnValue(
      reponse([{ nom: "Ludres", code: "54328", codesPostaux: ["54710"], codeDepartement: "54" }])
    );

    expect(await rechercherTerritoires("54710")).toEqual([
      { type: "commune", nom: "Ludres", code: "54328", codePostal: "54710", codesDepartement: ["54"] },
    ]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toContain("/communes?codePostal=54710");
  });

  it("cherche par nom les communes puis les intercommunalités", async () => {
    fetchMock.mockImplementation((url: string) =>
      url.includes("/epcis")
        ? reponse([{ nom: "CC Moselle et Madon", code: "245400601", codesDepartements: ["54"] }])
        : reponse([{ nom: "Neuves-Maisons", code: "54397", codesPostaux: ["54230"], codeDepartement: "54" }])
    );

    const territoires = await rechercherTerritoires("Neuves Maisons");

    expect(territoires.map((territoire) => [territoire.type, territoire.nom])).toEqual([
      ["commune", "Neuves-Maisons"],
      ["epci", "CC Moselle et Madon"],
    ]);
    expect(fetchMock.mock.calls[0][0]).toContain("nom=Neuves%20Maisons");
  });

  it("garde les communes quand la recherche d'intercommunalités échoue", async () => {
    fetchMock.mockImplementation((url: string) =>
      url.includes("/epcis") ? reponse(null, false) : reponse([{ nom: "Domérat", code: "03101" }])
    );

    expect(await rechercherTerritoires("Dom")).toEqual([
      { type: "commune", nom: "Domérat", code: "03101", codePostal: undefined, codesDepartement: [] },
    ]);
  });

  it("échoue quand la recherche de communes échoue", async () => {
    fetchMock.mockReturnValue(reponse(null, false));

    await expect(rechercherTerritoires("Dom")).rejects.toThrow("API Géo : 500");
  });
});
