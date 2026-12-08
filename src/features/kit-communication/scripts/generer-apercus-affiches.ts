/**
 * Génère l'aperçu de chaque affiche déposée en PDF et la liste des affiches livrées, lue par la page du kit.
 * À relancer après avoir déposé ou remplacé `affiche-<département>.pdf` ou `affiche-generique.pdf` : pnpm kit:generate-affiches
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

import { DOSSIER_APERCUS_AFFICHES, DOSSIER_PDF_AFFICHES, type AffichesLivrees } from "../domain/affiches";

// Deux fois la largeur affichée, pour les écrans à haute densité.
const LARGEUR_APERCU = 840;
const QUALITE_JPEG = 90;
const NOM_PDF = /^affiche-(\d{2,3}|2[AB]|generique)\.pdf$/;

const dossierPdf = resolve(process.cwd(), `public${DOSSIER_PDF_AFFICHES}`);
const dossierApercus = resolve(process.cwd(), `public${DOSSIER_APERCUS_AFFICHES}`);
const fichierListe = resolve(process.cwd(), "src/features/kit-communication/data/affiches.json");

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
    poppler("pdftoppm", [
      ...["-f", "1", "-l", "1", "-singlefile", "-jpeg", "-jpegopt", `quality=${QUALITE_JPEG},progressive=y`],
      ...["-scale-to-x", String(LARGEUR_APERCU), "-scale-to-y", String(hauteur)],
      pdf,
      resolve(dossierApercus, `affiche-${code}`),
    ]);
    affiches[code] = { poids: statSync(pdf).size, largeur: LARGEUR_APERCU, hauteur };
    console.log(`${nom} : aperçu ${LARGEUR_APERCU} x ${hauteur}`);
  }

  writeFileSync(fichierListe, `${JSON.stringify(affiches, null, 2)}\n`);
  console.log(`${fichiers.length} affiche(s) dans ${fichierListe}`);
}

main();
