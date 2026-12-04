export interface TerritoireKit {
  type: "commune" | "departement" | "epci";
  nom: string;
  code: string;
  codesPostaux?: string[];
  codesDepartement: string[];
}

const NATURES = { commune: "Commune", departement: "Département", epci: "EPCI" };

/** Libellé d'une proposition et du champ une fois le territoire choisi : la nature entre parenthèses. */
export function libelleTerritoire(territoire: TerritoireKit): string {
  const nature = NATURES[territoire.type];
  const codesPostaux = territoire.codesPostaux?.join(", ");
  return `${territoire.nom} (${codesPostaux ? `${nature} - ${codesPostaux}` : nature})`;
}

const ORDRE_ALPHANUMERIQUE = new Intl.Collator("fr", { numeric: true, sensitivity: "base" });

/** Ordre d'affichage : alphanumérique sur le nom, le code départageant les homonymes. */
export function trierTerritoires(territoires: TerritoireKit[]): TerritoireKit[] {
  return [...territoires].sort(
    (a, b) => ORDRE_ALPHANUMERIQUE.compare(a.nom, b.nom) || ORDRE_ALPHANUMERIQUE.compare(a.code, b.code)
  );
}
