import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import type { BuildingData } from "@/shared/services/bdnb";
import { BatimentSelectionne } from "./BatimentSelectionne";

const MENTION = /à cheval sur plusieurs zones/;

function batiment(surcharge: Partial<BuildingData>): BuildingData {
  return { adresse: "12 rue des Lilas 03400 Yzeure", aleaArgiles: "fort", ...surcharge } as BuildingData;
}

describe("BatimentSelectionne", () => {
  it("explique un aléa plus fort que la couleur de la carte sous le bâtiment", () => {
    render(<BatimentSelectionne batiment={batiment({ aleaReleveParParcelle: true })} adresseRecherchee="" />);

    expect(screen.getByText("ALÉA FORT")).toBeInTheDocument();
    expect(screen.getByText(MENTION)).toBeInTheDocument();
  });

  it("ne dit rien quand la parcelle tient dans une seule zone", () => {
    render(<BatimentSelectionne batiment={batiment({ aleaReleveParParcelle: false })} adresseRecherchee="" />);

    expect(screen.queryByText(MENTION)).not.toBeInTheDocument();
  });

  it("ne dit rien quand l'aléa n'a pas pu être déterminé", () => {
    render(
      <BatimentSelectionne
        batiment={batiment({ aleaArgiles: null, aleaIndetermine: true, aleaReleveParParcelle: true })}
        adresseRecherchee=""
      />
    );

    expect(screen.queryByText(MENTION)).not.toBeInTheDocument();
    expect(screen.queryByText("HORS ZONE")).not.toBeInTheDocument();
  });
});
