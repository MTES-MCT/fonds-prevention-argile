import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";

import KitDeCommunicationPage from "./page";
import content from "./content/content.json";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

// getByText ramène les espaces insécables du contenu à des espaces simples.
const sansInsecable = (texte: string) => texte.replace(/\u00a0/g, " ");

describe("page d'accueil du kit de communication des collectivités", () => {
  it("annonce le kit et ses quatre contenus", () => {
    render(<KitDeCommunicationPage />);

    expect(screen.getByRole("heading", { level: 1, name: content.hero.title })).toBeInTheDocument();

    for (const item of content.contenu_kit.items) {
      expect(screen.getByRole("heading", { level: 3, name: item.title })).toBeInTheDocument();
    }
  });

  it("mène au kit par ses deux boutons et propose le choix du territoire en haut et en bas de page", () => {
    render(<KitDeCommunicationPage />);

    const liens = screen.getAllByRole("link", { name: "Accéder au kit" });

    expect(liens).toHaveLength(2);
    for (const lien of liens) {
      expect(lien).toHaveAttribute("href", "/kit-de-communication/territoire");
    }
    expect(screen.getByRole("combobox", { name: content.hero.territoire_label })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: content.acces_final.territoire_label })).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Accéder au kit" })).toHaveLength(2);
  });

  it("renvoie vers l'article du Puy-de-Dôme par une carte cliquable, étiquetée d'un badge rose", () => {
    render(<KitDeCommunicationPage />);

    const titre = screen.getByRole("heading", { level: 3, name: content.retour_experience.card_title });

    expect(within(titre).getByRole("link")).toHaveAttribute(
      "href",
      "/kit-de-communication/retour-experience/puy-de-dome"
    );
    expect(titre.closest(".fr-card")).toHaveClass("fr-enlarge-link", "fr-card--horizontal-tier");
    expect(screen.getByText(content.retour_experience.tag)).toHaveClass("fr-badge", "fr-badge--purple-glycine");
    expect(screen.getByText(content.retour_experience.cta_label)).toHaveClass("fr-card__detail");
  });

  it("donne les trois chiffres clés et leur source", () => {
    render(<KitDeCommunicationPage />);

    for (const chiffre of content.pourquoi.chiffres) {
      expect(screen.getByText(sansInsecable(chiffre.valeur))).toBeInTheDocument();
      expect(screen.getByText(sansInsecable(chiffre.detail))).toBeInTheDocument();
    }
    expect(screen.getByText(sansInsecable(content.pourquoi.sources))).toBeInTheDocument();
  });

  it("ouvre l'inscription au webinaire dans une nouvelle fenêtre", () => {
    render(<KitDeCommunicationPage />);

    const bouton = screen.getByRole("link", { name: new RegExp(content.webinaire.cta_label) });

    expect(bouton).toHaveAttribute("target", "_blank");
    expect(bouton).toHaveAttribute("rel", "noopener noreferrer");
  });

  it("répond aux quatre questions fréquentes des collectivités", () => {
    render(<KitDeCommunicationPage />);

    for (const { question, answer } of content.faq.questions) {
      expect(screen.getByRole("button", { name: question })).toBeInTheDocument();
      expect(screen.getByText(sansInsecable(answer))).toBeInTheDocument();
    }
  });

  it("donne une adresse de contact", () => {
    render(<KitDeCommunicationPage />);

    expect(screen.getByRole("link", { name: content.faq.contact_email })).toHaveAttribute(
      "href",
      `mailto:${content.faq.contact_email}`
    );
  });
});
