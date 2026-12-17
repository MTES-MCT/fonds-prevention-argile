import { describe, expect, it } from "vitest";

import { extraireApercu } from "./apercu-partage";
import {
  auditerSeo,
  cheminsDuSitemap,
  couperPourRecherche,
  extraireAuditSeo,
  sautsDeNiveau,
  type ContexteAudit,
} from "./audit-seo";

const DESCRIPTION =
  "Chiffres clés du fonds de prévention argile depuis son lancement : simulations, comptes créés et dossiers déposés, mis à jour chaque heure.";

const PAGE = `<html lang="fr"><head>
  <title>Statistiques | Fonds Prévention Argile</title>
  <meta name="description" content="${DESCRIPTION}"/>
  <link rel="canonical" href="https://exemple.fr/stats"/>
  <meta property="og:title" content="Statistiques | Fonds Prévention Argile"/>
  <meta property="og:description" content="${DESCRIPTION}"/>
  <script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"WebPage"},{"@type":["Dataset","Thing"]}]}</script>
</head><body>
  <h1>Statistiques</h1><h2>Chiffres clés</h2><h3>Simulations</h3><h2>Évolution</h2>
  <img src="/a.png" alt=""/><img src="/b.png" alt="Courbe"/>
</body></html>`;

function contexte(html: string, options: Partial<ContexteAudit> = {}): ContexteAudit {
  return {
    chemin: "/stats",
    apercu: extraireApercu(html),
    sitemap: new Set(["/", "/stats"]),
    mesure: { statut: 200, octets: 48_200, millisecondes: 212.4 },
    ...options,
  };
}

function lignes(html: string, options: Partial<ContexteAudit> = {}) {
  return Object.fromEntries(
    auditerSeo(extraireAuditSeo(html), contexte(html, options)).map((ligne) => [ligne.element, ligne])
  );
}

describe("extraireAuditSeo", () => {
  it("lit les éléments de référencement d'une page", () => {
    expect(extraireAuditSeo(PAGE)).toEqual({
      titre: "Statistiques | Fonds Prévention Argile",
      description: DESCRIPTION,
      titres: [
        { niveau: 1, texte: "Statistiques" },
        { niveau: 2, texte: "Chiffres clés" },
        { niveau: 3, texte: "Simulations" },
        { niveau: 2, texte: "Évolution" },
      ],
      robots: null,
      canonique: "https://exemple.fr/stats",
      langue: "fr",
      imagesSansAlt: [],
      donneesStructurees: ["WebPage", "Dataset", "Thing"],
      donneesStructureesInvalides: false,
    });
  });

  it("distingue une image décorative d'une image sans attribut alt", () => {
    const audit = extraireAuditSeo('<html><body><img src="/a.png" alt=""/><img src="/b.png"/></body></html>');
    expect(audit.imagesSansAlt).toEqual(["/b.png"]);
  });

  it("signale un JSON-LD illisible sans échouer", () => {
    const audit = extraireAuditSeo('<html><head><script type="application/ld+json">{oups</script></head></html>');
    expect(audit.donneesStructureesInvalides).toBe(true);
    expect(audit.donneesStructurees).toEqual([]);
  });
});

