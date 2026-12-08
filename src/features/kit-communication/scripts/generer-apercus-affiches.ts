/**
 * Génère l'aperçu de chaque affiche déposée en PDF, le fond d'impression de la générique et les listes
 * des affiches et des logos de structures livrés, lues par la page du kit.
 * À relancer après avoir déposé ou remplacé `affiche-<département>.pdf` ou `affiche-generique.pdf` : pnpm kit:generate-affiches
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

import {
  AFFICHE_GENERIQUE,
  DOSSIER_APERCUS_AFFICHES,
  DOSSIER_LOGOS_STRUCTURES,
  DOSSIER_PDF_AFFICHES,
  FOND_AFFICHE_GENERIQUE,
  type AffichesLivrees,
  type LogosLivres,
} from "../domain/affiches";

// Deux fois la largeur affichée, pour les écrans à haute densité.
const LARGEUR_APERCU = 840;
const QUALITE_JPEG = 90;
// Une page A4 à 300 points par pouce.
const LARGEUR_IMPRESSION = 2480;
const QUALITE_IMPRESSION = 85;
const NOM_LOGO = /^[a-z0-9-]+\.png$/;
const NOM_PDF = /^affiche-(\d{2,3}|2[AB]|generique)\.pdf$/;

const dossierPdf = resolve(process.cwd(), `public${DOSSIER_PDF_AFFICHES}`);
const dossierApercus = resolve(process.cwd(), `public${DOSSIER_APERCUS_AFFICHES}`);
const dossierLogos = resolve(process.cwd(), `public${DOSSIER_LOGOS_STRUCTURES}`);
const fichierListe = resolve(process.cwd(), "src/features/kit-communication/data/affiches.json");
const fichierLogos = resolve(process.cwd(), "src/features/kit-communication/data/logos-structures.json");

function poppler(commande: string, args: string[]): string {
  try {
    return execFileSync(commande, args, { encoding: "utf8" });
  } catch (erreur) {
    if ((erreur as NodeJS.ErrnoException).code === "ENOENT") {
      throw new Error(`${commande} introuvable : installer poppler (brew install poppler, apt install poppler-utils)`);
    }
    throw erreur;
  }
}

/** Hauteur de l'aperçu, au même rapport que la première page du PDF. */
function hauteurApercu(pdf: string): number {
  const taille = /Page size:\s+([\d.]+) x ([\d.]+) pts/.exec(poppler("pdfinfo", [pdf]));
  if (!taille) throw new Error(`Taille de page illisible : ${pdf}`);
  return Math.round((LARGEUR_APERCU * Number(taille[2])) / Number(taille[1]));
}

/** Première page du PDF en JPEG, à la largeur donnée et au rapport de la page. */
function rendre(pdf: string, sortieSansExtension: string, largeur: number, qualite: number) {
  poppler("pdftoppm", [
    ...["-f", "1", "-l", "1", "-singlefile", "-jpeg", "-jpegopt", `quality=${qualite}`],
    ...["-scale-to-x", String(largeur), "-scale-to-y", "-1"],
    pdf,
    sortieSansExtension,
  ]);
}

/** Largeur et hauteur d'un logo, lues dans l'en-tête du PNG : le bandeau règle son cartouche dessus. */
function dimensionsPng(fichier: string): { largeur: number; hauteur: number } {
  const entete = readFileSync(resolve(dossierLogos, fichier)).subarray(0, 24);
  if (entete.toString("latin1", 1, 4) !== "PNG") throw new Error(`Logo illisible : ${fichier} n'est pas un PNG`);
  return { largeur: entete.readUInt32BE(16), hauteur: entete.readUInt32BE(20) };
}

function main() {
  mkdirSync(dossierApercus, { recursive: true });
  const fichiers = readdirSync(dossierPdf).filter((nom) => nom.endsWith(".pdf"));
  const affiches: AffichesLivrees = {};

  for (const nom of fichiers.sort()) {
    const code = NOM_PDF.exec(nom)?.[1];
    if (!code)
      throw new Error(`Nom inattendu : ${nom} (attendu : affiche-<code du département>.pdf ou affiche-generique.pdf)`);

    const pdf = resolve(dossierPdf, nom);
    const hauteur = hauteurApercu(pdf);
    rendre(pdf, resolve(dossierApercus, `affiche-${code}`), LARGEUR_APERCU, QUALITE_JPEG);
    affiches[code] = { poids: statSync(pdf).size, largeur: LARGEUR_APERCU, hauteur };
    console.log(`${nom} : aperçu ${LARGEUR_APERCU} x ${hauteur}`);

    if (code === AFFICHE_GENERIQUE) {
      const fond = resolve(process.cwd(), `public${FOND_AFFICHE_GENERIQUE}`);
      rendre(pdf, fond.replace(/\.jpg$/, ""), LARGEUR_IMPRESSION, QUALITE_IMPRESSION);
      affiches[code].poidsImpression = statSync(fond).size;
      console.log(`${nom} : fond d'impression ${LARGEUR_IMPRESSION} px de large`);
    }
  }

  writeFileSync(fichierListe, `${JSON.stringify(affiches, null, 2)}\n`);
  console.log(`${fichiers.length} affiche(s) dans ${fichierListe}`);

  const fichiersLogos = existsSync(dossierLogos) ? readdirSync(dossierLogos).filter((nom) => !nom.startsWith(".")) : [];
  const inattendu = fichiersLogos.find((nom) => !NOM_LOGO.test(nom));
  if (inattendu) throw new Error(`Logo inattendu : ${inattendu} (attendu : <structure-ou-reseau>.png, en minuscules)`);
  const logos: LogosLivres = fichiersLogos.sort().map((fichier) => ({ fichier, ...dimensionsPng(fichier) }));
  writeFileSync(fichierLogos, `${JSON.stringify(logos, null, 2)}\n`);
  console.log(`${logos.length} logo(s) dans ${fichierLogos}`);
}

main();
