import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import ComprendreLeRgaPage from "./page";

const active = vi.hoisted(() => vi.fn(() => true));
const notFound = vi.hoisted(() =>
  vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  })
);

vi.mock("@/features/vulnerabilite-rga/domain/value-objects/vulnerabilite-disponibilite", () => ({
  isVulnerabiliteRgaActive: active,
}));

vi.mock("next/navigation", () => ({ notFound }));

describe("page « Ma maison est-elle vulnérable au RGA ? »", () => {
  beforeEach(() => {
    active.mockReturnValue(true);
    notFound.mockClear();
  });

  it("reprend les trois temps de l'infographie", () => {
    render(<ComprendreLeRgaPage />);

    expect(
      screen.getByRole("heading", { level: 1, name: "Ma maison est-elle vulnérable au phénomène RGA ?" })
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: /^1\.\s*Le sol$/ })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: /^2\.\s*La maison$/ })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: /^3\.\s*L'environnement proche$/ })).toBeInTheDocument();
  });

  it("mène au simulateur de vulnérabilité par l'encart du haut de page et le bouton du bas", () => {
    render(<ComprendreLeRgaPage />);

    expect(screen.getByRole("link", { name: "c'est par ici" })).toHaveAttribute("href", "/vulnerabilite-rga");
    expect(screen.getByRole("link", { name: /Estimer la vulnérabilité de mon logement/ })).toHaveAttribute(
      "href",
      "/vulnerabilite-rga"
    );
  });

  it("renvoie vers le dossier de Géorisques, dans un nouvel onglet", () => {
    render(<ComprendreLeRgaPage />);

    const lien = screen.getByRole("link", { name: /Géorisques/ });

    expect(lien).toHaveAttribute(
      "href",
      expect.stringContaining("georisques.gouv.fr/consulter-les-dossiers-thematiques/retrait-gonflement-des-argiles")
    );
    expect(lien).toHaveAttribute("target", "_blank");
    expect(lien).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("repère chaque légende par le numéro posé sur l'image", () => {
    render(<ComprendreLeRgaPage />);

    const reperes = screen.getAllByRole("listitem").map((item) => item.textContent);

    expect(reperes).toHaveLength(9);
    expect(reperes[0]).toBe("1Quand l'argile sèche, elle peut se rétracter.");
    expect(reperes.at(-1)).toMatch(/^5Empêcher les racines/);
  });

  it("crédite l'illustratrice et rappelle que l'infographie ne remplace pas un diagnostic", () => {
    render(<ComprendreLeRgaPage />);

    expect(
      screen.getByText(/ne remplacent pas un diagnostic de vulnérabilité réalisé par un professionnel/)
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Fonds de prévention argile, un dispositif expérimental de l'État / Illustrations et graphisme : Oriane Lesaffre / Janvier 2027."
      )
    ).toBeInTheDocument();
  });

  it("répond 404 quand le simulateur de vulnérabilité est désactivé, comme en production", () => {
    active.mockReturnValue(false);

    expect(() => render(<ComprendreLeRgaPage />)).toThrow("NEXT_NOT_FOUND");
    expect(notFound).toHaveBeenCalled();
  });
});
