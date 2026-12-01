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

  it("étiquette le retour d'expérience d'un badge rose, à la manière des cartes DSFR", () => {
    render(<KitDeCommunicationPage />);

    expect(screen.getByText(content.retour_experience.tag)).toHaveClass("fr-badge", "fr-badge--pink-tuile");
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
  it("n'affiche le bouton du webinaire et le lien de l'article que si leur adresse est renseignée", () => {
    render(<KitDeCommunicationPage />);

    const boutonWebinaire = screen.queryByRole("link", { name: new RegExp(content.webinaire.cta_label) });
    const carte = screen.getByRole("heading", { level: 3, name: content.retour_experience.card_title });
    const lienArticle = within(carte).queryByRole("link");

    expect(Boolean(boutonWebinaire)).toBe(content.webinaire.url !== "");
    expect(Boolean(lienArticle)).toBe(content.retour_experience.url !== "");
  });
});
