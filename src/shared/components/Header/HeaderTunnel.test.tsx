import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";

import { HeaderTunnel } from "./HeaderTunnel";

vi.mock("next/navigation", () => ({ usePathname: () => "/simulateur" }));

describe("HeaderTunnel", () => {
  it("porte le menu principal du site, ouvert sur mobile par le bouton de menu", () => {
    render(<HeaderTunnel />);

    const bouton = screen.getByRole("button", { name: "Menu" });
    const menu = document.getElementById(bouton.getAttribute("aria-controls") ?? "");

    expect(menu).toHaveClass("fr-header__menu", "fr-modal");
    expect(within(menu as HTMLElement).getByRole("navigation", { name: "Menu principal" })).toBeInTheDocument();
  });

  it("ne propose ni connexion ni compte, seulement l'aide", () => {
    render(<HeaderTunnel />);

    expect(screen.getByRole("link", { name: "Besoin d'aide ?" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /ProConnect|Connexion/ })).not.toBeInTheDocument();
    expect(document.querySelector(".fr-header__tools-links")).toBeNull();
  });
});
