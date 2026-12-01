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

const ORDRE_ALPHANUMERIQUE = new Intl.Collator("fr", { numeric: true, sensitivity: "base" });

/** Ordre d'affichage : alphanumérique sur le nom, le code départageant les homonymes. */
export function trierTerritoires(territoires: TerritoireKit[]): TerritoireKit[] {
  return [...territoires].sort(
    (a, b) => ORDRE_ALPHANUMERIQUE.compare(a.nom, b.nom) || ORDRE_ALPHANUMERIQUE.compare(a.code, b.code)
  );
}

export interface GroupeTerritoires {
  cle: "departements" | "autres";
  territoires: TerritoireKit[];
}

/** Départements d'un côté, communes et intercommunalités de l'autre ; un groupe vide n'est pas rendu. */
export function grouperTerritoires(territoires: TerritoireKit[]): GroupeTerritoires[] {
  const groupes: GroupeTerritoires[] = [
    { cle: "departements", territoires: territoires.filter(({ type }) => type === "departement") },
    { cle: "autres", territoires: territoires.filter(({ type }) => type !== "departement") },
  ];
  return groupes.filter((groupe) => groupe.territoires.length > 0);
}
