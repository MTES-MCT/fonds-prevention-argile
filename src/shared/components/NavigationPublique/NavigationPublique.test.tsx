import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { usePathname } from "next/navigation";

import contenuTravaux from "@/app/(main)/travaux-eligibles/content/common.json";
import { isVulnerabiliteRgaActive } from "@/features/vulnerabilite-rga/domain/value-objects/vulnerabilite-disponibilite";

import { NavigationPublique } from "./NavigationPublique";
import { PRESTATIONS_ELIGIBLES } from "./navigation-publique.config";

vi.mock("next/navigation", () => ({ usePathname: vi.fn() }));
vi.mock("@/features/vulnerabilite-rga/domain/value-objects/vulnerabilite-disponibilite", () => ({
  isVulnerabiliteRgaActive: vi.fn(),
}));
// Le module de la navigation backoffice, importé pour ses préfixes, charge des server actions.
vi.mock("@/features/backoffice/espace-agent/dossiers/actions", () => ({ getNombreDossiersAction: vi.fn() }));
vi.mock("@/features/auth/hooks", () => ({}));

function afficher(chemin: string, vulnerabiliteActive = true) {
  vi.mocked(usePathname).mockReturnValue(chemin);
  vi.mocked(isVulnerabiliteRgaActive).mockReturnValue(vulnerabiliteActive);
  return render(<NavigationPublique />);
}

describe("NavigationPublique", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("propose les quatre entrées de la maquette, reliées aux pages existantes", () => {
    afficher("/");

    const menu = within(screen.getByRole("navigation", { name: "Menu principal" }));

    expect(menu.getByRole("button", { name: "Prestations éligibles" })).toHaveAttribute("aria-expanded", "false");
    expect(menu.getByRole("link", { name: "Simulateur de vulnérabilité" })).toHaveAttribute(
      "href",
      "/vulnerabilite-rga"
    );
    expect(menu.getByRole("link", { name: "Trouver mon AMO" })).toHaveAttribute(
      "href",
      "/trouver-mon-conseiller-local"
    );
    expect(menu.getByRole("link", { name: "Collectivités" })).toHaveAttribute("href", "/kit-de-communication");
  });

  it("masque le simulateur de vulnérabilité là où il n'est pas en ligne", () => {
    afficher("/", false);

    expect(screen.queryByRole("link", { name: "Simulateur de vulnérabilité" })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Collectivités" })).toBeInTheDocument();
  });

  it("ne s'affiche pas dans le backoffice, qui a ses propres rangées", () => {
    for (const chemin of ["/administration", "/administration/agents", "/espace-agent/dossiers"]) {
      const { container, unmount } = afficher(chemin);
      expect(container).toBeEmptyDOMElement();
      unmount();
    }
  });

  it("marque l'entrée de la page courante, sous-pages comprises", () => {
    afficher("/kit-de-communication/retour-experience/puy-de-dome");

    expect(screen.getByRole("link", { name: "Collectivités" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Trouver mon AMO" })).not.toHaveAttribute("aria-current");
    expect(screen.getByRole("button", { name: "Prestations éligibles" })).not.toHaveAttribute("aria-current");
  });

  it("marque le sous-menu et la prestation ouverte", () => {
    const prestation = PRESTATIONS_ELIGIBLES[5];
    afficher(prestation.href);

    expect(screen.getByRole("button", { name: "Prestations éligibles" })).toHaveAttribute("aria-current", "true");
    // Le sous-menu est replié : ses liens ne sont pas exposés aux rôles tant que le DSFR ne l'ouvre pas.
    const courants = document.querySelectorAll('#menu-prestations [aria-current="page"]');
    expect(courants).toHaveLength(1);
    expect(courants[0]).toHaveTextContent(prestation.label);
  });

  it("liste toutes les prestations éligibles du site, et elles seules", () => {
    const pages = contenuTravaux.autres_travaux_section.travaux_tabs.flatMap((onglet) =>
      onglet.travaux.map((travail) => travail.pageUrl)
    );

    expect(PRESTATIONS_ELIGIBLES.map((lien) => lien.href).sort()).toEqual([...pages].sort());
  });
});