describe("auditerSeo", () => {
  it("ne relève rien sur une page complète", () => {
    const etats = Object.values(lignes(PAGE)).map((ligne) => ligne.etat);
    expect(etats).toEqual(Array(etats.length).fill("conforme"));
    expect(lignes(PAGE)["Réponse du serveur"].valeur).toBe("200 · 48 Ko · 212 ms");
  });

  it("relève tout ce qui manque sur une page nue", () => {
    const nue = lignes("<html><head></head><body><p>Rien</p></body></html>", { sitemap: new Set() });
    expect(nue["Titre d'onglet"].etat).toBe("erreur");
    expect(nue["Meta description"].etat).toBe("erreur");
    expect(nue["Titre principal (h1)"].etat).toBe("erreur");
    expect(nue["Adresse canonique"].etat).toBe("avertissement");
    expect(nue["Langue"].etat).toBe("avertissement");
    expect(nue["Sitemap"]).toMatchObject({ valeur: "Absente", etat: "avertissement" });
    expect(nue["Données structurées"].etat).toBe("info");
  });

  it("mesure le titre et la description", () => {
    const longue = PAGE.replace("Statistiques | Fonds Prévention Argile</title>", `${"t".repeat(61)}</title>`).replace(
      `name="description" content="${DESCRIPTION}"`,
      `name="description" content="${"d".repeat(161)}"`
    );
    expect(lignes(longue)["Titre d'onglet"]).toMatchObject({
      etat: "avertissement",
      remarque: "61 caractères : coupé au-delà de 60",
    });
    expect(lignes(longue)["Meta description"].etat).toBe("avertissement");
    expect(lignes(longue)["Partage et recherche"]).toMatchObject({
      etat: "info",
      valeur: "Textes différents pour le titre et la description",
    });

    const courte = PAGE.replace(
      `name="description" content="${DESCRIPTION}"`,
      'name="description" content="Trop court."'
    );
    expect(lignes(courte)["Meta description"].etat).toBe("info");
  });

  it("relève plusieurs h1 et un saut de niveau", () => {
    const html = PAGE.replace("<h2>Chiffres clés</h2>", "<h1>Second</h1><h4>Détail</h4>");
    expect(lignes(html)["Titre principal (h1)"]).toMatchObject({
      etat: "avertissement",
      valeur: "Statistiques · Second",
    });
    expect(lignes(html)["Plan des titres"].remarque).toBe("h4 « Détail » après un h1");
  });

  it("croise l'indexation et le sitemap", () => {
    const exclue = PAGE.replace("<title>", '<meta name="robots" content="noindex, nofollow"/><title>');
    expect(lignes(exclue)["Indexation"]).toMatchObject({ valeur: "Page exclue des moteurs", etat: "info" });
    expect(lignes(exclue)["Sitemap"]).toMatchObject({ valeur: "Listée", etat: "avertissement" });
    expect(lignes(exclue, { sitemap: new Set() })["Sitemap"]).toMatchObject({
      valeur: "Absente, comme attendu",
      etat: "conforme",
    });
    expect(lignes(PAGE, { sitemap: new Set() })["Sitemap"].etat).toBe("avertissement");
    expect(lignes(PAGE, { sitemap: null })["Sitemap"]).toMatchObject({ valeur: "Non lu", etat: "info" });
  });

  it("signale une adresse canonique qui désigne une autre page", () => {
    expect(lignes(PAGE, { chemin: "/kit/outil" })["Adresse canonique"].etat).toBe("info");
  });

  it("compte les images sans texte alternatif", () => {
    const html = PAGE.replace('<img src="/a.png" alt=""/>', '<img src="/a.png"/>');
    expect(lignes(html)["Images"]).toMatchObject({ valeur: "1 sans texte alternatif", remarque: "/a.png" });
  });
});

describe("sautsDeNiveau", () => {
  it("accepte une page qui commence par un h1 et redescend d'un cran à la fois", () => {
    expect(sautsDeNiveau([1, 2, 3, 2, 3, 4, 1].map((niveau) => ({ niveau, texte: "t" })))).toEqual([]);
  });

  it("relève une page qui commence sous le h1", () => {
    expect(sautsDeNiveau([{ niveau: 2, texte: "Début" }])).toEqual(["h2 « Début » après un h1"]);
  });
});

describe("cheminsDuSitemap", () => {
  it("ne garde que les chemins, sans domaine ni barre finale", () => {
    const xml =
      "<urlset><url><loc>https://production.fr</loc></url><url><loc>https://production.fr/stats/</loc></url></urlset>";
    expect([...cheminsDuSitemap(xml)]).toEqual(["/", "/stats"]);
  });
});

describe("couperPourRecherche", () => {
  it("coupe sur un mot entier au-delà de la limite", () => {
    expect(couperPourRecherche("Un texte court", 60)).toBe("Un texte court");
    expect(couperPourRecherche("Une aide de l'État contre les fissures liées aux argiles", 30)).toBe(
      "Une aide de l'État contre les…"
    );
  });
});
