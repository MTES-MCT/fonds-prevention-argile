import { getRgaRiskLevel, type BuildingData } from "@/shared/services/bdnb";

const ZONE_DU_BATIMENT = {
  fort: "en zone d'aléa fort",
  moyen: "en zone d'aléa moyen",
  faible: "en zone d'aléa faible",
  nul: "hors zone d'exposition",
} as const;

interface AlerteAleaReleveProps {
  batiment: BuildingData;
  className?: string;
}

/** Dit pourquoi l'aléa retenu est plus fort que celui du bâtiment : la carte montre l'un, le badge l'autre. */
export function AlerteAleaReleve({ batiment, className = "" }: AlerteAleaReleveProps) {
  const niveau = getRgaRiskLevel(batiment.aleaArgiles);
  // La parcelle ne fait que relever : un aléa relevé n'est jamais « hors zone ».
  if (batiment.aleaIndetermine || !batiment.aleaReleveParParcelle || niveau === "nul") return null;

  return (
    <div className={`fr-alert fr-alert--info fr-alert--sm ${className}`}>
      <p>
        Votre bâtiment est {ZONE_DU_BATIMENT[getRgaRiskLevel(batiment.aleaAuPoint ?? null)]}, mais votre parcelle est en
        partie en zone d&apos;aléa {niveau}. Nous retenons la zone la plus exposée de la parcelle.
      </p>
    </div>
  );
}
