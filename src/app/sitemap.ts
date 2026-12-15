import type { MetadataRoute } from "next";

import { departementParCode } from "@/features/kit-communication/domain/departements-kit";
import {
  KIT_COLLECTIVITES_URL,
  KIT_RETOUR_EXPERIENCE_PUY_DE_DOME_URL,
  KIT_TERRITOIRE_URL,
  OUTILS_LIVRES,
  urlKitTerritoire,
  urlOutilKit,
} from "@/features/kit-communication/domain/kit-routes";
import { getAllDepartements, getAllEpcis, getAllCommunes } from "@/features/seo";
import { isVulnerabiliteRgaActive } from "@/features/vulnerabilite-rga/domain/value-objects/vulnerabilite-disponibilite";
import { COMPRENDRE_RGA_URL } from "@/features/vulnerabilite-rga/domain/value-objects/vulnerabilite-routes";

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL || "https://fonds-prevention-argile.beta.gouv.fr";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();

  // Pages statiques principales
  const staticPages: MetadataRoute.Sitemap = [
    {
      url: BASE_URL,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${BASE_URL}/simulateur`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.9,
    },
    {
      url: `${BASE_URL}/evolutions-du-dispositif`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.8,
    },
    {
      url: `${BASE_URL}/connexion`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.5,
    },
    {
      url: `${BASE_URL}/mentions-legales`,
      lastModified: now,
      changeFrequency: "yearly",
      priority: 0.2,
    },
    {
      url: `${BASE_URL}/politique-confidentialite`,
      lastModified: now,
      changeFrequency: "yearly",
      priority: 0.2,
    },
    {
      url: `${BASE_URL}/cgu`,
      lastModified: now,
      changeFrequency: "yearly",
      priority: 0.2,
    },
    {
      url: `${BASE_URL}/accessibilite`,
      lastModified: now,
      changeFrequency: "yearly",
      priority: 0.2,
    },
    {
      url: `${BASE_URL}/documentation/integration-iframe`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.4,
    },
    {
      url: `${BASE_URL}${KIT_COLLECTIVITES_URL}`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: `${BASE_URL}${KIT_TERRITOIRE_URL}`,
      lastModified: now,
      changeFrequency: "monthly",
      priority: 0.6,
    },
    {
      url: `${BASE_URL}${KIT_RETOUR_EXPERIENCE_PUY_DE_DOME_URL}`,
      lastModified: now,
      changeFrequency: "yearly",
      priority: 0.4,
    },
    // Page 404 tant que le simulateur de vulnérabilité est hors production (ADR-0030).
    ...(isVulnerabiliteRgaActive()
      ? [
          {
            url: `${BASE_URL}${COMPRENDRE_RGA_URL}`,
            lastModified: now,
            changeFrequency: "monthly" as const,
            priority: 0.7,
          },
        ]
      : []),
  ];

  // Pages travaux-eligibles
  const travauxEligibles = [
    "dispositif-infiltration-eaux",
    "drainage-eaux-deportees",
    "installation-ecran-anti-racine",
    "pose-canalisation-evacuation-eaux-pluviales",
    "pose-membrane-impermeabilite",
    "pose-trottoir-impermeable-peripherique",
    "reperage-fuite-reseaux-eaux",
    "suppression-systemes-racinaires",
    "test-permeabilite-sol",
  ];

  const travauxPages: MetadataRoute.Sitemap = travauxEligibles.map((slug) => ({
    url: `${BASE_URL}/travaux-eligibles/${slug}`,
    lastModified: now,
    changeFrequency: "monthly",
    priority: 0.6,
  }));

  // Page index RGA
  const rgaIndex: MetadataRoute.Sitemap = [
    {
      url: `${BASE_URL}/rga`,
      lastModified: now,
      changeFrequency: "weekly",
      priority: 0.9,
    },
  ];

  // Pages départements
  const departements = getAllDepartements();
  const departementsPages: MetadataRoute.Sitemap = departements.map((departement) => ({
    url: `${BASE_URL}/rga/departement/${departement.slug}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  // Pages EPCI
  const epcis = getAllEpcis();
  const epcisPages: MetadataRoute.Sitemap = epcis.map((epci) => ({
    url: `${BASE_URL}/rga/epci/${epci.slug}`,
    lastModified: now,
    changeFrequency: "weekly",
    priority: 0.7,
  }));

  // Pages communes
  const communes = getAllCommunes();
  const communesPages: MetadataRoute.Sitemap = communes.map((commune) => ({
    url: `${BASE_URL}/rga/commune/${commune.slug}`,
    lastModified: now,
    changeFrequency: "monthly",
    priority: 0.6,
  }));

  // Kits des départements pilotes : les seuls kits de territoire indexés.
  const kitsDepartements: MetadataRoute.Sitemap = departements.flatMap((departement) => {
    const territoire = departementParCode(departement.code);
    return territoire
      ? [
          {
            url: `${BASE_URL}${urlKitTerritoire(territoire)}`,
            lastModified: now,
            changeFrequency: "monthly" as const,
            priority: 0.5,
          },
        ]
      : [];
  });

  // Pages génériques des outils du kit ; leurs versions par territoire ne sont pas indexées.
  const outilsKit: MetadataRoute.Sitemap = OUTILS_LIVRES.map((outil) => ({
    url: `${BASE_URL}${urlOutilKit(outil)}`,
    lastModified: now,
    changeFrequency: "monthly",
    priority: 0.5,
  }));

  return [
    ...staticPages,
    ...travauxPages,
    ...rgaIndex,
    ...departementsPages,
    ...epcisPages,
    ...communesPages,
    ...kitsDepartements,
    ...outilsKit,
  ];
}
