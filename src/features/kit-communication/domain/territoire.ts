import { getDepartementName } from "@/shared/constants/departements.constants";

export interface TerritoireKit {
  type: "commune" | "departement" | "epci";
  nom: string;
  code: string;
  codePostal?: string;
  codesDepartement: string[];
}

export function libelleChamp(territoire: TerritoireKit): string {
  if (territoire.type === "departement") {
    return `${territoire.nom} (${territoire.code})`;
  }
  return territoire.type === "commune" && territoire.codePostal
    ? `${territoire.nom} (${territoire.codePostal})`
    : territoire.nom;
}

export function precisionTerritoire(territoire: TerritoireKit): string {
  if (territoire.type === "departement") {
    return `Département · ${territoire.code}`;
  }

  const departements = territoire.codesDepartement.map(getDepartementName).join(", ");
  if (territoire.type === "epci") {
    return `Intercommunalité · ${departements}`;
  }
  return [territoire.codePostal, departements].filter(Boolean).join(" · ");
}
