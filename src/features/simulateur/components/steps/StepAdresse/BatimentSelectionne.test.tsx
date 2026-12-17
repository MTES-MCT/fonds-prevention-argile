import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import type { BuildingData } from "@/shared/services/bdnb";
import { BatimentSelectionne } from "./BatimentSelectionne";

const MENTION = /Nous retenons la zone la plus exposée de la parcelle/;

function batiment(surcharge: Partial<BuildingData>): BuildingData {
  return { adresse: "12 rue des Lilas 03400 Yzeure", aleaArgiles: "fort", ...surcharge } as BuildingData;
}

describe("BatimentSelectionne", () => {
  it.each([
    [
      "en zone moyenne",
      "moyen",
      "Votre bâtiment est en zone d'aléa moyen, mais votre parcelle est en partie en zone d'aléa fort.",
    ],
    [
      "hors zone",
      null,
      "Votre bâtiment est hors zone d'exposition, mais votre parcelle est en partie en zone d'aléa fort.",
    ],
  ] as const)("nomme l'aléa du bâtiment (%s) et celui de la parcelle qui l'a relevé", (_cas, aleaAuPoint, phrase) => {
    render(
      <BatimentSelectionne batiment={batiment({ aleaReleveParParcelle: true, aleaAuPoint })} adresseRecherchee="" />
    );

    expect(screen.getByText("ALÉA FORT")).toBeInTheDocument();
    expect(screen.getByText(MENTION)).toHaveTextContent(phrase);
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
