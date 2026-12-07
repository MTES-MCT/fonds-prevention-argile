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
export const PROFESSIONNELS_INTRO = "Selon les points identifiés sur votre logement, vous pouvez faire appel à :";
export const PROFESSIONNELS_ITEMS: { label: string; precision?: string }[] = [
  { label: "Expert technique", precision: "votre assureur peut vous recommander un expert compétent en RGA" },
  { label: "Bureau d'études en géotechnique" },
  { label: "Bureau d'études structures" },
  { label: "Hydrologue, hydrogéologue" },
  { label: "Paysagiste" },
  { label: "Architecte" },
];

export function libelleProfessionnel(item: { label: string; precision?: string }): string {
  return item.precision ? `${item.label} (${item.precision})` : item.label;
}
