import { describe, expect, it } from "vitest";

import { adresseLocale, controlerApercu, controlerPoidsImage, extraireApercu, nomDePage } from "./apercu-partage";

const DESCRIPTION = "Chiffres clés du fonds de prévention argile depuis son lancement, mis à jour chaque heure.";

function page(balises: string): string {
  return `<html><head><title>Statistiques</title>${balises}</head><body></body></html>`;
}

const COMPLETE = `
  <link rel="canonical" href="https://exemple.fr/stats"/>
  <meta property="og:title" content="Statistiques | Fonds Prévention Argile"/>
  <meta property="og:description" content="${DESCRIPTION}"/>
  <meta property="og:url" content="https://exemple.fr/stats"/>
  <meta property="og:image" content="https://exemple.fr/og/defaut?v=1"/>
  <meta property="og:image:width" content="1200"/>
  <meta property="og:image:height" content="630"/>
  <meta property="og:image:alt" content="Fonds Prévention Argile"/>
  <meta property="og:type" content="website"/>
  <meta name="twitter:card" content="summary_large_image"/>
  <meta name="twitter:title" content="Statistiques | Fonds Prévention Argile"/>`;

const messages = (html: string, chemin = "/stats") =>
  controlerApercu(extraireApercu(html), chemin).map((alerte) => `${alerte.niveau} : ${alerte.message}`);

describe("extraireApercu", () => {
  it("lit les balises de partage d'une page", () => {
    expect(extraireApercu(page(COMPLETE))).toMatchObject({
      titre: "Statistiques | Fonds Prévention Argile",
      description: DESCRIPTION,
      image: "https://exemple.fr/og/defaut?v=1",
      imageLargeur: 1200,
      imageHauteur: 630,
      url: "https://exemple.fr/stats",
      canonique: "https://exemple.fr/stats",
      carteTwitter: "summary_large_image",
    });
  });

  it("retrouve des balises diffusées dans le corps de la page", () => {
    const html = `<html><head></head><body><div hidden>${COMPLETE}</div></body></html>`;
    expect(extraireApercu(html).titre).toBe("Statistiques | Fonds Prévention Argile");
  });

  it("rend null pour une balise absente ou vide", () => {
    const apercu = extraireApercu(page('<meta property="og:title" content=" "/>'));
    expect(apercu.titre).toBeNull();
    expect(apercu.image).toBeNull();
    expect(apercu.imageLargeur).toBeNull();
  });
});

describe("controlerApercu", () => {
  it("ne signale rien sur une page complète", () => {
    expect(messages(page(COMPLETE))).toEqual([]);
  });

  it("signale chaque élément manquant d'une page sans balises", () => {
    expect(messages(page(""))).toEqual([
      "erreur : Titre de partage absent (og:title)",
      "erreur : Description de partage absente (og:description)",
      "erreur : Image de partage absente (og:image)",
      "erreur : Adresse de partage absente (og:url)",
      "avertissement : Carte X absente ou réduite (twitter:card)",
    ]);
  });

  it("signale l'aperçu repris de l'accueil, défaut d'avant l'audit", () => {
    const heritee = COMPLETE.replace(
      'og:url" content="https://exemple.fr/stats"',
      'og:url" content="https://exemple.fr"'
    );
    expect(messages(page(heritee))).toEqual([
      "erreur : L'adresse de partage (og:url) et l'adresse canonique ne désignent pas la même page",
      "info : L'aperçu renvoie vers une autre page : /",
    ]);
  });

  it("signale des dimensions qui ne sont pas 1200 x 630", () => {
    const petite = COMPLETE.replace('content="1200"', 'content="729"').replace('content="630"', 'content="564"');
    expect(messages(page(petite))).toEqual(["avertissement : Dimensions annoncées 729 × 564, attendu 1200 × 630"]);
  });

  it("signale un titre trop long et une description trop courte", () => {
    const html = COMPLETE.replace("Statistiques | Fonds Prévention Argile", "t".repeat(91)).replace(
      DESCRIPTION,
      "Trop court."
    );
    expect(messages(page(html))).toEqual([
      "avertissement : Titre de 91 caractères : il sera coupé au-delà de 90",
      "avertissement : Description de 11 caractères : trop courte pour donner envie de cliquer",
      "avertissement : Le titre pour X diffère du titre Open Graph",
    ]);
  });

  it("compare les chemins sans le domaine, la requête ni la barre finale", () => {
    expect(messages(page(COMPLETE), "/stats?utm=x")).toEqual([]);
    expect(messages(page(COMPLETE), "/stats/")).toEqual([]);
  });

  it("annonce une page exclue des moteurs sans en faire une erreur", () => {
    expect(messages(page(`${COMPLETE}<meta name="robots" content="noindex, nofollow"/>`))).toEqual([
      "info : Page exclue des moteurs de recherche (noindex)",
    ]);
  });
});

describe("nomDePage", () => {
  it("lit le titre d'onglet et en retire le nom du site", () => {
    const { titrePage } = extraireApercu(page("").replace("Statistiques", "Statistiques | Fonds Prévention Argile"));
    expect(titrePage).toBe("Statistiques | Fonds Prévention Argile");
    expect(nomDePage(titrePage)).toBe("Statistiques");
  });

  it("garde un titre sans nom de site et rend null sans titre", () => {
    expect(nomDePage("Fonds Prévention Argile : une aide de l'État")).toBe(
      "Fonds Prévention Argile : une aide de l'État"
    );
    expect(nomDePage(null)).toBeNull();
    expect(extraireApercu("<html><head></head><body></body></html>").titrePage).toBeNull();
  });
});

describe("adresseLocale", () => {
  it("ne garde que le chemin et la requête", () => {
    expect(adresseLocale("https://production.fr/og/rga?v=1")).toBe("/og/rga?v=1");
    expect(adresseLocale("/og/defaut?v=1")).toBe("/og/defaut?v=1");
  });
});

describe("controlerPoidsImage", () => {
  it("n'alerte qu'au-delà de 300 Ko", () => {
    expect(controlerPoidsImage(300_000)).toEqual([]);
    expect(controlerPoidsImage(477_334)[0].message).toContain("477 Ko");
  });
});
