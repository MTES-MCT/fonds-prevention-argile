import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";

import content from "@/app/(main)/kit-de-communication/territoire/content/content.json";

import { ROUTES } from "@/features/auth/domain/value-objects/configs/routes.config";
import { VULNERABILITE_RGA_URL } from "@/features/vulnerabilite-rga/domain/value-objects/vulnerabilite-routes";

import { urlOutilKit } from "../domain/kit-routes";
import type { StructureLocale } from "../domain/structure-locale";
import type { TerritoireKit } from "../domain/territoire";
import { PageKit } from "./PageKit";

const isVulnerabiliteRgaActive = vi.hoisted(() => vi.fn(() => true));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/features/vulnerabilite-rga/domain/value-objects/vulnerabilite-disponibilite", () => ({
  isVulnerabiliteRgaActive,
}));
vi.mock("./CarteRisque", () => ({ CarteRisque: () => <div data-testid="carte" /> }));
// Liste figée : les tests ne dépendent pas des affiches réellement livrées.
const affichesLivrees = vi.hoisted(
  (): Record<string, { poids: number; largeur: number; hauteur: number; poidsImpression?: number }> => ({
    "32": { poids: 4_112_173, largeur: 840, hauteur: 1188 },
  })
);
vi.mock("../data/affiches.json", () => ({ default: affichesLivrees }));
vi.mock("../services/recherche-territoires.service", () => ({
  LONGUEUR_MIN_RECHERCHE: 2,
  prechargerTerritoires: vi.fn(),
  rechercherTerritoires: vi.fn(),
}));

const ADIL: StructureLocale = {
  nom: "Adil 36",
  email: "rga@adil36.example",
  telephone: "02 00 00 00 00",
  adresse: "1 place de la Mairie",
  horaires: "Du lundi au vendredi : 9h - 12h30",
  zone: null,
};
const ALOHE: StructureLocale = { ...ADIL, nom: "Alohé", zone: "Pour la métropole de Nancy" };

const ligne = (decision: "reconnue" | "non_reconnue", dateDebut: string) => ({
  decision,
  codeNor: decision === "reconnue" ? "INTE0000000A" : null,
  dateDebut,
  dateFin: dateDebut,
  datePublicationJo: dateDebut,
  motif: decision === "reconnue" ? null : "Sécheresse non caractérisée",
});

