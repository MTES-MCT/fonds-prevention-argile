import { ADMIN_ROLES, UserRole } from "@/shared/domain/value-objects";

/** Rôles qui lisent le détail par commune : une petite commune peut ne compter qu'un foyer (ADR-0059). */
export const ROLES_SIMULATIONS_PAR_COMMUNE: UserRole[] = [...ADMIN_ROLES];

export const peutVoirSimulationsParCommune = (role: string | undefined): boolean =>
  ROLES_SIMULATIONS_PAR_COMMUNE.some((admis) => admis === role);
