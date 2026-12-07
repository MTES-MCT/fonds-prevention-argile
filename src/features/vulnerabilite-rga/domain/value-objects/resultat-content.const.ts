/**
 * Textes de l'écran de résultat partagés entre le rendu HTML (`CalloutExpertRga`,
 * `ComprendreSourcesVulnerabilite`) et le PDF téléchargeable (`VulnerabilitePdfDocument`),
 * pour que les deux rendus ne puissent pas diverger.
 */

export const CALLOUT_EXPERT_TITLE = "Comment réduire cette vulnérabilité ?";
const CALLOUT_EXPERT_TEXT_BASE =
  "Ce simulateur donne une estimation simplifiée, pas un diagnostic. Pour évaluer précisément la vulnérabilité de " +
  "votre logement et prioriser les travaux, rapprochez-vous d'un expert RGA afin de réaliser un diagnostic de vulnérabilité.";
const CALLOUT_EXPERT_TEXT_FONDS =
  "C'est justement à cela que sert le Fonds Prévention Argile : il peut financer en partie ce diagnostic de vulnérabilité approfondi par un expert en RGA.";

// La promesse de financement ne vaut que pour un logement qui remplit les critères du fonds.
export function getCalloutExpertTexte(eligibleFonds: boolean): string {
  return eligibleFonds ? `${CALLOUT_EXPERT_TEXT_BASE}\n${CALLOUT_EXPERT_TEXT_FONDS}` : CALLOUT_EXPERT_TEXT_BASE;
}

export const SOURCES_VULNERABILITE_TITRE = "Comprendre les sources de vulnérabilité";
export const SOURCES_VULNERABILITE_INTRO =
  "Le retrait-gonflement des argiles (RGA) fragilise les maisons individuelles quand le sol argileux se rétracte " +
  "en période sèche puis regonfle avec l'humidité.";
export const SOURCES_VULNERABILITE_CHAPO = "Trois sources de vulnérabilité :";
export const SOURCES_VULNERABILITE_ITEMS: { label: string; texte: string }[] = [
  {
    label: "Le sol",
    texte: "l'aléa argileux de votre terrain — on ne peut pas agir dessus, les solutions ne sont pas encore éprouvées.",
  },
  {
    label: "Le bâtiment",
    texte: "notamment les fondations — des travaux efficaces mais coûteux, à réserver à un diagnostic d'expert.",
  },
  {
    label: "L'environnement proche",
    texte:
      "gestion de l'eau et de la végétation autour de la maison — c'est là que des gestes simples, à moindre " +
      "coût, ont le plus d'impact. C'est le cœur de ce simulateur.",
  },
];

export const PROFESSIONNELS_TITRE = "Vers quels professionnels vous tourner ?";
export const PROFESSIONNELS_INTRO = "Selon les points identifiés sur votre logement, vous pouvez faire appel à\u00a0:";

export type ProfessionnelId = "expert" | "geotechnique" | "structures" | "hydrologue" | "paysagiste" | "architecte";

export const PROFESSIONNELS_ITEMS: { id: ProfessionnelId; label: string; description: string }[] = [
  {
    id: "expert",
    label: "Expert technique",
    description:
      "Évalue l'état de la maison et l'origine des fissures. Votre assureur peut vous recommander un expert compétent en RGA.",
  },
  {
    id: "geotechnique",
    label: "Bureau d'études en géotechnique",
    description: "Étudie le sol sous la maison, sa nature et sa sensibilité à l'eau, avant des travaux de fondations.",
  },
  {
    id: "structures",
    label: "Bureau d'études structures",
    description: "Vérifie la solidité de la maison et conçoit les renforcements des fondations ou des murs.",
  },
  {
    id: "hydrologue",
    label: "Hydrologue, hydrogéologue",
    description: "Étudie la circulation de l'eau autour de la maison\u00a0: ruissellement, nappe, drainage.",
  },
  {
    id: "paysagiste",
    label: "Paysagiste",
    description: "Vous conseille sur les arbres et les haies à garder, à tailler ou à éloigner de la maison.",
  },
  {
    id: "architecte",
    label: "Architecte",
    description: "Conçoit et coordonne les travaux sur la maison, et prépare les autorisations d'urbanisme.",
  },
];
