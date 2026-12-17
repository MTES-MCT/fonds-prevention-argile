import { existsSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";

import { afterAll, describe, expect, it, vi } from "vitest";

import { clesImagesFixes } from "@/features/seo/services/image-partage.service";
import { listerFichiers } from "@/shared/testing/server-exports";

import { listerPagesALaDemande, listerPagesAControler } from "@/features/seo/services/pages-a-controler";

const RACINE = join(process.cwd(), "src/app");
const ZONES_PUBLIQUES = ["(main)", "(tunnel)"];

// Préfixes relatifs à la zone : pages sans aperçu à soigner, chacune avec sa raison.
const SANS_APERCU: Record<string, string> = {
  "(home)/": "composant client : ses métadonnées vivent dans (home)/layout.tsx",
  "amo/validation/": "lien à jeton envoyé par email, jamais partagé",
  "claim-dossier/": "lien à jeton envoyé par email, jamais partagé",
  "deconnexion/": "écran de transition sans contenu",
  "mot-de-passe-oublie/": "écran de connexion sans contenu à partager",
  "mon-compte/": "espace personnel derrière une session",
  "kit/": "simple redirection vers le kit",
};

const CONSTRUCTEURS = ["construireMetadata(", "metadataSigne(", "metadataTravaux("];
const TITRE_MAX = 60;

const lire = (chemin: string) => readFileSync(chemin, "utf8");
// Un dossier préfixé par `_` est privé pour Next : ses `page.tsx` n'ouvrent aucune route.
const pages = (zone: string) =>
  listerFichiers(join(RACINE, zone), (c) => /\/page\.tsx$/.test(c) && !/\/_[^/]+\//.test(c));

function dispenseeDApercu(zone: string, chemin: string): string | undefined {
  const rel = relative(join(RACINE, zone), chemin);
  return Object.keys(SANS_APERCU).find((prefixe) => rel.startsWith(prefixe));
}

describe("aperçus de partage des pages publiques", () => {
  for (const zone of ZONES_PUBLIQUES) {
    for (const page of pages(zone)) {
      const rel = relative(join(RACINE, zone), page);
      if (dispenseeDApercu(zone, page)) continue;

      it(`${zone}/${rel} construit ses métadonnées par le helper commun`, () => {
        const source = lire(page);
        expect(source).toMatch(/export (const metadata\b|async function generateMetadata|function generateMetadata)/);
        expect(CONSTRUCTEURS.some((c) => source.includes(c))).toBe(true);
      });
    }
  }

  it("garde la liste des pages dispensées à jour", () => {
    const sansDossier = Object.keys(SANS_APERCU).filter(
      (prefixe) => !ZONES_PUBLIQUES.some((zone) => existsSync(join(RACINE, zone, prefixe)))
    );
    expect(sansDossier).toEqual([]);
  });

  it("porte les métadonnées de l'accueil dans son layout", () => {
    const layout = lire(join(RACINE, "(main)/(home)/layout.tsx"));
    expect(layout).toContain("construireMetadata(");
  });

  it("n'écrit nulle part un bloc openGraph à la main", () => {
    const fautifs = [...ZONES_PUBLIQUES.flatMap((zone) => listerFichiers(join(RACINE, zone), (c) => /\.tsx?$/.test(c)))]
      .filter((chemin) => !/\.test\.tsx?$/.test(chemin))
      .filter((chemin) => /\bopenGraph\s*:/.test(lire(chemin)))
      .map((chemin) => relative(RACINE, chemin));
    expect(fautifs).toEqual([]);
  });

  it("garde des titres courts, le nom du site s'y ajoutant", () => {
    const longs: string[] = [];
    for (const zone of ZONES_PUBLIQUES) {
      for (const fichier of listerFichiers(
        join(RACINE, zone),
        (c) => /\.tsx?$/.test(c) && !/\.test\./.test(c) && !/opengraph-image\.tsx$/.test(c)
      )) {
        for (const [, titre] of lire(fichier).matchAll(/\btitre:\s*"([^"]+)"/g)) {
          if (titre.length > TITRE_MAX) longs.push(`${relative(RACINE, fichier)} : ${titre}`);
        }
      }
    }
    expect(longs).toEqual([]);
  });
});

describe("page de prévisualisation des aperçus", () => {
  // Une page à segment dynamique n'a pas d'adresse fixe : la liste en contrôle un exemple.
  const adressesFixes = ZONES_PUBLIQUES.flatMap((zone) =>
    pages(zone)
      .filter((page) => !dispenseeDApercu(zone, page) && !page.includes("["))
      .map((page) => {
        const segments = relative(join(RACINE, zone), page)
          .split("/")
          .slice(0, -1)
          .filter((segment) => !/^\(.*\)$/.test(segment));
        return `/${segments.join("/")}`;
      })
  );
  // Les deux pages du simulateur de vulnérabilité ne sont listées que là où il est servi.
  vi.stubEnv("NEXT_PUBLIC_VULNERABILITE_RGA_ACTIVE", "true");
  const controlees = new Set(listerPagesAControler().flatMap((groupe) => groupe.chemins));
  afterAll(() => vi.unstubAllEnvs());

  it("contrôle toute page publique à adresse fixe", () => {
    const oubliees = adressesFixes.filter((adresse) => !controlees.has(adresse));
    expect(oubliees).toEqual([]);
  });

  it("ne liste aucune page deux fois", () => {
    const chemins = [...listerPagesAControler(), ...listerPagesALaDemande()].flatMap((groupe) => groupe.chemins);
    expect(chemins.length).toBe(new Set(chemins).size);
  });
});

describe("images de partage", () => {
  const cles = [...ZONES_PUBLIQUES.flatMap((zone) => listerFichiers(join(RACINE, zone), (c) => /\.tsx?$/.test(c)))]
    .concat(listerFichiers(join(process.cwd(), "src/features"), (c) => /\.tsx?$/.test(c)))
    .filter((chemin) => !/\.test\.tsx?$/.test(chemin))
    .flatMap((chemin) =>
      [...lire(chemin).matchAll(/imagePartage\(\s*([`"][^`"]+[`"])/g)].map(([, argument]) => ({
        fichier: relative(process.cwd(), chemin),
        cle: argument.slice(1, -1),
      }))
    );

  it("renvoie chaque appel à imagePartage vers une image que la route /og sait rendre", () => {
    const inconnues = cles.filter(({ cle }) => {
      const segments = cle.replace(/\$\{[^}]+\}/g, "exemple").split("/");
      const territoire = segments.length === 3 ? cle.split("/").slice(0, 2).join("/") : null;
      if (territoire) return !["rga/departement", "rga/commune", "rga/epci"].includes(territoire);
      return !clesImagesFixes().includes(cle);
    });
    expect(inconnues).toEqual([]);
    expect(cles.length).toBeGreaterThan(0);
  });

  it("ne laisse aucun fichier opengraph-image que Next suffixerait d'un hash", () => {
    const fichiers = listerFichiers(RACINE, (chemin) => /\/(opengraph|twitter)-image\.tsx?$/.test(chemin));
    expect(fichiers.map((f) => relative(RACINE, f))).toEqual([]);
  });
});
