import { ROUTES } from "@/features/auth/domain/value-objects/configs/routes.config";
import { KIT_COLLECTIVITES_URL } from "@/features/kit-communication/domain/kit-routes";
import { isVulnerabiliteRgaActive } from "@/features/vulnerabilite-rga/domain/value-objects/vulnerabilite-disponibilite";
import { VULNERABILITE_RGA_URL } from "@/features/vulnerabilite-rga/domain/value-objects/vulnerabilite-routes";

export interface LienNavigation {
  label: string;
  href: string;
}

export interface EntreeNavigation {
  id: string;
  label: string;
  /** Préfixe de chemin qui rend l'entrée active. */
  prefixe: string;
  /** Lien direct ; absent, l'entrée ouvre le sous-menu `liens`. */
  href?: string;
  liens?: LienNavigation[];
  estDisponible?: () => boolean;
}

export const PREFIXE_PRESTATIONS = "/travaux-eligibles";

export interface CategoriePrestations {
  id: string;
  label: string;
  liens: LienNavigation[];
}

// Libellés courts : les titres des pages tiennent sur deux à trois lignes dans un menu.
export const CATEGORIES_PRESTATIONS: CategoriePrestations[] = [
  {
    id: "gestion-des-eaux",
    label: "Gestion des eaux",
    liens: [
      {
        label: "Repérage des fuites des réseaux d'eau enterrés",
        href: `${PREFIXE_PRESTATIONS}/reperage-fuite-reseaux-eaux`,
      },
      {
        label: "Canalisations d'évacuation des eaux pluviales",
        href: `${PREFIXE_PRESTATIONS}/pose-canalisation-evacuation-eaux-pluviales`,
      },
      { label: "Test de perméabilité du sol", href: `${PREFIXE_PRESTATIONS}/test-permeabilite-sol` },
      { label: "Infiltration des eaux à la parcelle", href: `${PREFIXE_PRESTATIONS}/dispositif-infiltration-eaux` },
      { label: "Drainage des eaux déporté", href: `${PREFIXE_PRESTATIONS}/drainage-eaux-deportees` },
    ],
  },
  {
    id: "gestion-de-la-vegetation",
    label: "Gestion de la végétation",
    liens: [
      { label: "Écran anti-racines", href: `${PREFIXE_PRESTATIONS}/installation-ecran-anti-racine` },
      { label: "Suppression des systèmes racinaires", href: `${PREFIXE_PRESTATIONS}/suppression-systemes-racinaires` },
    ],
  },
  {
    id: "impermeabilisation-du-sol",
    label: "Imperméabilisation du sol au droit des fondations",
    liens: [
      { label: "Membrane d'imperméabilisation", href: `${PREFIXE_PRESTATIONS}/pose-membrane-impermeabilite` },
      {
        label: "Trottoir imperméable périphérique",
        href: `${PREFIXE_PRESTATIONS}/pose-trottoir-impermeable-peripherique`,
      },
    ],
  },
];

export const PRESTATIONS_ELIGIBLES: LienNavigation[] = CATEGORIES_PRESTATIONS.flatMap(({ liens }) => liens);

/** Catégorie d'une page de prestation, d'après son chemin. */
export function categorieDeLaPrestation(href: string): CategoriePrestations | undefined {
  return CATEGORIES_PRESTATIONS.find(({ liens }) => liens.some((lien) => lien.href === href));
}

export const NAVIGATION_PUBLIQUE: EntreeNavigation[] = [
  { id: "prestations", label: "Prestations éligibles", prefixe: PREFIXE_PRESTATIONS, liens: PRESTATIONS_ELIGIBLES },
  { id: "eligibilite", label: "Simulateur d'éligibilité", prefixe: ROUTES.simulateur, href: ROUTES.simulateur },
  {
    id: "vulnerabilite",
    label: "Simulateur de vulnérabilité",
    prefixe: VULNERABILITE_RGA_URL,
    href: VULNERABILITE_RGA_URL,
    estDisponible: isVulnerabiliteRgaActive,
  },
  { id: "conseiller", label: "Trouver mon conseiller local", prefixe: ROUTES.conseillers, href: ROUTES.conseillers },
  { id: "collectivites", label: "Collectivités", prefixe: KIT_COLLECTIVITES_URL, href: KIT_COLLECTIVITES_URL },
];
