import { cookies } from "next/headers";
import { getCurrentUser } from "./user.service";
import { getDefaultRedirect } from "./redirects.service";
import { estCheminInterne } from "../utils/chemin-interne.utils";
import { isValidRole } from "../utils/validation.utils";
import { COOKIE_NAMES } from "../domain/value-objects/constants";
import { ROUTES } from "../domain/value-objects/configs/routes.config";
import { UserRole } from "@/shared/domain/value-objects/user-role.enum";

// Tranché par la page et non par le middleware : seul getCurrentUser relit la base (agent désactivé, supprimé, sans rôle).
export async function destinationSiDejaConnecte(): Promise<string | null> {
  const user = await getCurrentUser();
  if (!user || !isValidRole(user.role)) return null;

  const redirectTo = (await cookies()).get(COOKIE_NAMES.REDIRECT_TO)?.value;

  // Cookie non signé : une valeur qui sortirait du site retombe sur la redirection par défaut.
  if (estCheminInterne(redirectTo)) {
    const versAdministration = redirectTo.startsWith(ROUTES.backoffice.administration.root);
    return user.role === UserRole.AMO && versAdministration ? ROUTES.backoffice.espaceAgent.root : redirectTo;
  }

  return getDefaultRedirect(user.role);
}
