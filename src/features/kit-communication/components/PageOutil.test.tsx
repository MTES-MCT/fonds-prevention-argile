import { describe, expect, it, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";

import { CONTENUS_OUTILS } from "@/app/(main)/kit-de-communication/outils/content";
import content from "@/app/(main)/kit-de-communication/territoire/content/content.json";

import { urlOutilKit } from "../domain/kit-routes";
import type { StructureLocale } from "../domain/structure-locale";
import type { TerritoireKit } from "../domain/territoire";
import { PageOutil } from "./PageOutil";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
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
  horaires: null,
  zone: null,
};
const CHATEAUROUX: TerritoireKit = { type: "commune", nom: "Châteauroux", code: "36044", codesDepartement: ["36"] };
const contenu = CONTENUS_OUTILS.panneaupocket;
const message = (id: string) => document.getElementById(`message-${id}`) as HTMLElement;

describe("PageOutil", () => {
  it("présente l'outil d'un territoire : menu, fil d'Ariane, messages complétés et bouton de copie", () => {
    render(
      <PageOutil outil="panneaupocket" contenu={contenu} territoire={CHATEAUROUX} etat="pilote" structures={[ADIL]} />
    );

    expect(screen.getByRole("heading", { level: 1, name: "PanneauPocket et IntraMuros" })).toBeInTheDocument();
    expect(screen.getByText("Châteauroux (36)")).toBeInTheDocument();

    const menu = screen.getByRole("navigation", { name: content.page_outil.menu_title });
    expect(within(menu).getByRole("link", { name: "PanneauPocket et IntraMuros", hidden: true })).toHaveAttribute(
      "aria-current",
      "page"
    );
    expect(within(menu).getByRole("button", { name: "Messages à publier" })).toHaveAttribute("aria-expanded", "true");

    const filAriane = screen.getByRole("navigation", { name: "vous êtes ici :" });
    expect(within(filAriane).getByRole("link", { name: "Châteauroux", hidden: true })).toHaveAttribute(
      "href",
      "/kit-de-communication/territoire/chateauroux-36044"
    );
    expect(within(filAriane).getByRole("link", { name: "Messages à publier", hidden: true })).toHaveAttribute(
      "href",
      "/kit-de-communication/territoire/chateauroux-36044#outils"
    );

    expect(screen.getAllByRole("heading", { level: 2 }).map((titre) => titre.textContent)).toEqual(
      expect.arrayContaining(contenu.messages.map(({ title }) => title))
    );
    expect(screen.getAllByRole("button", { name: content.commencer.copier })).toHaveLength(contenu.messages.length);

    expect(message("temoignage")).toHaveTextContent("[Prénom], habitante de [commune]");
    // La consigne s'adresse à la collectivité : elle reste hors du message copié.
    expect(
      screen.getByText("Prévoyez l'accord écrit de la personne pour la citation et le prénom.")
    ).toBeInTheDocument();
    expect(message("temoignage")).not.toHaveTextContent("accord écrit");
    // Rien n'y vient du territoire : seul le surlignage « à compléter » est annoncé.
    expect(screen.queryByText(content.commencer.legende_complete)).not.toBeInTheDocument();
    expect(screen.getByText(content.commencer.legende_a_completer)).toBeInTheDocument();
  });

  it("laisse tout à compléter sans territoire, et propose d'en choisir un", () => {
    render(<PageOutil outil="panneaupocket" contenu={contenu} territoire={null} etat="generique" />);

    expect(screen.getByRole("button", { name: content.page_outil.personnaliser })).toBeInTheDocument();
    expect(screen.queryByText(content.entete.badge_pilote)).not.toBeInTheDocument();
    expect(message("temoignage")).toHaveTextContent("[Citation de la propriétaire suite au diagnostic]");
    expect(screen.queryByText(content.commencer.legende_complete)).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: content.page_outil.aide.email })).toHaveAttribute(
      "href",
      `mailto:${content.page_outil.aide.email}`
    );
  });

  it("renvoie depuis le bulletin vers les outils qui le complètent", () => {
    render(
      <PageOutil
        outil="bulletin"
        contenu={CONTENUS_OUTILS.bulletin}
        territoire={CHATEAUROUX}
        etat="pilote"
        structures={[ADIL]}
      />
    );

    expect(message("article")).toHaveTextContent("votre conseiller local de Adil 36 qui répondra à vos questions");
    expect(message("article")).toHaveTextContent("📞 02 00 00 00 00");
    // Le titre de l'article et le QR code sont dans le message, pour partir avec la copie.
    expect(within(message("article")).getByText(/^Votre maison est-elle vulnérable/)).toHaveAttribute(
      "data-copie",
      "h2"
    );
    expect(within(message("article")).getByRole("img", { name: /QR code/ })).toHaveAttribute(
      "src",
      "/images/kit-de-communication/qr-code-site.png"
    );
    expect(within(message("article")).getByText("trois facteurs").tagName).toBe("STRONG");

    expect(screen.getByRole("heading", { level: 2, name: "Pour aller plus loin" })).toBeInTheDocument();
    // Le QR code a sa page ; les visuels, pas encore livrés, mènent à leur fiche Notion.
    const renvois = screen.getByRole("heading", { name: "Pour aller plus loin" }).nextElementSibling as HTMLElement;
    expect(within(renvois).getByRole("link", { name: "QR code" })).toHaveAttribute(
      "href",
      "/kit-de-communication/territoire/chateauroux-36044/outils/qrcode"
    );
    expect(within(renvois).getByRole("link", { name: "Visuels" })).toHaveAttribute("href", urlOutilKit("visuels"));
  });

  it("garde à compléter le prénom et la signature d'une campagne e-mail", () => {
    render(
      <PageOutil
        outil="campagne"
        contenu={CONTENUS_OUTILS.campagne}
        territoire={CHATEAUROUX}
        etat="pilote"
        structures={[ADIL]}
      />
    );

    expect(message("version-a")).toHaveTextContent("Bonjour [Prénom],");
    expect(message("version-a")).toHaveTextContent("à titre expérimental dans l'Indre,");
    expect(message("version-b")).toHaveTextContent("Adil 36 répond à vos questions");
    expect(message("version-b")).toHaveTextContent("[Signature]");
  });

  it("rend le contenu rédactionnel d'un outil : titres, citations, tableau et liens", () => {
    render(<PageOutil outil="langage" contenu={CONTENUS_OUTILS.langage} territoire={CHATEAUROUX} etat="pilote" />);

    expect(
      screen.getByRole("heading", { level: 2, name: "Vulgariser pour que les gens comprennent" })
    ).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Terme accessible" })).toBeInTheDocument();
    expect(screen.getByRole("cell", { name: "Aléa argile fort" })).toBeInTheDocument();
    const plusieursTermes = screen.getByRole("cell", { name: /Fissures liées aux sécheresses/ });
    expect(plusieursTermes).toHaveClass("fr-cell--multiline");
    expect(plusieursTermes.querySelector("br")).not.toBeNull();
    expect(screen.getByText(/une petite fissure dans la cuisine/).closest("blockquote")).not.toBeNull();
    expect(screen.getByRole("link", { name: "Lire les témoignages de ménages accompagnés" })).toHaveAttribute(
      "href",
      "/kit-de-communication/territoire/chateauroux-36044/outils/temoignages"
    );
    expect(screen.getByRole("link", { name: /Lire l'article paru dans La Montagne/ })).toHaveAttribute(
      "target",
      "_blank"
    );
    // Sans message à copier, aucune légende de surlignage.
    expect(screen.queryByText(content.commencer.legende_a_completer)).not.toBeInTheDocument();
  });

  it("ne propose sur un territoire que la bannière de son département", () => {
    const { unmount } = render(
      <PageOutil outil="banniere" contenu={CONTENUS_OUTILS.banniere} territoire={CHATEAUROUX} etat="pilote" />
    );
    expect(screen.getByRole("link", { name: /Indre \(36\)/ })).toHaveAttribute(
      "href",
      expect.stringContaining("canva")
    );
    expect(screen.queryByRole("link", { name: /Allier \(03\)/ })).not.toBeInTheDocument();
    unmount();

    render(<PageOutil outil="banniere" contenu={CONTENUS_OUTILS.banniere} territoire={null} etat="generique" />);
    expect(screen.getByRole("link", { name: /Allier \(03\)/ })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Tarn-et-Garonne \(82\)/ })).toBeInTheDocument();
  });

  it("pose l'affiche du territoire sur la page Affiche", () => {
    render(
      <PageOutil
        outil="affiche"
        contenu={CONTENUS_OUTILS.affiche}
        territoire={CHATEAUROUX}
        etat="pilote"
        structures={[ADIL]}
      />
    );

    expect(screen.getByRole("heading", { name: content.commencer.affiche.title_personnalisee })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: content.commencer.affiche.telecharger })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Ouvrir le modèle sur Canva/ })).toHaveAttribute("target", "_blank");
  });

  it("remplit le nom de la commune dans les textes à placer autour du simulateur", () => {
    render(
      <PageOutil
        outil="integrer"
        contenu={CONTENUS_OUTILS.integrer}
        territoire={CHATEAUROUX}
        etat="pilote"
        structures={[ADIL]}
      />
    );

    expect(message("avant")).toHaveTextContent("Vous habitez Châteauroux et vous vous demandez");
    expect(message("apres")).toHaveTextContent("Adil 36 accompagne gratuitement les habitants");
    expect(screen.getByRole("link", { name: /Intégrer le simulateur sur votre site/ })).toHaveAttribute(
      "href",
      "/documentation/integration-iframe"
    );
  });

  it("ne rend rien pour un outil absent du catalogue", () => {
    const { container } = render(<PageOutil outil="inconnu" contenu={contenu} territoire={null} etat="generique" />);
    expect(container).toBeEmptyDOMElement();
  });
});
