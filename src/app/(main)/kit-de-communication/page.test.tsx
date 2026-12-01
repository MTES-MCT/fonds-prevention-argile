import { describe, expect, it } from "vitest";
import { render, screen, within } from "@testing-library/react";

import KitDeCommunicationPage from "./page";
import content from "./content/content.json";

describe("page d'accueil du kit de communication des collectivités", () => {
  it("annonce le kit et ses quatre contenus", () => {
    render(<KitDeCommunicationPage />);

    expect(
      screen.getByRole("heading", { level: 1, name: /Informez vos habitants sur le risque argile/ })
    ).toBeInTheDocument();

    for (const item of content.contenu_kit.items) {
      expect(screen.getByRole("heading", { level: 3, name: item.title })).toBeInTheDocument();
    }
  });

  it("mène au kit par ses deux boutons et propose le choix du territoire en haut et en bas de page", () => {
    render(<KitDeCommunicationPage />);

    const liens = screen.getAllByRole("link", { name: "Accéder au kit" });

    expect(liens).toHaveLength(2);
    for (const lien of liens) {
      expect(lien).toHaveAttribute("href", "/kit");
    }
    expect(screen.getByLabelText(content.hero.territoire_label)).toBeInTheDocument();
    expect(screen.getByLabelText(content.acces_final.territoire_label)).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Accéder au kit" })).toHaveLength(2);
  });

  it("présente le retour d'expérience dans une carte cliquable, étiquetée d'un badge rose", () => {
    render(<KitDeCommunicationPage />);

    const titre = screen.getByRole("heading", { level: 3, name: content.retour_experience.card_title });

    expect(within(titre).getByRole("link")).toHaveAttribute("href", content.retour_experience.url);
    expect(titre.closest(".fr-card")).toHaveClass("fr-enlarge-link", "fr-card--horizontal");
    expect(screen.getByText(content.retour_experience.tag)).toHaveClass("fr-badge", "fr-badge--purple-glycine");
    expect(screen.getByText(content.retour_experience.cta_label)).toHaveClass("fr-card__detail");
  });

  it("répond aux quatre questions fréquentes des collectivités", () => {
    render(<KitDeCommunicationPage />);

    for (const { question, answer } of content.faq.questions) {
      expect(screen.getByRole("button", { name: question })).toBeInTheDocument();
      expect(screen.getByText(answer)).toBeInTheDocument();
    }
  });

  it("donne une adresse de contact", () => {
    render(<KitDeCommunicationPage />);

    expect(screen.getByRole("link", { name: content.faq.contact_email })).toHaveAttribute(
      "href",
      `mailto:${content.faq.contact_email}`
    );
  });

  // Une adresse vide dans le contenu ne doit jamais produire de lien mort.
  it("n'affiche le bouton du webinaire que si son adresse est renseignée", () => {
    render(<KitDeCommunicationPage />);

    const boutonWebinaire = screen.queryByRole("link", { name: new RegExp(content.webinaire.cta_label) });

    expect(Boolean(boutonWebinaire)).toBe(content.webinaire.url !== "");
  });
});
