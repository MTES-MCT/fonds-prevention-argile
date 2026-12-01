import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { rechercherTerritoires } from "./recherche-territoires.adapter";

const fetchMock = vi.fn();

const LUDRES = { nom: "Ludres", code: "54328", codesPostaux: ["54710"], codeDepartement: "54" };
const FLEVILLE = { nom: "Fléville-devant-Nancy", code: "54197", codesPostaux: ["54710"], codeDepartement: "54" };
const CC_MOSELLE_ET_MADON = { nom: "CC Moselle et Madon", code: "245400601", codesDepartements: ["54"] };

function reponse(corps: unknown, ok = true) {
  return Promise.resolve({ ok, status: ok ? 200 : 500, json: () => Promise.resolve(corps) });
}

/** Répond selon la ressource demandée : `null` simule une panne, `"lente"` une réponse qui n'arrive pas. */
function simulerApiGeo(ressources: { communes?: unknown; epcis?: unknown }) {
  fetchMock.mockImplementation((url: string) => {
    const corps = url.includes("/epcis?") ? ressources.epcis : ressources.communes;
    if (corps === "lente") return new Promise(() => {});
    return corps === null ? reponse(null, false) : reponse(corps ?? []);
  });
}

const appels = () => fetchMock.mock.calls.map(([url]) => String(url).replace("https://geo.api.gouv.fr", ""));
const resume = (territoires: { type: string; nom: string }[]) => territoires.map(({ type, nom }) => `${type}:${nom}`);

describe("rechercherTerritoires", () => {
  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("ne cherche rien en dessous de deux caractères", () => {
    expect(rechercherTerritoires(" L ")).toEqual({ departements: [] });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("donne tout de suite le département d'un code postal, puis ses communes devant lui", async () => {
    simulerApiGeo({ communes: [FLEVILLE, LUDRES] });

    const { departements, suite } = rechercherTerritoires("54710");

    expect(resume(departements)).toEqual(["departement:Meurthe-et-Moselle"]);
    expect(await suite).toEqual([
      { type: "commune", nom: "Fléville-devant-Nancy", code: "54197", codePostal: "54710", codesDepartement: ["54"] },
      { type: "commune", nom: "Ludres", code: "54328", codePostal: "54710", codesDepartement: ["54"] },
      { type: "departement", nom: "Meurthe-et-Moselle", code: "54", codesDepartement: ["54"] },
    ]);
    expect(appels()).toEqual(["/communes?codePostal=54710&fields=nom,code,codesPostaux,codeDepartement"]);
  });

  it("propose les deux Corses pour un code postal en 20, puis celle de ses communes", async () => {
    simulerApiGeo({ communes: [{ nom: "Ajaccio", code: "2A004", codesPostaux: ["20000"], codeDepartement: "2A" }] });

    const { departements, suite } = rechercherTerritoires("20000");

    expect(resume(departements)).toEqual(["departement:Corse-du-Sud", "departement:Haute-Corse"]);
    expect(resume((await suite) ?? [])).toEqual(["commune:Ajaccio", "departement:Corse-du-Sud"]);
  });

  it("propose le département dès les premiers chiffres d'un code postal, sans appel réseau", () => {
    for (const [saisie, departement] of [
      ["54", "Meurthe-et-Moselle"],
      ["5471", "Meurthe-et-Moselle"],
      ["9741", "La Réunion"],
      ["2b", "Haute-Corse"],
    ]) {
      const { departements, suite } = rechercherTerritoires(saisie);
      expect(resume(departements)).toEqual([`departement:${departement}`]);
      expect(suite).toBeUndefined();
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("cherche par nom les départements, puis les communes et les intercommunalités", async () => {
    simulerApiGeo({
      communes: [{ nom: "Moselle", code: "39999", codesPostaux: ["39000"], codeDepartement: "39" }],
      epcis: [CC_MOSELLE_ET_MADON],
    });

    const { departements, suite } = rechercherTerritoires("Moselle");

    expect(resume(departements)).toEqual(["departement:Moselle", "departement:Meurthe-et-Moselle"]);
    expect(resume((await suite) ?? [])).toEqual([
      "departement:Moselle",
      "departement:Meurthe-et-Moselle",
      "commune:Moselle",
      "epci:CC Moselle et Madon",
    ]);
    expect(appels()).toEqual([
      "/communes?nom=Moselle&boost=population&limit=5&fields=nom,code,codesPostaux,codeDepartement",
      "/epcis?nom=Moselle&limit=3&fields=nom,code,codesDepartements",
    ]);
  });

  it("garde les communes quand la recherche d'intercommunalités ne répond pas", async () => {
    vi.useFakeTimers();
    simulerApiGeo({ communes: [LUDRES], epcis: "lente" });

    const { suite } = rechercherTerritoires("Lud");
    await vi.advanceTimersByTimeAsync(10_000);

    expect(resume((await suite) ?? [])).toEqual(["commune:Ludres"]);
  });

  it("échoue pour la suite quand l'API Géo ne répond pas, en laissant les départements", async () => {
    simulerApiGeo({ communes: null, epcis: null });

    const parNom = rechercherTerritoires("Indre");
    const parCodePostal = rechercherTerritoires("36000");

    expect(resume(parNom.departements)).toEqual(["departement:Indre", "departement:Indre-et-Loire"]);
    expect(resume(parCodePostal.departements)).toEqual(["departement:Indre"]);
    await expect(parNom.suite).rejects.toThrow("API Géo : 500");
    await expect(parCodePostal.suite).rejects.toThrow("API Géo : 500");
  });
});
