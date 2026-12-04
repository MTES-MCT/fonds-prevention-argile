/**
 * Génère le référentiel des communes et intercommunalités que la recherche du kit charge dans le navigateur.
 * À relancer quand le découpage change (communes nouvelles au 1er janvier) : pnpm kit:generate-territoires
 */
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";

import { COMMUNES_EPCI_URL, INDEX_TERRITOIRES_URL, type IndexTerritoiresBrut } from "../domain/index-territoires";

const GEO_API_URL = "https://geo.api.gouv.fr";
const NOMBRE_MIN_COMMUNES = 30_000;
const NOMBRE_MIN_EPCIS = 1_000;

interface CommuneGeo {
  nom: string;
  code: string;
  codesPostaux?: string[];
  codeEpci?: string;
  population?: number;
}

interface EpciGeo {
  nom: string;
  code: string;
  codesDepartements?: string[];
  population?: number;
}

async function lire<T>(chemin: string): Promise<T[]> {
  const reponse = await fetch(`${GEO_API_URL}${chemin}`);
  if (!reponse.ok) throw new Error(`API Géo ${chemin} : ${reponse.status}`);
  return (await reponse.json()) as T[];
}

const parPopulation = (a: { population?: number }, b: { population?: number }) =>
  (b.population ?? 0) - (a.population ?? 0);

async function main() {
  const [communes, epcis] = await Promise.all([
    lire<CommuneGeo>("/communes?fields=nom,code,codesPostaux,codeEpci,population&type=commune-actuelle"),
    lire<EpciGeo>("/epcis?fields=nom,code,codesDepartements,population"),
  ]);

  // Une réponse tronquée écraserait le référentiel sans que personne ne le voie.
  if (communes.length < NOMBRE_MIN_COMMUNES || epcis.length < NOMBRE_MIN_EPCIS) {
    throw new Error(`Réponse incomplète : ${communes.length} communes, ${epcis.length} intercommunalités`);
  }

  const index: IndexTerritoiresBrut = {
    communes: communes
      .sort(parPopulation)
      .map((commune) => [commune.nom, commune.code, (commune.codesPostaux ?? []).join(" ")]),
    epcis: epcis.sort(parPopulation).map((epci) => [epci.nom, epci.code, (epci.codesDepartements ?? []).join(" ")]),
  };

  const ecrire = (url: string, contenu: unknown) => {
    const fichier = resolve(process.cwd(), "public", url.slice(1));
    writeFileSync(fichier, JSON.stringify(contenu));
    return fichier;
  };

  const communesEpci = Object.fromEntries(
    communes.flatMap((commune) => (commune.codeEpci ? [[commune.code, commune.codeEpci]] : []))
  );

  console.log(
    `${index.communes.length} communes et ${index.epcis.length} intercommunalités écrites dans ${ecrire(INDEX_TERRITOIRES_URL, index)}`
  );
  console.log(
    `${Object.keys(communesEpci).length} rattachements écrits dans ${ecrire(COMMUNES_EPCI_URL, communesEpci)}`
  );
}

main().catch((erreur: unknown) => {
  console.error(erreur);
  process.exit(1);
});
