import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { TelechargerAffiche } from "./TelechargerAffiche";

const genererAffichePdf = vi.hoisted(() => vi.fn());
vi.mock("./affiche-pdf/generer-affiche-pdf", () => ({ genererAffichePdf }));

const LIBELLES = {
  telecharger: "Télécharger l'affiche A4 (PDF)",
  preparation: "Préparation du PDF…",
  erreur: "L'affiche n'a pas pu être préparée.",
  sansBandeau: "Télécharger l'affiche sans ces coordonnées (PDF)",
};
const PDF = "/documents/kit-de-communication/affiches/affiche-generique.pdf";
const BANDEAU = {
  titre: "Votre conseiller local : Adil 36",
  contact: "Tél : 02 00 00 00 00",
  logo: { url: "/logos/adil.png", largeur: 244, hauteur: 244 },
};

function rendre() {
  render(
    <TelechargerAffiche
      pdfSansBandeau={PDF}
      fond="/images/fond.jpg"
      bandeau={BANDEAU}
      nomFichier="affiche-chateauroux-36044.pdf"
      titrePdf="Affiche"
      libelles={LIBELLES}
    />
  );
  return screen.getByRole("link", { name: LIBELLES.telecharger });
}

describe("TelechargerAffiche", () => {
  const telechargements: string[] = [];

  beforeEach(() => {
    telechargements.length = 0;
    genererAffichePdf.mockReset();
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: () => "blob:affiche", revokeObjectURL: vi.fn() }));
    // Seul le lien créé pour le blob passe par click() : le clic de l'utilisateur est un évènement.
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      telechargements.push(this.download);
    });
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("mène au PDF déposé tant que le script n'a pas pris la main", () => {
    const lien = rendre();

    expect(lien).toHaveAttribute("href", PDF);
    expect(lien).toHaveAttribute("download", "affiche-chateauroux-36044.pdf");
  });

  it("compose l'affiche avec le bandeau du territoire et la télécharge sous le nom du territoire", async () => {
    genererAffichePdf.mockResolvedValue(new Blob(["%PDF"], { type: "application/pdf" }));

    await userEvent.click(rendre());

    await waitFor(() => expect(telechargements).toEqual(["affiche-chateauroux-36044.pdf"]));
    expect(genererAffichePdf).toHaveBeenCalledWith({
      fond: `${window.location.origin}/images/fond.jpg`,
      bandeau: { ...BANDEAU, logo: { ...BANDEAU.logo, url: `${window.location.origin}/logos/adil.png` } },
      titre: "Affiche",
    });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("propose l'affiche sans bandeau quand la composition échoue", async () => {
    genererAffichePdf.mockRejectedValue(new Error("image illisible"));

    await userEvent.click(rendre());

    const alerte = await screen.findByRole("alert");
    expect(alerte).toHaveTextContent(LIBELLES.erreur);
    expect(screen.getByRole("link", { name: LIBELLES.sansBandeau })).toHaveAttribute("href", PDF);
    expect(telechargements).toEqual([]);
  });
});
