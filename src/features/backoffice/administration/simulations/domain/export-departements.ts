import type { LigneCommuneSimulations, LigneDepartementSimulations } from "./simulations-stats.types";

const ENTETES = [
  "Code",
  "Département",
  "Pilote",
  "Simulations",
  "Éligibles",
  "Taux d'éligibilité (%)",
  "Premier motif d'inéligibilité",
];

function champCsv(valeur: string | number): string {
  const texte = String(valeur);
  return /[";\r\n]/.test(texte) ? `"${texte.replace(/"/g, '""')}"` : texte;
}

// Point-virgule et BOM : c'est ce qu'Excel attend pour ouvrir un CSV français sans assistant d'import.
export function versCsvDepartementsSimulations(lignes: LigneDepartementSimulations[]): string {
  const corps = lignes.map((l) =>
    [
      l.codeDepartement,
      l.nomDepartement,
      l.pilote ? "Oui" : "Non",
      l.simulations,
      l.eligibles,
      l.tauxEligibilite,
      l.premierMotif ?? "",
    ]
      .map(champCsv)
      .join(";")
  );
  return "﻿" + [ENTETES.map(champCsv).join(";"), ...corps].join("\r\n") + "\r\n";
}

const ENTETES_COMMUNES = [
  "Code INSEE",
  "Commune",
  "Département",
  "Simulations",
  "Éligibles",
  "Taux d'éligibilité (%)",
  "Premier motif d'inéligibilité",
];

export function versCsvCommunesSimulations(lignes: LigneCommuneSimulations[]): string {
  const corps = lignes.map((l) =>
    [
      l.codeCommune,
      l.nomCommune,
      l.codeDepartement,
      l.simulations,
      l.eligibles,
      l.tauxEligibilite,
      l.premierMotif ?? "",
    ]
      .map(champCsv)
      .join(";")
  );
  return "\uFEFF" + [ENTETES_COMMUNES.map(champCsv).join(";"), ...corps].join("\r\n") + "\r\n";
}
