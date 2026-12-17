import type { ApercuPartage, NiveauAlerte } from "./apercu-partage";

export interface TitreDePage {
  niveau: number;
  texte: string;
}

export interface AuditSeo {
  titre: string | null;
  description: string | null;
  titres: TitreDePage[];
  robots: string | null;
  canonique: string | null;
  langue: string | null;
  imagesSansAlt: string[];
  donneesStructurees: string[];
  /** JSON-LD présent mais illisible. */
  donneesStructureesInvalides: boolean;
}

export interface MesureReponse {
  statut: number;
  octets: number;
  millisecondes: number;
}

export interface ContexteAudit {
  chemin: string;
  apercu: ApercuPartage;
  /** null quand le sitemap n'a pas pu être lu. */
  sitemap: Set<string> | null;
  mesure: MesureReponse;
}

export interface LigneAudit {
  element: string;
  valeur: string;
  etat: NiveauAlerte | "conforme";
  remarque: string | null;
}

// Usages des moteurs de recherche, pas des règles : au-delà, le résultat est coupé.
export const TITRE_SEO_MAX = 60;
export const DESCRIPTION_SEO_MIN = 120;
export const DESCRIPTION_SEO_MAX = 160;
const HTML_MAX = 500_000;

function typesJsonLd(valeur: unknown): string[] {
  if (Array.isArray(valeur)) return valeur.flatMap(typesJsonLd);
  if (!valeur || typeof valeur !== "object") return [];
  const { "@type": type, "@graph": graphe } = valeur as Record<string, unknown>;
  const types = Array.isArray(type) ? type : [type];
  return [...types.filter((t): t is string => typeof t === "string"), ...typesJsonLd(graphe)];
}

export function extraireAuditSeo(html: string): AuditSeo {
  const page = new DOMParser().parseFromString(html, "text/html");
  const texte = (valeur: string | null | undefined) => valeur?.replace(/\s+/g, " ").trim() || null;

  const types: string[] = [];
  let invalides = false;
  for (const script of page.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      types.push(...typesJsonLd(JSON.parse(script.textContent ?? "")));
    } catch {
      invalides = true;
    }
  }

  return {
    titre: texte(page.title),
    description: texte(page.querySelector('meta[name="description"]')?.getAttribute("content")),
    titres: [...page.querySelectorAll("h1, h2, h3, h4, h5, h6")].map((titre) => ({
      niveau: Number(titre.tagName[1]),
      texte: texte(titre.textContent) ?? "(vide)",
    })),
    robots: texte(page.querySelector('meta[name="robots"]')?.getAttribute("content")),
    canonique: texte(page.querySelector('link[rel="canonical"]')?.getAttribute("href")),
    langue: texte(page.documentElement.getAttribute("lang")),
    imagesSansAlt: [...page.querySelectorAll("img:not([alt])")].map(
      (image) => image.getAttribute("src") ?? "(sans adresse)"
    ),
    donneesStructurees: [...new Set(types)],
    donneesStructureesInvalides: invalides,
  };
}

function cheminDe(adresse: string): string {
  try {
    const { pathname } = new URL(adresse, "https://exemple.invalid");
    return pathname.length > 1 ? pathname.replace(/\/$/, "") : pathname;
  } catch {
    return adresse;
  }
}

