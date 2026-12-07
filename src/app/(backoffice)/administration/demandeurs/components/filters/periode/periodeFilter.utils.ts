import type { UserWithParcoursDetails } from "@/features/backoffice";
import {
  PERIODES,
  SERVICE_START_DATE,
  type PeriodeId,
} from "@/features/backoffice/administration/tableau-de-bord/domain/types/tableau-de-bord.types";
import {
  debutDuPas,
  pasSuivant,
  type FenetreEvolution,
  type GranulariteEvolution,
} from "@/shared/utils/evolution-temporelle";

/** Date de début pour une période donnée ("tout" et périodes inconnues → début du service). */
export function getDateDebutPeriode(periodeId: PeriodeId, maintenant: Date = new Date()): Date {
  const periode = PERIODES.find((p) => p.id === periodeId);
  if (!periode || periode.jours === null) {
    return SERVICE_START_DATE;
  }
  return new Date(maintenant.getTime() - periode.jours * 24 * 60 * 60 * 1000);
}

/** Filtre les utilisateurs dont le parcours (ou le compte, à défaut) a été créé dans la période. */
export function filterUsersByPeriode(
  users: UserWithParcoursDetails[],
  periodeId: PeriodeId
): UserWithParcoursDetails[] {
  const dateDebut = getDateDebutPeriode(periodeId);
  return users.filter((u) => {
    const createdAt = u.parcours?.createdAt ?? u.user.createdAt;
    return createdAt >= dateDebut;
  });
}

/** Pas du graphique d'évolution, aligné sur `getGranulariteForPeriode` des graphiques Matomo. */
export function getGranulariteEvolution(periodeId: PeriodeId): GranulariteEvolution {
  if (periodeId === "90j" || periodeId === "6m") return "semaine";
  if (periodeId === "12m" || periodeId === "tout") return "mois";
  return "jour";
}

/** Fenêtre du graphique d'évolution : glissante au jour, en semaines ou mois complets au-delà. */
export function getFenetreEvolution(periodeId: PeriodeId, maintenant: Date = new Date()): FenetreEvolution {
  const granularite = getGranulariteEvolution(periodeId);
  const debutPeriode = getDateDebutPeriode(periodeId, maintenant);
  if (granularite === "jour") {
    return { granularite, debut: debutPeriode, fin: pasSuivant(debutDuPas(maintenant, "jour"), "jour") };
  }
  // Un pas partiel ferait croire à une chute : le premier est pris en entier, celui en cours écarté.
  const debut = debutDuPas(debutPeriode, granularite);
  return {
    granularite,
    debut: debut < SERVICE_START_DATE ? SERVICE_START_DATE : debut,
    fin: debutDuPas(maintenant, granularite),
  };
}
