import { afterEach, describe, expect, it, vi } from "vitest";

const BRUT = { communes: [["Ludres", "54328", "54710"]], epcis: [] };

function reponse(corps: unknown, ok = true) {
  return Promise.resolve({ ok, status: ok ? 200 : 503, json: () => Promise.resolve(corps) });
}

/** Le module garde son chargement en mémoire : chaque test repart d'un module neuf. */
async function moduleNeuf(fetchMock: ReturnType<typeof vi.fn>) {
  vi.resetModules();
  vi.stubGlobal("fetch", fetchMock);
  return import("./index-territoires.adapter");
}

describe("chargerIndexTerritoires", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("ne télécharge le référentiel qu'une fois", async () => {
    const fetchMock = vi.fn(() => reponse(BRUT));
    const { chargerIndexTerritoires } = await moduleNeuf(fetchMock);

    const [premier, second] = await Promise.all([chargerIndexTerritoires(), chargerIndexTerritoires()]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith("/data/kit-territoires.json");
    expect(second).toBe(premier);
    expect(premier.communes[0]).toMatchObject({ nom: "Ludres", cle: "ludres", codesPostaux: ["54710"] });
  });

  it("réessaie après un échec au lieu de le retenir", async () => {
    const fetchMock = vi.fn().mockReturnValueOnce(reponse(null, false)).mockReturnValueOnce(reponse(BRUT));
    const { chargerIndexTerritoires } = await moduleNeuf(fetchMock);

    await expect(chargerIndexTerritoires()).rejects.toThrow("Référentiel des territoires : 503");
    expect((await chargerIndexTerritoires()).communes).toHaveLength(1);
  });
});
