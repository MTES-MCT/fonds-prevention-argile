import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

const selection = vi.hoisted(() => ({ useRgaBuildingSelection: vi.fn() }));
const parcelle = vi.hoisted(() => ({ useRgaParcelle: vi.fn() }));

vi.mock("maplibre-gl/dist/maplibre-gl.css", () => ({}));
vi.mock("../hooks/useRgaMap", () => ({
  useRgaMap: () => ({ mapRef: { current: null }, map: {}, isReady: true, webglIndisponible: false }),
}));
vi.mock("../hooks/useRgaMapMarker", () => ({ useRgaMapMarker: vi.fn() }));
vi.mock("../hooks/useRgaBuildingSelection", () => selection);
vi.mock("../hooks/useRgaParcelle", () => parcelle);

import { RgaMap } from "./RgaMap";

const CONTOUR = { type: "Polygon", coordinates: [] };
const CENTRE = { lat: 45.8277, lon: 3.0749 };

function selectionner(buildingData: object | null, isLoading = false) {
  selection.useRgaBuildingSelection.mockReturnValue({
    selectedBuilding: buildingData ? { rnbId: "rnb1", coordinates: CENTRE } : null,
    buildingData,
    isLoading,
    layersReady: true,
  });
}

function dernierContour() {
  return parcelle.useRgaParcelle.mock.lastCall?.[0];
}

describe("RgaMap, contour de la parcelle", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("dessine le contour et propose de le masquer, puis de le réafficher", () => {
    selectionner({ contourParcelle: CONTOUR });
    render(<RgaMap center={CENTRE} />);

    expect(dernierContour()).toMatchObject({ contour: CONTOUR, visible: true });

    fireEvent.click(screen.getByRole("button", { name: "Masquer la parcelle" }));
    expect(dernierContour()).toMatchObject({ contour: CONTOUR, visible: false });

    fireEvent.click(screen.getByRole("button", { name: "Afficher la parcelle" }));
    expect(dernierContour()).toMatchObject({ visible: true });
  });

  it.each([
    ["aucun bâtiment n'est sélectionné", null, false],
    ["le bâtiment n'a pas de parcelle", { contourParcelle: null }, false],
    ["un autre bâtiment est en cours de chargement", { contourParcelle: CONTOUR }, true],
  ])("ne propose rien quand %s", (_cas, buildingData, isLoading) => {
    selectionner(buildingData, isLoading);
    render(<RgaMap center={CENTRE} />);

    expect(screen.queryByRole("button")).toBeNull();
    expect(dernierContour()).toMatchObject({ contour: null });
  });
});
