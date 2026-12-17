import type { OptionsImageOg } from "@/shared/seo/image-og";

import { getCommuneBySlug, getDepartementByCode, getDepartementBySlug, getEpciBySlug } from "./territoires.service";

const SURTITRE_RGA = "Retrait-gonflement des argiles";
const TITRE_RGA_GENERIQUE = "Le risque argile près de chez vous";

// Poids visé : moins de 300 Ko par image (seuil usuel de WhatsApp pour afficher l'aperçu), d'où des visuels peu texturés.
// Clés des images communes à une page ou à une rubrique : celles que `imagePartage` peut demander.
const IMAGES_FIXES: Record<string, OptionsImageOg> = {
  defaut: {
    surtitre: SURTITRE_RGA,
    titre: "Une aide de l'État contre les fissures liées aux argiles",
  },
  // Pages retirées en décembre 2026, code gardé dans `_signes-a-surveiller` : plus aucune page ne demande cette image.
  "signes-a-surveiller": {
    surtitre: "Signes à surveiller",
    titre: "Fissures, portes qui coincent : repérez les signes sur votre maison",
    illustration: "/images/signes-a-surveiller/fissures-escalier.png",
    pleinCadre: true,
  },
  "travaux-eligibles": {
    surtitre: "Travaux éligibles",
    titre: "Les travaux qui protègent votre maison des argiles",
  },
  "kit-de-communication": {
    surtitre: "Kit de communication",
    titre: "Informer vos habitants sur le risque argile",
    illustration: "/images/kit-de-communication/apercu-kit.png",
  },
  rga: { surtitre: SURTITRE_RGA, titre: TITRE_RGA_GENERIQUE },
};

function imageDepartement(slug: string): OptionsImageOg | null {
  const departement = getDepartementBySlug(slug);
  return departement ? { surtitre: SURTITRE_RGA, titre: `${departement.nom} (${departement.code})` } : null;
}

function imageCommune(slug: string): OptionsImageOg | null {
  const commune = getCommuneBySlug(slug);
  if (!commune) return null;
  const departement = getDepartementByCode(commune.codeDepartement);
  return { surtitre: departement ? `Argiles · ${departement.nom}` : SURTITRE_RGA, titre: commune.nom };
}

function imageEpci(slug: string): OptionsImageOg | null {
  const epci = getEpciBySlug(slug);
  if (!epci) return null;
  const departement = epci.codesDepartements.map((code) => getDepartementByCode(code)).find((dep) => dep !== undefined);
  return { surtitre: departement ? `Argiles · ${departement.nom}` : SURTITRE_RGA, titre: epci.nom };
}

const IMAGES_TERRITOIRE: Record<string, (slug: string) => OptionsImageOg | null> = {
  departement: imageDepartement,
  commune: imageCommune,
  epci: imageEpci,
};

// Table fermée : un chemin inconnu n'a pas d'image, la route ne rend jamais un texte venu de l'adresse.
export function resoudreImagePartage(segments: string[]): OptionsImageOg | null {
  if (segments.length === 1) return Object.hasOwn(IMAGES_FIXES, segments[0]) ? IMAGES_FIXES[segments[0]] : null;

  const [rubrique, type, slug] = segments;
  if (segments.length === 3 && rubrique === "rga" && Object.hasOwn(IMAGES_TERRITOIRE, type)) {
    return IMAGES_TERRITOIRE[type](slug);
  }
  return null;
}

export function clesImagesFixes(): string[] {
  return Object.keys(IMAGES_FIXES);
}
