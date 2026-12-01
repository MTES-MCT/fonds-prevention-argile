import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";

import content from "@/app/(main)/kit-de-communication/territoire/content/content.json";

import type { TerritoireKit } from "../domain/territoire";
import { PageKit } from "./PageKit";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("../services/recherche-territoires.service", () => ({
  LONGUEUR_MIN_RECHERCHE: 2,
  prechargerTerritoires: vi.fn(),
  rechercherTerritoires: vi.fn(),
}));

const CHATEAUROUX: TerritoireKit = { type: "commune", nom: "Châteauroux", code: "36044", codesDepartement: ["36"] };
const BLOIS: TerritoireKit = { type: "commune", nom: "Blois", code: "41018", codesDepartement: ["41"] };

// Les espaces insécables du contenu deviennent des espaces simples dans les requêtes par texte.
const sansInsecable = (texte: string) => texte.replace(/ /g, " ");
const reponseAide = (etat: string) => {
  const blocs: { text?: string; pour?: string[] }[] = content.faq.questions[4].blocs;
  return blocs.find((bloc) => bloc.pour?.includes(etat))?.text ?? "";
};

describe("PageKit", () => {
  it("demande le territoire sur le kit générique, sans badge ni alerte", () => {
    render(<PageKit territoire={null} etat="generique" />);

    expect(screen.getByRole("heading", { level: 1, name: content.entete.title })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: content.entete.territoire_label })).toBeInTheDocument();
    expect(screen.queryByText(content.entete.badge_pilote)).not.toBeInTheDocument();
    expect(screen.queryByText(content.entete.badge_hors)).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: content.commencer.affiche.title_generique })).toBeInTheDocument();
  });

  it("nomme le territoire d'un département pilote et propose d'en changer", () => {
    render(<PageKit territoire={CHATEAUROUX} etat="pilote" />);

    expect(screen.getByText("Châteauroux (36)")).toBeInTheDocument();
    expect(screen.getByText(content.entete.badge_pilote)).toHaveClass("fr-badge--success");
    expect(screen.getByRole("button", { name: content.entete.changer })).toHaveAttribute(
      "aria-controls",
      "modale-territoire"
    );
    expect(screen.queryByText(content.entete.alerte_hors.title)).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: content.commencer.affiche.title_personnalisee })).toBeInTheDocument();
    expect(screen.getByText(sansInsecable(reponseAide("pilote")))).toBeInTheDocument();
  });

  it("prévient un territoire hors expérimentation et retire ce qui annonce une aide", () => {
    render(<PageKit territoire={BLOIS} etat="hors" />);

    expect(screen.getByText(content.entete.badge_hors)).toHaveClass("fr-badge--info");
    expect(screen.getByRole("heading", { name: content.entete.alerte_hors.title })).toBeInTheDocument();
    expect(screen.queryByText(content.commencer.affiche.aide)).not.toBeInTheDocument();
    expect(screen.getByText(new RegExp(sansInsecable(content.commencer.affiche.pied_hors)))).toBeInTheDocument();
    expect(screen.getByText(sansInsecable(reponseAide("hors")))).toBeInTheDocument();
    expect(screen.queryByText(sansInsecable(reponseAide("pilote")))).not.toBeInTheDocument();
  });

  it("propose un message par canal, avec ses champs à compléter surlignés", () => {
    render(<PageKit territoire={null} etat="generique" />);

    const onglets = screen.getAllByRole("tab", { hidden: true });
    expect(onglets.map((onglet) => onglet.textContent)).toEqual(content.commencer.canaux.map((canal) => canal.onglet));

    const message = document.getElementById("message-panneaupocket") as HTMLElement;
    expect(within(message).getAllByText("[numéro]")[0].className).toContain("--background-contrast-warning");
    expect(screen.getAllByRole("button", { name: content.commencer.copier, hidden: true })).toHaveLength(3);
  });

  it("liste les 18 outils du kit, en quatre catégories", () => {
    render(<PageKit territoire={null} etat="generique" />);

    const outils = content.outils.categories.flatMap((categorie) => categorie.outils);
    expect(outils).toHaveLength(18);
    for (const categorie of content.outils.categories) {
      expect(screen.getByRole("heading", { level: 3, name: categorie.title })).toBeInTheDocument();
    }
    for (const outil of outils) {
      expect(screen.getByRole("heading", { level: 4, name: outil.title })).toBeInTheDocument();
    }
  });
});
