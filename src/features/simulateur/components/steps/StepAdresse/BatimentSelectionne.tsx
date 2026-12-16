"use client";

import { getRgaRiskLevel, type BuildingData } from "@/shared/services/bdnb";
import { ALEA_COLORS } from "@/features/rga-map";

const ALEA_CONFIG = {
  fort: { label: "ALÉA FORT", bgColor: ALEA_COLORS.fort },
  moyen: { label: "ALÉA MOYEN", bgColor: ALEA_COLORS.moyen },
  faible: { label: "ALÉA FAIBLE", bgColor: ALEA_COLORS.faible },
  nul: { label: "HORS ZONE", bgColor: "var(--background-contrast-grey)" },
} as const;

const ZONE_DU_BATIMENT = {
  fort: "en zone d'aléa fort",
  moyen: "en zone d'aléa moyen",
  faible: "en zone d'aléa faible",
  nul: "hors zone d'exposition",
} as const;

interface BatimentSelectionneProps {
  batiment: BuildingData;
  /** Adresse recherchée, quand la BDNB n'en connaît pas pour ce bâtiment. */
  adresseRecherchee: string;
}

/** C'est l'adresse du bâtiment cliqué qui est enregistrée, pas celle recherchée : l'usager doit la voir. */
export function BatimentSelectionne({ batiment, adresseRecherchee }: BatimentSelectionneProps) {
  // Un aléa indéterminé n'est pas « hors zone » : pas de badge, l'alerte de la carte en parle.
  const niveau = getRgaRiskLevel(batiment.aleaArgiles);
  const alea = batiment.aleaIndetermine ? null : ALEA_CONFIG[niveau];
  // La parcelle ne fait que relever : un aléa relevé n'est jamais « hors zone ».
  const releve = alea && batiment.aleaReleveParParcelle && niveau !== "nul";

  return (
    <div className="flex flex-wrap items-center gap-2 fr-mt-2w" aria-live="polite">
      <span className="fr-badge fr-badge--success">{batiment.adresse || adresseRecherchee}</span>
      {alea && (
        <span
          className="fr-badge fr-badge--no-icon text-(--text-default-grey)"
          style={{ backgroundColor: alea.bgColor }}>
          {alea.label}
        </span>
      )}
      {releve && (
        <div className="fr-alert fr-alert--info fr-alert--sm w-full">
          <p>
            Votre bâtiment est {ZONE_DU_BATIMENT[getRgaRiskLevel(batiment.aleaAuPoint ?? null)]}, mais votre parcelle
            touche une zone d&apos;aléa {niveau}. Nous retenons la zone la plus exposée de la parcelle.
          </p>
        </div>
      )}
    </div>
  );
}
