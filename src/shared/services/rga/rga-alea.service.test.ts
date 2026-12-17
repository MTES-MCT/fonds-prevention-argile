import { beforeEach, describe, expect, it, vi } from "vitest";

const zones = vi.hoisted(() => ({ findAleaByCoordinates: vi.fn(), findAleaByParcelle: vi.fn() }));
vi.mock("@/shared/database/repositories", () => ({ rgaZonesRepository: zones }));
const cadastre = vi.hoisted(() => ({ fetchParcelleAuPoint: vi.fn() }));
vi.mock("@/shared/adapters/cadastre", () => cadastre);

import { getAleaByCoordinates, releverAlea } from "./rga-alea.service";

const LAT = 46.54936;
const LON = 3.35848;
const PARCELLE = { idu: "03321000BH0420", geometrie: { type: "MultiPolygon", coordinates: [] } };
const CONTOUR = PARCELLE.geometrie;

describe("releverAlea", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    zones.findAleaByCoordinates.mockResolvedValue("moyen");
    zones.findAleaByParcelle.mockResolvedValue("fort");
    cadastre.fetchParcelleAuPoint.mockResolvedValue(PARCELLE);
    vi.spyOn(console, "warn").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("parcelle à cheval sur deux zones → la plus contraignante, quel que soit le point", async () => {
    await expect(releverAlea(LAT, LON)).resolves.toEqual({
      alea: "fort",
      aleaAuPoint: "moyen",
      origine: "parcelle",
      contourParcelle: CONTOUR,
    });
    expect(cadastre.fetchParcelleAuPoint).toHaveBeenCalledWith(LON, LAT);
    expect(zones.findAleaByParcelle).toHaveBeenCalledWith(PARCELLE.geometrie);
  });

  it("parcelle entièrement dans une zone → cette zone", async () => {
    zones.findAleaByParcelle.mockResolvedValue("moyen");

    await expect(releverAlea(LAT, LON)).resolves.toEqual({
      alea: "moyen",
      aleaAuPoint: "moyen",
      origine: "parcelle",
      contourParcelle: CONTOUR,
    });
  });

  it("point hors zone, parcelle touchée par une zone → la zone de la parcelle", async () => {
    zones.findAleaByCoordinates.mockResolvedValue(null);
    zones.findAleaByParcelle.mockResolvedValue("faible");

    await expect(releverAlea(LAT, LON)).resolves.toEqual({
      alea: "faible",
      aleaAuPoint: null,
      origine: "parcelle",
      contourParcelle: CONTOUR,
    });
  });

  it("parcelle hors de toute zone → aucun aléa", async () => {
    zones.findAleaByCoordinates.mockResolvedValue(null);
    zones.findAleaByParcelle.mockResolvedValue(null);

    await expect(releverAlea(LAT, LON)).resolves.toEqual({
      alea: null,
      aleaAuPoint: null,
      origine: "parcelle",
      contourParcelle: CONTOUR,
    });
  });

  // La parcelle ne fait que relever : une réponse plus faible que le point ne l'emporte jamais.
  it("ne descend jamais sous l'aléa du point", async () => {
    zones.findAleaByCoordinates.mockResolvedValue("fort");
    zones.findAleaByParcelle.mockResolvedValue("faible");

    await expect(releverAlea(LAT, LON)).resolves.toEqual({
      alea: "fort",
      aleaAuPoint: "fort",
      origine: "parcelle",
      contourParcelle: CONTOUR,
    });
  });

  // Seule une panne est provisoire : sans parcelle sous le point, la réponse est définitive.
  it.each([
    [
      "le cadastre ne répond pas",
      () => cadastre.fetchParcelleAuPoint.mockRejectedValue(new Error("timeout")),
      "point_cadastre_indisponible",
    ],
    [
      "aucune parcelle sous le point",
      () => cadastre.fetchParcelleAuPoint.mockResolvedValue(null),
      "point_sans_parcelle",
    ],
    [
      "la requête sur la parcelle échoue",
      () => zones.findAleaByParcelle.mockRejectedValue(new Error("GEOS")),
      "point_cadastre_indisponible",
    ],
  ])("retombe sur l'aléa du point quand %s", async (_cas, preparer, origine) => {
    preparer();

    await expect(releverAlea(LAT, LON)).resolves.toEqual({
      alea: "moyen",
      aleaAuPoint: "moyen",
      origine,
      contourParcelle: null,
    });
  });

  it("lève si PostGIS ne répond pas, sans interroger le cadastre", async () => {
    zones.findAleaByCoordinates.mockRejectedValue(new Error("connexion perdue"));

    await expect(releverAlea(LAT, LON)).rejects.toThrow("connexion perdue");
    expect(cadastre.fetchParcelleAuPoint).not.toHaveBeenCalled();
  });

  it("ne journalise pas les coordonnées du logement", async () => {
    cadastre.fetchParcelleAuPoint.mockRejectedValue(new Error("timeout"));

    await releverAlea(LAT, LON);

    expect(JSON.stringify(vi.mocked(console.warn).mock.calls)).not.toContain(String(LAT));
  });
});

const HORS_ZONE = { alea: null, aleaAuPoint: null, contourParcelle: null };

describe("getAleaByCoordinates", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    zones.findAleaByCoordinates.mockResolvedValue("moyen");
    zones.findAleaByParcelle.mockResolvedValue("fort");
    cadastre.fetchParcelleAuPoint.mockResolvedValue(PARCELLE);
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("en France métropolitaine → relevé à la parcelle, avec son contour", async () => {
    await expect(getAleaByCoordinates(LAT, LON)).resolves.toEqual({
      alea: "fort",
      aleaAuPoint: "moyen",
      contourParcelle: CONTOUR,
    });
  });

  it("hors de France métropolitaine → aucun aléa, ni base ni cadastre interrogés", async () => {
    await expect(getAleaByCoordinates(40.4, -3.7)).resolves.toEqual(HORS_ZONE);
    expect(zones.findAleaByCoordinates).not.toHaveBeenCalled();
    expect(cadastre.fetchParcelleAuPoint).not.toHaveBeenCalled();
  });

  it("PostGIS en panne → aucun aléa plutôt qu'une erreur", async () => {
    zones.findAleaByCoordinates.mockRejectedValue(new Error("connexion perdue"));

    await expect(getAleaByCoordinates(LAT, LON)).resolves.toEqual(HORS_ZONE);
  });
});
