export interface ApercuPartage {
  titrePage: string | null;
  titre: string | null;
  description: string | null;
  image: string | null;
  imageLargeur: number | null;
  imageHauteur: number | null;
  imageAlt: string | null;
  url: string | null;
  canonique: string | null;
  type: string | null;
  titreTwitter: string | null;
  carteTwitter: string | null;
  robots: string | null;
}

export type NiveauAlerte = "erreur" | "avertissement" | "info";

export interface AlerteApercu {
  niveau: NiveauAlerte;
  message: string;
}

export const TITRE_MAX = 90;
export const DESCRIPTION_MIN = 50;
export const DESCRIPTION_MAX = 200;
export const POIDS_IMAGE_MAX = 300_000;
const LARGEUR_ATTENDUE = 1200;
const HAUTEUR_ATTENDUE = 630;

// Sur tout le document : Next diffuse parfois les métadonnées dans le corps d'une page dynamique.
export function extraireApercu(html: string): ApercuPartage {
  const page = new DOMParser().parseFromString(html, "text/html");
  const meta = (attribut: "property" | "name", cle: string) =>
    page.querySelector(`meta[${attribut}="${cle}"]`)?.getAttribute("content")?.trim() || null;
  const nombre = (valeur: string | null) => (valeur && /^\d+$/.test(valeur) ? Number(valeur) : null);

  return {
    titrePage: page.title.trim() || null,
    titre: meta("property", "og:title"),
    description: meta("property", "og:description"),
    image: meta("property", "og:image"),
    imageLargeur: nombre(meta("property", "og:image:width")),
    imageHauteur: nombre(meta("property", "og:image:height")),
    imageAlt: meta("property", "og:image:alt"),
    url: meta("property", "og:url"),
    canonique: page.querySelector('link[rel="canonical"]')?.getAttribute("href")?.trim() || null,
    type: meta("property", "og:type"),
    titreTwitter: meta("name", "twitter:title"),
    carteTwitter: meta("name", "twitter:card"),
    robots: meta("name", "robots"),
  };
}

// Le nom du site suit chaque titre d'onglet : seul ce qui le précède nomme la page.
export function nomDePage(titrePage: string | null): string | null {
  const nom = titrePage?.split(" | ")[0]?.trim();
  return nom || null;
}

function cheminDe(adresse: string): string | null {
  try {
    const { pathname } = new URL(adresse, "https://exemple.invalid");
    return pathname.length > 1 ? pathname.replace(/\/$/, "") : pathname;
  } catch {
    return null;
  }
}

// Chemin et requête seulement : en staging, l'image annoncée porte le domaine de production.
export function adresseLocale(adresse: string): string | null {
  try {
    const { pathname, search } = new URL(adresse, "https://exemple.invalid");
    return `${pathname}${search}`;
  } catch {
    return null;
  }
}

export function controlerApercu(apercu: ApercuPartage, chemin: string): AlerteApercu[] {
  const alertes: AlerteApercu[] = [];
  const erreur = (message: string) => alertes.push({ niveau: "erreur", message });
  const avertissement = (message: string) => alertes.push({ niveau: "avertissement", message });
  const info = (message: string) => alertes.push({ niveau: "info", message });

  if (!apercu.titre) erreur("Titre de partage absent (og:title)");
  else if (apercu.titre.length > TITRE_MAX) {
    avertissement(`Titre de ${apercu.titre.length} caractères : il sera coupé au-delà de ${TITRE_MAX}`);
  }

  if (!apercu.description) erreur("Description de partage absente (og:description)");
  else if (apercu.description.length < DESCRIPTION_MIN) {
    avertissement(`Description de ${apercu.description.length} caractères : trop courte pour donner envie de cliquer`);
  } else if (apercu.description.length > DESCRIPTION_MAX) {
    avertissement(
      `Description de ${apercu.description.length} caractères : elle sera coupée au-delà de ${DESCRIPTION_MAX}`
    );
  }

  if (!apercu.image) erreur("Image de partage absente (og:image)");
  else {
    if (apercu.imageLargeur !== LARGEUR_ATTENDUE || apercu.imageHauteur !== HAUTEUR_ATTENDUE) {
      avertissement(
        `Dimensions annoncées ${apercu.imageLargeur ?? "?"} × ${apercu.imageHauteur ?? "?"}, attendu 1200 × 630`
      );
    }
    if (!apercu.imageAlt) avertissement("Image sans texte alternatif (og:image:alt)");
  }

  if (!apercu.url) erreur("Adresse de partage absente (og:url)");
  else {
    if (apercu.canonique && cheminDe(apercu.canonique) !== cheminDe(apercu.url)) {
      erreur("L'adresse de partage (og:url) et l'adresse canonique ne désignent pas la même page");
    }
    if (cheminDe(apercu.url) !== cheminDe(chemin)) {
      info(`L'aperçu renvoie vers une autre page : ${cheminDe(apercu.url)}`);
    }
  }

  if (apercu.carteTwitter !== "summary_large_image") avertissement("Carte X absente ou réduite (twitter:card)");
  if (apercu.titre && apercu.titreTwitter && apercu.titre !== apercu.titreTwitter) {
    avertissement("Le titre pour X diffère du titre Open Graph");
  }
  if (apercu.robots?.includes("noindex")) info("Page exclue des moteurs de recherche (noindex)");

  return alertes;
}

export function controlerPoidsImage(octets: number): AlerteApercu[] {
  if (octets <= POIDS_IMAGE_MAX) return [];
  return [
    {
      niveau: "avertissement",
      message: `Image de ${Math.round(octets / 1000)} Ko : au-delà de 300 Ko, WhatsApp peut ne pas l'afficher`,
    },
  ];
}
