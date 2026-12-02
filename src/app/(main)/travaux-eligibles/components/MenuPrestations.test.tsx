import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";

import { CATEGORIES_PRESTATIONS } from "@/shared/components/NavigationPublique/navigation-publique.config";

import contentCommon from "../content/common.json";
import ReperageFuiteReseauxEaux from "../reperage-fuite-reseaux-eaux/page";
import MenuPrestations from "./MenuPrestations";

const ECRAN_ANTI_RACINES = "/travaux-eligibles/installation-ecran-anti-racine";

describe("MenuPrestations", () => {
  it("déplie la catégorie de la page affichée et marque son lien comme courant", () => {
    render(<MenuPrestations pageLink={ECRAN_ANTI_RACINES} />);

    const menu = screen.getByRole("navigation", { name: contentCommon.menu.label });
    expect(within(menu).getByRole("button", { name: "Gestion de la végétation" })).toHaveAttribute(
      "aria-expanded",
      "true"
    );
    expect(within(menu).getByRole("button", { name: "Gestion des eaux" })).toHaveAttribute("aria-expanded", "false");

    const courant = within(menu).getByRole("link", { name: "Écran anti-racines", hidden: true });
    expect(courant).toHaveAttribute("aria-current", "page");
    expect(courant).toHaveAttribute("href", ECRAN_ANTI_RACINES);
  });

  it("mène aux neuf prestations, une seule étant la page courante", () => {
    render(<MenuPrestations pageLink={ECRAN_ANTI_RACINES} />);

    const liens = screen.getAllByRole("link", { hidden: true });
    expect(liens).toHaveLength(9);
    expect(liens.filter((lien) => lien.hasAttribute("aria-current"))).toHaveLength(1);
  });

  it("range les prestations dans les mêmes catégories que les onglets « autres travaux »", () => {
    const onglets = contentCommon.autres_travaux_section.travaux_tabs.map((onglet) => ({
      label: onglet.title,
      pages: onglet.travaux.map((travail) => travail.pageUrl),
    }));
    const categories = CATEGORIES_PRESTATIONS.map(({ label, liens }) => ({
      label,
      pages: liens.map((lien) => lien.href),
    }));

    expect(categories).toEqual(onglets);
  });
});

describe("page d'une prestation", () => {
  it("affiche le menu des prestations et situe la page dans sa catégorie", () => {
    render(<ReperageFuiteReseauxEaux />);

    expect(screen.getByRole("navigation", { name: contentCommon.menu.label })).toBeInTheDocument();

    const filAriane = screen.getByRole("navigation", { name: "vous êtes ici :" });
    expect(
      within(filAriane).getByRole("link", { name: contentCommon.fil_ariane.prestations, hidden: true })
    ).toHaveAttribute("href", "/#travaux-eligibles");
    expect(within(filAriane).getByText("Gestion des eaux")).toBeInTheDocument();
  });
});