/** Chemins listés par le sitemap, sans domaine : en staging il annonce celui de la production. */
export function cheminsDuSitemap(xml: string): Set<string> {
  return new Set([...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map(([, adresse]) => cheminDe(adresse)));
}

// Un titre qui saute un niveau (un h4 sous un h2) casse le plan lu par un lecteur d'écran et un moteur.
export function sautsDeNiveau(titres: TitreDePage[]): string[] {
  return titres.flatMap((titre, rang) => {
    const precedent = titres[rang - 1]?.niveau ?? 0;
    return titre.niveau > precedent + 1 ? [`h${titre.niveau} « ${titre.texte} » après un h${precedent || 1}`] : [];
  });
}

function caracteres(texte: string): string {
  return `${texte.length} caractère${texte.length > 1 ? "s" : ""}`;
}

export function auditerSeo(audit: AuditSeo, { chemin, apercu, sitemap, mesure }: ContexteAudit): LigneAudit[] {
  const lignes: LigneAudit[] = [];
  const ligne = (
    element: string,
    valeur: string,
    etat: LigneAudit["etat"] = "conforme",
    remarque: string | null = null
  ) => lignes.push({ element, valeur, etat, remarque });

  if (!audit.titre) ligne("Titre d'onglet", "Absent", "erreur", "Balise title manquante");
  else if (audit.titre.length > TITRE_SEO_MAX) {
    ligne(
      "Titre d'onglet",
      audit.titre,
      "avertissement",
      `${caracteres(audit.titre)} : coupé au-delà de ${TITRE_SEO_MAX}`
    );
  } else ligne("Titre d'onglet", audit.titre, "conforme", caracteres(audit.titre));

  if (!audit.description) ligne("Meta description", "Absente", "erreur", "Google rédigera son propre extrait");
  else if (audit.description.length > DESCRIPTION_SEO_MAX) {
    const remarque = `${caracteres(audit.description)} : coupée au-delà de ${DESCRIPTION_SEO_MAX}`;
    ligne("Meta description", audit.description, "avertissement", remarque);
  } else if (audit.description.length < DESCRIPTION_SEO_MIN) {
    const remarque = `${caracteres(audit.description)} : il reste de la place jusqu'à ${DESCRIPTION_SEO_MAX}`;
    ligne("Meta description", audit.description, "info", remarque);
  } else ligne("Meta description", audit.description, "conforme", caracteres(audit.description));

  const ecarts = [
    ...(apercu.titre && audit.titre && apercu.titre !== audit.titre ? ["le titre"] : []),
    ...(apercu.description && audit.description && apercu.description !== audit.description ? ["la description"] : []),
  ];
  if (ecarts.length > 0) {
    ligne(
      "Partage et recherche",
      `Textes différents pour ${ecarts.join(" et ")}`,
      "info",
      "Voulu si le partage a sa propre accroche"
    );
  } else ligne("Partage et recherche", "Mêmes textes");

  const h1 = audit.titres.filter((titre) => titre.niveau === 1);
  if (h1.length === 0) ligne("Titre principal (h1)", "Absent", "erreur", "La page n'annonce pas son sujet");
  else if (h1.length > 1) {
    ligne(
      "Titre principal (h1)",
      h1.map((titre) => titre.texte).join(" · "),
      "avertissement",
      `${h1.length} h1 sur la page`
    );
  } else ligne("Titre principal (h1)", h1[0].texte);

  const sauts = sautsDeNiveau(audit.titres);
  if (sauts.length > 0) ligne("Plan des titres", `${audit.titres.length} titres`, "avertissement", sauts.join(" ; "));
  else
    ligne("Plan des titres", `${audit.titres.length} titre${audit.titres.length > 1 ? "s" : ""}, sans saut de niveau`);

  const indexable = !audit.robots?.includes("noindex");
  ligne(
    "Indexation",
    indexable ? "Page indexable" : "Page exclue des moteurs",
    indexable ? "conforme" : "info",
    audit.robots
  );

  if (!audit.canonique)
    ligne("Adresse canonique", "Absente", "avertissement", "Les variantes d'adresse se concurrencent");
  else if (cheminDe(audit.canonique) !== cheminDe(chemin)) {
    ligne("Adresse canonique", audit.canonique, "info", "Désigne une autre page que celle-ci");
  } else ligne("Adresse canonique", audit.canonique);

  const reference = cheminDe(audit.canonique ?? chemin);
  if (!sitemap) ligne("Sitemap", "Non lu", "info", "Le sitemap n'a pas répondu");
  else if (sitemap.has(reference) && !indexable) {
    ligne("Sitemap", "Listée", "avertissement", "Une page exclue des moteurs n'a pas sa place dans le sitemap");
  } else if (!sitemap.has(reference) && indexable) {
    ligne("Sitemap", "Absente", "avertissement", "Page indexable que le sitemap n'annonce pas");
  } else ligne("Sitemap", sitemap.has(reference) ? "Listée" : "Absente, comme attendu");

  if (!audit.langue) ligne("Langue", "Non déclarée", "avertissement", "Attribut lang manquant sur la page");
  else ligne("Langue", audit.langue);

  if (audit.imagesSansAlt.length > 0) {
    const nombre = audit.imagesSansAlt.length;
    ligne("Images", `${nombre} sans texte alternatif`, "avertissement", audit.imagesSansAlt.slice(0, 5).join(" ; "));
  } else ligne("Images", "Toutes ont un texte alternatif");

  if (audit.donneesStructureesInvalides)
    ligne("Données structurées", "JSON-LD illisible", "erreur", "Le bloc ne sera pas lu");
  else if (audit.donneesStructurees.length === 0) {
    ligne("Données structurées", "Aucune", "info", "Pas de résultat enrichi possible");
  } else ligne("Données structurées", audit.donneesStructurees.join(", "));

  const reponse = `${mesure.statut} · ${Math.round(mesure.octets / 1000)} Ko · ${Math.round(mesure.millisecondes)} ms`;
  if (mesure.octets > HTML_MAX) ligne("Réponse du serveur", reponse, "avertissement", "HTML de plus de 500 Ko");
  else ligne("Réponse du serveur", reponse);

  return lignes;
}

/** Texte tel qu'un moteur le montre : coupé à la limite, sur un mot entier. */
export function couperPourRecherche(texte: string, limite: number): string {
  if (texte.length <= limite) return texte;
  const coupe = texte.slice(0, limite);
  return `${coupe.slice(0, Math.max(coupe.lastIndexOf(" "), limite / 2)).trimEnd()}…`;
}
