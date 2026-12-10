import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";

import contenuAccueil from "@/app/(main)/kit-de-communication/content/content.json";
import content from "@/app/(main)/kit-de-communication/territoire/content/content.json";

import { ChangerTerritoire } from "./ChangerTerritoire";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("../services/recherche-territoires.service", () => ({
  LONGUEUR_MIN_RECHERCHE: 2,
  prechargerTerritoires: vi.fn(),
  rechercherTerritoires: vi.fn(),
}));

describe("ChangerTerritoire", () => {
  it("présente dans la modale un champ sobre : libellé court, exemple de saisie, ni loupe ni liens d'exemples", () => {
    render(<ChangerTerritoire textes={content.entete} selecteur={contenuAccueil.selecteur} />);
    const { entete } = content;

    const modale = screen.getByRole("dialog", { hidden: true });
    expect(within(modale).getByRole("button", { name: entete.fermer, hidden: true })).toHaveAttribute(
      "aria-controls",
      modale.id
    );
    expect(within(modale).getByText(entete.modale_text)).toBeInTheDocument();

    const champ = within(modale).getByRole("combobox", { name: entete.modale_label, hidden: true });
    expect(champ).toHaveAttribute("placeholder", entete.territoire_placeholder);
    expect(champ.parentElement).not.toHaveClass("fr-icon-search-line");
    expect(
      within(modale).queryByText(contenuAccueil.selecteur.exemples_label, { exact: false })
    ).not.toBeInTheDocument();
    expect(
      within(modale).getByRole("button", { name: contenuAccueil.selecteur.cta, hidden: true })
    ).toBeInTheDocument();
  });
});
