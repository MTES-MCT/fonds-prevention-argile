import { getDepartementName } from "@/shared/constants/departements.constants";

export interface TerritoireKit {
  type: "commune" | "epci";
  nom: string;
  code: string;
  codePostal?: string;
  codesDepartement: string[];
}

export function libelleChamp(territoire: TerritoireKit): string {
  return territoire.type === "commune" && territoire.codePostal
    ? `${territoire.nom} (${territoire.codePostal})`
    : territoire.nom;
}

export function precisionTerritoire(territoire: TerritoireKit): string {
  const departements = territoire.codesDepartement.map(getDepartementName).join(", ");

  if (territoire.type === "epci") {
    return `Intercommunalité · ${departements}`;
  }
  return [territoire.codePostal, departements].filter(Boolean).join(" · ");
}
