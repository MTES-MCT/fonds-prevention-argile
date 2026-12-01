import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";

import RetourExperiencePuyDeDomePage from "./page";

describe("article de retour d'expérience du Puy-de-Dôme", () => {
  it("situe l'article sous le kit de communication", () => {
    render(<RetourExperiencePuyDeDomePage />);

    expect(screen.getByRole("heading", { level: 1, name: /Puy-de-Dôme : des réunions publiques/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Kit de communication" })).toHaveAttribute("href", "/kit-de-communication");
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
