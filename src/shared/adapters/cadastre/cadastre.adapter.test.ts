import { beforeEach, describe, expect, it, vi } from "vitest";
import { fetchParcelleAuPoint } from "./cadastre.adapter";

const GEOMETRIE = {
  type: "MultiPolygon",
  coordinates: [
    [
      [
        [3.3584, 46.5494],
        [3.3587, 46.5493],
        [3.3583, 46.5493],
        [3.3584, 46.5494],
      ],
    ],
  ],
};

function repondre(corps: unknown, ok = true, status = 200) {
  const fetchMock = vi.fn().mockResolvedValue({ ok, status, json: () => Promise.resolve(corps) });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

describe("fetchParcelleAuPoint", () => {
  beforeEach(() => {
    vi.unstubAllGlobals();
  });

  it("rend l'identifiant et le contour de la parcelle qui contient le point", async () => {
    const fetchMock = repondre({ features: [{ geometry: GEOMETRIE, properties: { idu: "03321000BH0420" } }] });

    await expect(fetchParcelleAuPoint(3.35848, 46.54936)).resolves.toEqual({
      idu: "03321000BH0420",
      geometrie: GEOMETRIE,
    });

    const [url, options] = fetchMock.mock.calls[0];
    expect(url).toBe("https://apicarto.ign.fr/api/cadastre/parcelle");
    expect(options.method).toBe("POST");
    expect(JSON.parse(options.body)).toEqual({
      geom: { type: "Point", coordinates: [3.35848, 46.54936] },
      source_ign: "PCI",
    });
    expect(options.signal).toBeInstanceOf(AbortSignal);
  });

  it("rend null quand aucune parcelle ne contient le point", async () => {
    repondre({ features: [] });

    await expect(fetchParcelleAuPoint(-3, 47)).resolves.toBeNull();
  });

  it("lève sur une réponse en erreur", async () => {
    repondre({}, false, 503);

    await expect(fetchParcelleAuPoint(3.35848, 46.54936)).rejects.toThrow("Erreur API Carto cadastre: 503");
  });

  // Le contour part tel quel dans une requête PostGIS : seul un polygone de nombres y entre.
  it.each([
    ["un point à la place d'un contour", { type: "Point", coordinates: [3.35, 46.54] }],
    ["des coordonnées en texte", { type: "Polygon", coordinates: [[["3.35", "46.54"]]] }],
    ["un contour vide", { type: "MultiPolygon", coordinates: [] }],
  ])("lève sur %s", async (_cas, geometry) => {
    repondre({ features: [{ geometry, properties: { idu: "03321000BH0420" } }] });

    await expect(fetchParcelleAuPoint(3.35848, 46.54936)).rejects.toThrow();
  });

  it("lève quand l'API ne répond pas à temps", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new DOMException("The operation timed out.", "TimeoutError")));

    await expect(fetchParcelleAuPoint(3.35848, 46.54936)).rejects.toThrow("timed out");
  });
});
