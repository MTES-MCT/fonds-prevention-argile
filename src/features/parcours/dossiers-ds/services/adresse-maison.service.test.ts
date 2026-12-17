import { describe, it, expect, vi, beforeEach } from "vitest";

const ban = vi.hoisted(() => ({ searchAddress: vi.fn() }));
vi.mock("@/shared/adapters/ban", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/adapters/ban")>()),
  searchAddress: ban.searchAddress,
}));
const rga = vi.hoisted(() => ({ releverAlea: vi.fn() }));
vi.mock("@/shared/services/rga", () => rga);

import { localiserMaison } from "./adresse-maison.service";

const ADRESSE = { texte: "5 avenue de l'Yser", communeCode: "32013", communeNom: "Auch" };
const POINT = "https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=43.648545,0.592896";
const TEXTE = "https://www.google.com/maps/search/?api=1&query=5%20avenue%20de%20l'Yser%2C%20Auch";

function feature(proprietes: Record<string, unknown> = {}) {
  return {
    type: "Feature",
    geometry: { type: "Point", coordinates: [0.592896, 43.648545] },
    properties: {
      type: "housenumber",
      score: 0.97,
      citycode: "32013",
      label: "5 Avenue de l'Yser 32000 Auch",
      ...proprietes,
    },
  };
}

describe("localiserMaison", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    ban.searchAddress.mockResolvedValue([feature()]);
    rga.releverAlea.mockResolvedValue({ alea: "fort", aleaAuPoint: "moyen", origine: "parcelle" });
    vi.spyOn(console, "warn").mockImplementation(() => {});
  });

  it("géocode dans la commune déclarée et lit la zone de la parcelle au point trouvé", async () => {
    await expect(localiserMaison(ADRESSE)).resolves.toEqual({
      point: { lat: 43.648545, lon: 0.592896 },
      zoneAlea: "Fort",
      lienCarte: POINT,
      zoneReleveeParParcelle: true,
      zoneEnAttente: false,
    });
    expect(ban.searchAddress).toHaveBeenCalledWith("5 avenue de l'Yser", { limit: 1, citycode: "32013" });
    expect(rga.releverAlea).toHaveBeenCalledWith(43.648545, 0.592896);
  });

  it("écrit « Hors zone » quand aucune zone ne touche la parcelle", async () => {
    rga.releverAlea.mockResolvedValue({ alea: null, aleaAuPoint: null, origine: "parcelle" });

    await expect(localiserMaison(ADRESSE)).resolves.toMatchObject({
      zoneAlea: "Hors zone",
      zoneReleveeParParcelle: false,
    });
  });

  it("met la zone en attente si la recherche PostGIS échoue, jamais « Hors zone »", async () => {
    rga.releverAlea.mockRejectedValue(new Error("connexion perdue"));

    await expect(localiserMaison(ADRESSE)).resolves.toEqual({
      point: { lat: 43.648545, lon: 0.592896 },
      zoneAlea: null,
      lienCarte: POINT,
      zoneReleveeParParcelle: false,
      zoneEnAttente: true,
    });
  });

  it("met en attente une zone lue au point faute de cadastre : la parcelle pourrait la relever", async () => {
    rga.releverAlea.mockResolvedValue({ alea: "moyen", aleaAuPoint: "moyen", origine: "point_cadastre_indisponible" });

    await expect(localiserMaison(ADRESSE)).resolves.toMatchObject({ zoneAlea: null, zoneEnAttente: true });
  });

  it("garde une zone forte lue au point faute de cadastre : la parcelle ne peut pas la relever", async () => {
    rga.releverAlea.mockResolvedValue({ alea: "fort", aleaAuPoint: "fort", origine: "point_cadastre_indisponible" });

    await expect(localiserMaison(ADRESSE)).resolves.toMatchObject({ zoneAlea: "Fort", zoneEnAttente: false });
  });

  it("écrit la zone du point quand aucune parcelle ne le contient : la réponse est définitive", async () => {
    rga.releverAlea.mockResolvedValue({ alea: "moyen", aleaAuPoint: "moyen", origine: "point_sans_parcelle" });

    await expect(localiserMaison(ADRESSE)).resolves.toMatchObject({
      zoneAlea: "Moyen",
      zoneReleveeParParcelle: false,
      zoneEnAttente: false,
    });
  });

  it.each([
    ["un résultat peu sûr", () => ban.searchAddress.mockResolvedValue([feature({ score: 0.3 })])],
    ["une rue sans numéro", () => ban.searchAddress.mockResolvedValue([feature({ type: "street" })])],
    ["aucun résultat", () => ban.searchAddress.mockResolvedValue([])],
    ["BAN indisponible", () => ban.searchAddress.mockRejectedValue(new Error("Erreur API BAN: 503"))],
  ])("retombe sur une recherche en texte, sans zone, pour %s", async (_cas, preparer) => {
    preparer();

    await expect(localiserMaison(ADRESSE)).resolves.toEqual({
      point: null,
      zoneAlea: null,
      lienCarte: TEXTE,
      zoneReleveeParParcelle: false,
      zoneEnAttente: false,
    });
    expect(rga.releverAlea).not.toHaveBeenCalled();
  });

  it("ne cherche rien sans adresse", async () => {
    await expect(localiserMaison({ texte: null, communeCode: "32013", communeNom: "Auch" })).resolves.toEqual({
      point: null,
      zoneAlea: null,
      lienCarte: null,
      zoneReleveeParParcelle: false,
      zoneEnAttente: false,
    });
    expect(ban.searchAddress).not.toHaveBeenCalled();
  });
});
