import { existsSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import { KIT_ACCES_URL, urlOutilKit } from "@/features/kit-communication/domain/kit-routes";

import RetourExperiencePuyDeDomePage from "./page";

describe("article de retour d'expérience du Puy-de-Dôme", () => {
  it("situe l'article sous le kit de communication", () => {
    render(<RetourExperiencePuyDeDomePage />);

    expect(screen.getByRole("heading", { level: 1, name: /Puy-de-Dôme : des réunions publiques/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Collectivités" })).toHaveAttribute("href", "/kit-de-communication");
  });

  it("renvoie pour les modèles à la fiche de la réunion publique, dans un nouvel onglet, pas à l'accueil du kit", () => {
    render(<RetourExperiencePuyDeDomePage />);

    const modeles = screen.getByRole("link", { name: "Voir les modèles" });
    expect(modeles).toHaveAttribute("href", urlOutilKit("reunion"));
    expect(modeles).toHaveAttribute("target", "_blank");
    expect(urlOutilKit("reunion")).not.toBe(KIT_ACCES_URL);
  });

  it("montre le flyer d'inscription, déposé et décrit pour qui ne voit pas l'image", () => {
    render(<RetourExperiencePuyDeDomePage />);

    const flyer = screen.getByRole("img", { name: /^Flyer « Sécheresse, sols argileux/ });
    const fichier = decodeURIComponent(/url=([^&]+)/.exec(flyer.getAttribute("src") ?? "")?.[1] ?? "");

    expect(fichier).toBe("/images/kit-de-communication/flyer-reunion-publique.jpg");
    expect(existsSync(resolve(process.cwd(), `public${fichier}`))).toBe(true);
    expect(flyer.className).not.toContain("fr-responsive-img");
  });

  it("mène par son sommaire à chacune des trois parties", () => {
    const { container } = render(<RetourExperiencePuyDeDomePage />);

    const liens = screen.getAllByRole("link").filter((lien) => lien.classList.contains("fr-summary__link"));

    expect(liens).toHaveLength(3);
    for (const lien of liens) {
      const cible = container.querySelector(lien.getAttribute("href") ?? "");
      expect(cible).toHaveTextContent(lien.textContent ?? "");
    }
  });
});
