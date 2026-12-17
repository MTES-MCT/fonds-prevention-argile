import { departementParCode } from "@/features/kit-communication/domain/departements-kit";
import {
  KIT_COLLECTIVITES_URL,
  KIT_RETOUR_EXPERIENCE_PUY_DE_DOME_URL,
  KIT_TERRITOIRE_URL,
  OUTILS_LIVRES,
  urlKitTerritoire,
  urlOutilKit,
} from "@/features/kit-communication/domain/kit-routes";
import { getAllDepartements, getEpcisByDepartement, getTopCommunesByDepartement } from "./territoires.service";
import { isVulnerabiliteRgaActive } from "@/features/vulnerabilite-rga/domain/value-objects/vulnerabilite-disponibilite";
import { COMPRENDRE_RGA_URL } from "@/features/vulnerabilite-rga/domain/value-objects/vulnerabilite-routes";

export interface GroupePages {
  titre: string;
  chemins: string[];
}

// Un exemple par gabarit suffit : les milliers de pages de territoire sortent du même code.
function exemplesTerritoires(): { rga: string[]; kit: string[] } {
  const departement = getAllDepartements()[0];
  if (!departement) return { rga: [], kit: [] };

  const commune = getTopCommunesByDepartement(departement.code, 1)[0];
  const epci = getEpcisByDepartement(departement.code)[0];
  const territoireKit = departementParCode(departement.code);

  return {
    rga: [
      `/rga/departement/${departement.slug}`,
      ...(commune ? [`/rga/commune/${commune.slug}`] : []),
      ...(epci ? [`/rga/epci/${epci.slug}`] : []),
    ],
    kit: territoireKit ? [urlKitTerritoire(territoireKit), urlOutilKit(OUTILS_LIVRES[0], territoireKit)] : [],
  };
}

// Les autres départements : proposés dans la liste déroulante, lus seulement une fois choisis.
export function listerPagesALaDemande(): GroupePages[] {
  const autres = getAllDepartements().slice(1);
  const kits = autres.flatMap((departement) => departementParCode(departement.code) ?? []);

  return [
    {
      titre: "Risque argile, autres départements",
      chemins: autres.map((departement) => `/rga/departement/${departement.slug}`),
    },
    { titre: "Kit de communication, autres départements", chemins: kits.map((kit) => urlKitTerritoire(kit)) },
  ].filter((groupe) => groupe.chemins.length > 0);
}

// `garde-opengraph.test.ts` échoue si une page publique à adresse fixe manque ici.
export function listerPagesAControler(): GroupePages[] {
  const exemples = exemplesTerritoires();

  return [
    {
      titre: "Accueil et parcours",
      chemins: [
        "/",
        "/simulateur",
        "/trouver-mon-conseiller-local",
        "/carte-exposition-2026",
        "/stats",
        "/connexion",
        ...(isVulnerabiliteRgaActive() ? [COMPRENDRE_RGA_URL, "/vulnerabilite-rga"] : []),
      ],
    },
    {
      titre: "Signes à surveiller",
      chemins: [
        "/signes-a-surveiller/fissures-en-escalier",
        "/signes-a-surveiller/fissures-dans-les-cloisons-interieures",
        "/signes-a-surveiller/fissures-horizontales-plancher",
        "/signes-a-surveiller/fissures-verticales-angles-batiment",
        "/signes-a-surveiller/microfissures-horizontales-verticales",
        "/signes-a-surveiller/portes-et-fenetres-qui-ferment-mal",
        "/signes-a-surveiller/decollement-entre-la-cloison-et-le-plafond",
        "/signes-a-surveiller/affaissement-ou-soulevement-de-dallages",
      ],
    },
    {
      titre: "Travaux éligibles",
      chemins: [
        "/travaux-eligibles/dispositif-infiltration-eaux",
        "/travaux-eligibles/drainage-eaux-deportees",
        "/travaux-eligibles/installation-ecran-anti-racine",
        "/travaux-eligibles/pose-canalisation-evacuation-eaux-pluviales",
        "/travaux-eligibles/pose-membrane-impermeabilite",
        "/travaux-eligibles/pose-trottoir-impermeable-peripherique",
        "/travaux-eligibles/reperage-fuite-reseaux-eaux",
        "/travaux-eligibles/suppression-systemes-racinaires",
        "/travaux-eligibles/test-permeabilite-sol",
      ],
    },
    { titre: "Risque argile par territoire", chemins: ["/rga", ...exemples.rga] },
    {
      titre: "Kit de communication",
      chemins: [
        KIT_COLLECTIVITES_URL,
        KIT_TERRITOIRE_URL,
        KIT_RETOUR_EXPERIENCE_PUY_DE_DOME_URL,
        urlOutilKit(OUTILS_LIVRES[0]),
        ...exemples.kit,
      ],
    },
    {
      titre: "Pages légales et techniques",
      chemins: [
        "/mentions-legales",
        "/politique-confidentialite",
        "/cgu",
        "/accessibilite",
        "/documentation/integration-iframe",
        "/connexion/agent",
        "/avis",
      ],
    },
  ];
}
