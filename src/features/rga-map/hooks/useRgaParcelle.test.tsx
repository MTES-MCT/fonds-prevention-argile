import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderHook } from "@testing-library/react";
import type * as maplibregl from "maplibre-gl";

import { useRgaParcelle } from "./useRgaParcelle";
import { LAYER_IDS, SOURCE_IDS } from "../domain/config";
import type { GeometrieParcelle } from "@/shared/adapters/cadastre";

const CONTOUR: GeometrieParcelle = {
  type: "Polygon",
  coordinates: [
    [
      [3.0749, 45.8277],
      [3.075, 45.8277],
      [3.075, 45.8278],
      [3.0749, 45.8277],
    ],
  ],
};
const AUCUN_CONTOUR = { type: "FeatureCollection", features: [] };
const CONTOUR_DESSINE = { type: "Feature", geometry: CONTOUR, properties: {} };

function fausseCarte() {
  const setData = vi.fn();
  let sourceAjoutee = false;
  const carte = {
    getSource: vi.fn(() => (sourceAjoutee ? { setData } : undefined)),
    addSource: vi.fn(() => {
      sourceAjoutee = true;
    }),
    addLayer: vi.fn(),
    getLayer: vi.fn(() => ({})),
  };
  return { carte, setData, map: carte as unknown as maplibregl.Map };
}

describe("useRgaParcelle", () => {
  beforeEach(() => {
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("ajoute la couche du contour sous les bâtiments", () => {
    const { carte, map } = fausseCarte();

    renderHook(() => useRgaParcelle({ map, contour: CONTOUR, visible: true }));

    expect(carte.addSource).toHaveBeenCalledWith(SOURCE_IDS.parcelle, { type: "geojson", data: CONTOUR_DESSINE });
    expect(carte.addLayer).toHaveBeenCalledWith(
      expect.objectContaining({ id: LAYER_IDS.contourParcelle, type: "line", source: SOURCE_IDS.parcelle }),
      LAYER_IDS.rnbFormes
    );
  });

  it.each([
    ["le contour est masqué", { contour: CONTOUR, visible: false }],
    ["le bâtiment n'a pas de parcelle", { contour: null, visible: true }],
  ])("vide la couche quand %s", (_cas, suite) => {
    const { carte, setData, map } = fausseCarte();
    const { rerender } = renderHook((props) => useRgaParcelle({ map, ...props }), {
      initialProps: { contour: CONTOUR as GeometrieParcelle | null, visible: true },
    });

    rerender(suite);

    expect(setData).toHaveBeenLastCalledWith(AUCUN_CONTOUR);
    expect(carte.addLayer).toHaveBeenCalledTimes(1);
  });

  it("redessine le contour quand on le réaffiche", () => {
    const { setData, map } = fausseCarte();
    const { rerender } = renderHook(({ visible }) => useRgaParcelle({ map, contour: CONTOUR, visible }), {
      initialProps: { visible: false },
    });

    rerender({ visible: true });

    expect(setData).toHaveBeenLastCalledWith(CONTOUR_DESSINE);
  });

  it("ne fait rien tant que la carte n'est pas prête", () => {
    expect(() => renderHook(() => useRgaParcelle({ map: null, contour: CONTOUR, visible: true }))).not.toThrow();
  });

  // Le contour est une aide de lecture : une carte qui a perdu son contexte ne doit pas emporter la page.
  it("n'emporte pas la carte si la couche ne peut pas être ajoutée", () => {
    const { carte, map } = fausseCarte();
    carte.addSource.mockImplementation(() => {
      throw new Error("contexte perdu");
    });

    expect(() => renderHook(() => useRgaParcelle({ map, contour: CONTOUR, visible: true }))).not.toThrow();
    expect(console.error).toHaveBeenCalled();
  });
});