const CHATEAUROUX: TerritoireKit = { type: "commune", nom: "Châteauroux", code: "36044", codesDepartement: ["36"] };
const AUCH: TerritoireKit = { type: "commune", nom: "Auch", code: "32013", codesDepartement: ["32"] };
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
    const champ = screen.getByRole("combobox", { name: content.entete.territoire_label });
    expect(champ).toHaveAttribute("placeholder", content.entete.territoire_placeholder);
    expect(champ.parentElement).not.toHaveClass("fr-icon-search-line");
    expect(screen.queryByText(content.entete.badge_pilote)).not.toBeInTheDocument();
    expect(screen.queryByText(content.entete.badge_hors)).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: content.commencer.affiche.title_generique })).toBeInTheDocument();
  });

  it("nomme le territoire d'un département pilote et propose d'en changer", () => {
    render(<PageKit territoire={CHATEAUROUX} etat="pilote" />);

    expect(screen.getByRole("heading", { level: 1, name: "Châteauroux (36)" })).toBeInTheDocument();
    expect(screen.getByText(content.entete.badge_pilote)).toHaveClass("fr-badge--success");
    expect(screen.getByRole("button", { name: content.entete.changer })).toHaveAttribute(
      "aria-controls",
      "modale-territoire"
    );
    expect(screen.queryByText(content.entete.alerte_hors.title)).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { name: content.commencer.affiche.title_personnalisee })).toBeInTheDocument();
    expect(screen.getByText(sansInsecable(reponseAide("pilote")))).toBeInTheDocument();
  });

  it("prévient un territoire hors expérimentation, en nommant son département", () => {
    render(<PageKit territoire={BLOIS} etat="hors" />);

    expect(screen.getByRole("heading", { level: 1, name: "Blois (41)" })).toBeInTheDocument();
    expect(screen.getByText(content.entete.badge_hors)).toHaveClass("fr-badge--info");
    expect(screen.getByRole("heading", { name: content.entete.alerte_hors.title })).toBeInTheDocument();
    expect(screen.getByText(/dont votre département \(Loir-et-Cher\) ne fait pas partie/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: content.entete.changer })).toBeInTheDocument();
  });

  it("oriente un territoire hors expérimentation vers le test de vulnérabilité", () => {
    render(<PageKit territoire={BLOIS} etat="hors" />);
    const { vulnerabilite, communiquer, affiche } = content.hors;

    expect(screen.getByRole("heading", { level: 2, name: vulnerabilite.title })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: new RegExp(vulnerabilite.cta) })).toHaveAttribute(
      "href",
      "/vulnerabilite-rga"
    );
    for (const point of vulnerabilite.exemple.points) {
      expect(screen.getByText(point.text)).toBeInTheDocument();
    }
    expect(screen.getAllByText("Point critique")).toHaveLength(2);

    // Un seul message, sans onglet, tourné vers le test et non vers les aides.
    expect(screen.queryByRole("tab")).not.toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: content.commencer.copier })).toHaveLength(1);
    expect(document.getElementById("message-vulnerabilite")).toHaveTextContent(affiche.url);
    expect(screen.getByRole("heading", { level: 2, name: communiquer.title })).toBeInTheDocument();
  });

  it("retire d'une page hors expérimentation ce qui annonce une aide, et le catalogue d'outils", () => {
    render(<PageKit territoire={BLOIS} etat="hors" />);

    expect(screen.queryByText(content.commencer.affiche.aide)).not.toBeInTheDocument();
    expect(screen.getByText(content.hors.affiche.accroche)).toBeInTheDocument();
    expect(screen.getByText(sansInsecable(reponseAide("hors")))).toBeInTheDocument();
    expect(screen.queryByText(sansInsecable(reponseAide("pilote")))).not.toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: content.outils.title })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: content.faq.tous_les_elements })).not.toBeInTheDocument();
  });

  it("pose le bouton de téléchargement de l'affiche, sans action pour l'instant", () => {
    render(<PageKit territoire={null} etat="generique" />);

    expect(screen.getByRole("button", { name: content.commencer.affiche.telecharger })).toHaveAttribute(
      "type",
      "button"
    );
    for (const retire of ["Imprimer une fiche mémo", "Télécharger tout le kit (.zip)"]) {
      expect(screen.queryByRole("button", { name: retire })).not.toBeInTheDocument();
    }
  });

  it("mène chaque lien d'outil à sa page si elle est livrée, sinon à sa fiche Notion", () => {
    render(<PageKit territoire={CHATEAUROUX} etat="pilote" />);

    const outils = content.outils.categories.flatMap((categorie) => categorie.outils);
    for (const outil of outils) {
      expect(screen.getByRole("link", { name: outil.title })).toHaveAttribute(
        "href",
        urlOutilKit(outil.id, CHATEAUROUX)
      );
    }
    expect(urlOutilKit("panneaupocket", CHATEAUROUX)).toBe(
      "/kit-de-communication/territoire/chateauroux-36044/outils/panneaupocket"
    );
    expect(urlOutilKit("affiche", CHATEAUROUX)).toMatch(/notion\.site\/Affiche-/);

    const tousLesMessages = screen.getAllByRole("link", { name: content.commencer.tous_les_messages, hidden: true });
    expect(tousLesMessages.map((lien) => lien.getAttribute("href"))).toEqual(
      content.commencer.canaux.map((canal) => urlOutilKit(canal.id, CHATEAUROUX))
    );
    expect(screen.getByRole("link", { name: content.faq.tous_les_elements })).toHaveAttribute(
      "href",
      urlOutilKit("langage", CHATEAUROUX)
    );
  });

  it("ne renvoie nulle part au test de vulnérabilité tant qu'il n'est pas en ligne", () => {
    isVulnerabiliteRgaActive.mockReturnValueOnce(false);
    const { container } = render(<PageKit territoire={BLOIS} etat="hors" />);

    expect(screen.getByRole("heading", { name: content.entete.alerte_hors.title })).toBeInTheDocument();
    expect(screen.getByText(new RegExp(content.entete.alerte_hors.informer))).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: content.hors.vulnerabilite.title })).not.toBeInTheDocument();
    expect(container.textContent).not.toMatch(/test de vulnérabilité|vulnerabilite-rga/);
    expect(screen.getAllByRole("button", { name: /\?$/, hidden: true })).toHaveLength(content.faq.questions.length);
  });

  it("complète les messages avec la structure locale quand elle est seule sur le territoire", () => {
    render(<PageKit territoire={CHATEAUROUX} etat="pilote" structures={[ADIL]} />);

    expect(screen.getByRole("heading", { level: 2, name: content.conseiller.title_un })).toBeInTheDocument();
    for (const lien of screen.getAllByRole("link", { name: ADIL.email as string })) {
      expect(lien).toHaveAttribute("href", `mailto:${ADIL.email}`);
    }
    expect(screen.getAllByText(ADIL.adresse as string).length).toBeGreaterThan(0);

    const message = document.getElementById("message-panneaupocket") as HTMLElement;
    expect(message).toHaveTextContent("Et Adil 36 répond à toutes vos questions");
    expect(message.innerHTML).toContain("📧 <span");
    for (const ligne of [
      "📧 rga@adil36.example",
      "📞 02 00 00 00 00",
      "📍 1 place de la Mairie",
      "🕘 Du lundi au vendredi : 9h - 12h30",
    ]) {
      expect(message).toHaveTextContent(ligne);
    }
    expect(message).not.toHaveTextContent("[numéro]");
    expect(within(message).getAllByText("Adil 36")[0].className).toContain("--background-contrast-info");
    expect(screen.getByText(content.commencer.legende_complete)).toBeInTheDocument();
    expect(screen.queryByText(content.commencer.legende_a_completer)).not.toBeInTheDocument();
  });

  it("donne dans la FAQ les coordonnées cliquables du conseiller, à la place du renvoi vers l'annuaire", () => {
    render(<PageKit territoire={CHATEAUROUX} etat="pilote" structures={[ADIL]} />);
    const reponse = (question: string) => {
      const bouton = screen.getByRole("button", { name: question, hidden: true });
      return document.getElementById(bouton.getAttribute("aria-controls") as string) as HTMLElement;
    };
    const quiRepond = reponse(content.faq.questions[5].question);

    expect(within(quiRepond).getByText(sansInsecable(content.faq.conseillers_intro))).toBeInTheDocument();
    expect(within(quiRepond).getByRole("link", { name: "02 00 00 00 00" })).toHaveAttribute("href", "tel:0200000000");
    expect(within(quiRepond).getByRole("link", { name: ADIL.email as string })).toHaveAttribute(
      "href",
      `mailto:${ADIL.email}`
    );
    expect(within(quiRepond).queryByRole("link", { name: "Trouver mon conseiller local" })).not.toBeInTheDocument();
  });

  it("renvoie de la FAQ vers les deux simulateurs, sans annoncer de délai pour la demande de la commune", () => {
    render(<PageKit territoire={CHATEAUROUX} etat="pilote" />);
    const faq = screen.getByRole("heading", { name: content.faq.title }).closest("section") as HTMLElement;

    expect(within(faq).getByRole("link", { name: "test de vulnérabilité" })).toHaveAttribute(
      "href",
      VULNERABILITE_RGA_URL
    );
    expect(within(faq).getByRole("link", { name: "simulateur d'éligibilité" })).toHaveAttribute(
      "href",
      ROUTES.simulateur
    );
    expect(within(faq).getByRole("link", { name: "Trouver mon conseiller local" })).toHaveAttribute(
      "href",
      ROUTES.conseillers
    );
    expect(faq.textContent).not.toMatch(/24 mois/);
  });

  it("présente les structures d'un territoire qui en a plusieurs, sans en choisir une pour les messages", () => {
    render(<PageKit territoire={CHATEAUROUX} etat="pilote" structures={[ADIL, ALOHE]} />);

    expect(screen.getByRole("heading", { level: 2, name: content.conseiller.title_plusieurs })).toBeInTheDocument();
    expect(screen.getByText("Pour la métropole de Nancy")).toBeInTheDocument();
    expect(document.getElementById("message-panneaupocket")).toHaveTextContent("[nom de la structure locale]");
    expect(screen.getByText(content.commencer.legende_a_completer)).toBeInTheDocument();
    expect(screen.queryByText(content.commencer.legende_complete)).not.toBeInTheDocument();
  });

  it("donne le lien de la page des habitants quand le site en publie une", () => {
    const url = "https://exemple.test/rga/commune/chateauroux-36044";
    const { rerender } = render(<PageKit territoire={CHATEAUROUX} etat="pilote" pageHabitants={url} />);

    expect(
      screen.getByRole("heading", { level: 2, name: "La page Châteauroux pour vos habitants existe déjà" })
    ).toBeInTheDocument();
    expect(document.getElementById("lien-page-habitants")).toHaveTextContent(url);
    expect(screen.getByRole("button", { name: content.page_habitants.copier })).toBeInTheDocument();
    const lien = screen.getByRole("link", { name: content.page_habitants.ouvrir });
    expect(lien).toHaveAttribute("href", url);
    expect(lien).toHaveAttribute("target", "_blank");

    rerender(<PageKit territoire={CHATEAUROUX} etat="pilote" />);
    expect(document.getElementById("lien-page-habitants")).not.toBeInTheDocument();
  });

  it("montre le risque du territoire quand le site a ses données, sur un territoire éligible seulement", () => {
    const risque = { centre: { lat: 46.8, lon: 1.69 }, echelle: "commune" as const, total: 0, historique: [] };
    const { rerender } = render(<PageKit territoire={CHATEAUROUX} etat="pilote" risque={risque} />);
    expect(screen.getByRole("heading", { level: 2, name: "Risque argile à Châteauroux" })).toBeInTheDocument();

    rerender(<PageKit territoire={CHATEAUROUX} etat="pilote" />);
    expect(screen.queryByRole("heading", { name: /Risque argile/ })).not.toBeInTheDocument();

    rerender(<PageKit territoire={BLOIS} etat="hors" risque={risque} />);
    expect(screen.queryByRole("heading", { name: /Risque argile/ })).not.toBeInTheDocument();
  });

  it("n'écrit que les coordonnées connues de la structure, et laisse le bloc à compléter sans elle", () => {
    const sansAdresse = { ...ADIL, adresse: null, horaires: null };
    const { rerender } = render(<PageKit territoire={CHATEAUROUX} etat="pilote" structures={[sansAdresse]} />);
    const message = () => document.getElementById("message-panneaupocket") as HTMLElement;

    expect(message()).toHaveTextContent("📞 02 00 00 00 00");
    expect(message()).not.toHaveTextContent("📍");
    expect(message()).not.toHaveTextContent("🕘");

    rerender(<PageKit territoire={CHATEAUROUX} etat="pilote" />);
    expect(message()).toHaveTextContent(sansInsecable(content.commencer.contact.generique));
  });

  it("montre l'aperçu de l'affiche livrée pour le département et mène à son PDF", () => {
    render(<PageKit territoire={AUCH} etat="pilote" />);
    const { affiche } = content.commencer;

    const lien = screen.getByRole("link", { name: affiche.telecharger });
    expect(lien).toHaveAttribute("href", "/documents/kit-de-communication/affiches/affiche-32.pdf");
    expect(lien).toHaveAttribute("download", "affiche-fonds-prevention-argile-32.pdf");
    expect(screen.getByText("PDF - 4,1 Mo")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Aperçu de l'affiche à imprimer (Gers)" })).toBeInTheDocument();
    expect(screen.queryByRole("img", { name: affiche.apercu_label })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: affiche.telecharger })).not.toBeInTheDocument();
  });

  it("propose l'affiche générique sur le kit générique et dans un département sans affiche propre", () => {
    affichesLivrees.generique = { poids: 5_633_499, largeur: 840, hauteur: 1188 };
    const { affiche } = content.commencer;

    try {
      const { unmount } = render(<PageKit territoire={null} etat="generique" />);
      const lien = screen.getByRole("link", { name: affiche.telecharger });
      expect(lien).toHaveAttribute("href", "/documents/kit-de-communication/affiches/affiche-generique.pdf");
      expect(lien).toHaveAttribute("download", "affiche-fonds-prevention-argile.pdf");
      expect(screen.getByRole("img", { name: affiche.apercu_pdf_generique_alt })).toBeInTheDocument();
      expect(screen.getByText("PDF - 5,6 Mo")).toBeInTheDocument();
      unmount();

      render(<PageKit territoire={CHATEAUROUX} etat="pilote" />);
      expect(screen.getByRole("heading", { name: affiche.title_generique })).toBeInTheDocument();
      expect(screen.getByRole("link", { name: affiche.telecharger })).toHaveAttribute(
        "href",
        "/documents/kit-de-communication/affiches/affiche-generique.pdf"
      );
      expect(screen.queryByRole("button", { name: affiche.telecharger })).not.toBeInTheDocument();
    } finally {
      delete affichesLivrees.generique;
    }
  });

  it("signe l'affiche générique du nom et des coordonnées de la structure retenue pour le territoire", () => {
    affichesLivrees.generique = { poids: 5_633_499, largeur: 840, hauteur: 1188, poidsImpression: 776_448 };
    const { affiche } = content.commencer;
    const apercu = () =>
      screen.getByRole("img", { name: affiche.apercu_pdf_generique_alt }).parentElement as HTMLElement;

    try {
      const { unmount } = render(<PageKit territoire={CHATEAUROUX} etat="pilote" structures={[ADIL]} />);
      expect(within(apercu()).getByText("Votre conseiller local : Adil 36")).toBeInTheDocument();
      expect(within(apercu()).getByText("Tél : 02 00 00 00 00 - rga@adil36.example")).toBeInTheDocument();
      expect(screen.getByRole("heading", { name: affiche.title_personnalisee })).toBeInTheDocument();
      expect(screen.getByRole("link", { name: affiche.telecharger })).toHaveAttribute(
        "download",
        "affiche-fonds-prevention-argile-chateauroux-36044.pdf"
      );
      expect(screen.getByText("PDF - 776 Ko")).toBeInTheDocument();
      expect(apercu().querySelector('img[alt=""]')).toBeNull();
      unmount();

      const logo = { url: "/images/kit-de-communication/logos/adil.png", largeur: 244, hauteur: 244 };
      const avecLogo = render(<PageKit territoire={CHATEAUROUX} etat="pilote" structures={[{ ...ADIL, logo }]} />);
      expect(apercu().querySelector('img[alt=""]')?.getAttribute("src")).toContain("logos%2Fadil.png");
      avecLogo.unmount();

      // Deux structures sur tout le département : l'une signe, la page continue de présenter les deux.
      const aDeux = render(<PageKit territoire={CHATEAUROUX} etat="pilote" structures={[ALOHE, ADIL]} />);
      expect(within(apercu()).getByText("Votre conseiller local : Adil 36")).toBeInTheDocument();
      expect(screen.getByRole("heading", { name: affiche.title_personnalisee })).toBeInTheDocument();
      expect(screen.getByRole("heading", { name: content.conseiller.title_plusieurs })).toBeInTheDocument();
      aDeux.unmount();

      const reparties = [ADIL, ALOHE].map((structure) => ({ ...structure, sectorisee: true }));
      render(<PageKit territoire={CHATEAUROUX} etat="pilote" structures={reparties} />);
      expect(within(apercu()).getByText(affiche.bandeau.neutre)).toBeInTheDocument();
      expect(within(apercu()).getByText(affiche.bandeau.site)).toBeInTheDocument();
      expect(screen.getByRole("heading", { name: affiche.title_generique })).toBeInTheDocument();
    } finally {
      delete affichesLivrees.generique;
    }
  });

  it("laisse l'affiche du département telle quelle, sans bandeau ajouté", () => {
    render(<PageKit territoire={AUCH} etat="pilote" structures={[ADIL]} />);

    const apercu = screen.getByRole("img", { name: "Aperçu de l'affiche à imprimer (Gers)" }).parentElement;
    expect(within(apercu as HTMLElement).queryByText(/Votre conseiller local/)).not.toBeInTheDocument();
  });

  it("laisse la maquette et le bouton sans action hors expérimentation, même avec une affiche générique", () => {
    affichesLivrees.generique = { poids: 5_633_499, largeur: 840, hauteur: 1188 };

    try {
      render(<PageKit territoire={BLOIS} etat="hors" />);
      expect(screen.getByRole("button", { name: content.commencer.affiche.telecharger })).toBeInTheDocument();
      expect(screen.queryByRole("link", { name: content.commencer.affiche.telecharger })).not.toBeInTheDocument();
    } finally {
      delete affichesLivrees.generique;
    }
  });

  it("garde l'aperçu de principe et le bouton sans action tant qu'aucune affiche n'est livrée", () => {
    render(<PageKit territoire={CHATEAUROUX} etat="pilote" />);
    const { affiche } = content.commencer;

    expect(screen.getByRole("img", { name: affiche.apercu_label })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: affiche.telecharger })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: affiche.telecharger })).not.toBeInTheDocument();
  });

  it("rappelle sur l'affiche les sécheresses classées de la commune, quand son historique est connu", () => {
    const risque = {
      centre: { lat: 46.8, lon: 1.69 },
      echelle: "commune" as const,
      total: 2,
      historique: [
        ligne("non_reconnue", "2022-07-01"),
        ligne("reconnue", "2019-07-01"),
        ligne("reconnue", "1989-05-01"),
      ],
    };
    const phrase = "À Châteauroux, 2 sécheresses ont été classées catastrophe naturelle depuis 1989.";
    const { rerender } = render(<PageKit territoire={CHATEAUROUX} etat="pilote" risque={risque} />);
    expect(screen.getByText(phrase)).toBeInTheDocument();

    rerender(<PageKit territoire={CHATEAUROUX} etat="pilote" />);
    expect(screen.queryByText(phrase)).not.toBeInTheDocument();
  });

  it("n'affiche pas de bloc conseiller sans structure connue", () => {
    render(<PageKit territoire={CHATEAUROUX} etat="pilote" />);

    expect(screen.queryByRole("heading", { name: content.conseiller.title_un })).not.toBeInTheDocument();
    expect(screen.getByText(content.commencer.legende_a_completer)).toBeInTheDocument();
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
