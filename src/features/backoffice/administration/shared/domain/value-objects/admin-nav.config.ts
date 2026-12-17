import { UserRole } from "@/shared/domain/value-objects";
import { isVulnerabiliteRgaActive } from "@/features/vulnerabilite-rga/domain/value-objects/vulnerabilite-disponibilite";

export interface AdminNavTab {
  id: string;
  label: string;
  href: string;
  icon: string;
  /** Rôles minimum requis pour voir l'onglet. Si absent, visible par tous les rôles ayant accès au backoffice. */
  minRoles?: UserRole[];
  /** Onglet d'une feature non déployée partout : masqué là où elle est inactive. Si absent, toujours disponible. */
  estDisponible?: () => boolean;
  /** Rangé dans le menu déroulant « Outils » au lieu de la rangée : douze onglets à plat ne tenaient plus. */
  dansOutils?: boolean;
}

/**
 * Onglets de navigation horizontale pour l'administration
 */
export const ADMIN_NAV_TABS: AdminNavTab[] = [
  {
    id: "tableau-de-bord",
    label: "Tableau de bord",
    href: "/administration",
    icon: "fr-icon-dashboard-3-line",
  },
  {
    id: "acquisition",
    label: "Acquisition",
    href: "/administration/acquisition",
    icon: "fr-icon-line-chart-line",
  },
  {
    id: "demandeurs",
    label: "Demandeurs",
    href: "/administration/demandeurs",
    icon: "fr-icon-user-fill",
  },
  {
    id: "simulations",
    label: "Simulations",
    href: "/administration/simulations",
    icon: "fr-icon-survey-line",
  },
  {
    id: "vulnerabilite",
    label: "Vulnérabilité",
    href: "/administration/vulnerabilite",
    icon: "fr-icon-alert-line",
    estDisponible: isVulnerabiliteRgaActive,
  },
  {
    id: "structures",
    label: "Structures",
    href: "/administration/structures",
    icon: "fr-icon-community-line",
    minRoles: [UserRole.SUPER_ADMINISTRATEUR, UserRole.ADMINISTRATEUR],
  },
  {
    id: "agents",
    label: "Agents",
    href: "/administration/agents",
    icon: "fr-icon-team-fill",
    minRoles: [UserRole.SUPER_ADMINISTRATEUR],
  },
  {
    id: "commentaires",
    label: "Notes",
    href: "/administration/commentaires",
    icon: "fr-icon-chat-3-line",
    minRoles: [UserRole.SUPER_ADMINISTRATEUR],
    dansOutils: true,
  },
  {
    id: "activite",
    label: "Activité",
    href: "/administration/activite",
    icon: "fr-icon-pulse-line",
  },
  {
    id: "satisfaction",
    label: "Satisfaction",
    href: "/administration/satisfaction",
    icon: "fr-icon-thumb-up-line",
  },
  {
    id: "synchronisations",
    label: "Synchros",
    href: "/administration/synchronisations",
    icon: "fr-icon-refresh-line",
    minRoles: [UserRole.SUPER_ADMINISTRATEUR],
    dansOutils: true,
  },
  {
    id: "diagnostics",
    label: "Diagnostics DN",
    href: "/administration/diagnostics",
    icon: "fr-icon-stethoscope-line",
    minRoles: [UserRole.SUPER_ADMINISTRATEUR],
    dansOutils: true,
  },
  {
    id: "audit-pages",
    label: "Audit des pages",
    href: "/administration/audit-pages",
    icon: "fr-icon-seo-line",
    minRoles: [UserRole.SUPER_ADMINISTRATEUR],
    dansOutils: true,
  },
];
