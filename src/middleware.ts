import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

// Tous les imports depuis edge.ts
import {
  COOKIE_NAMES,
  PUBLIC_ROUTES,
  DEFAULT_REDIRECTS,
  SESSION_DURATION,
  getCookieOptions,
  verifierSessionEdge,
  isProtectedRoute,
  ROUTES,
  estSessionConforme,
} from "@/features/auth/edge";

/**
 * Middleware de gestion de l'authentification
 *
 * Responsabilités :
 * - Vérifier que l'utilisateur est authentifié (session valide)
 * - Rediriger vers la page de connexion si non authentifié
 * - Effacer une session mal signée, expirée ou sans preuve MFA
 *
 * Note : Les autorisations (rôles) sont gérées par les pages elles-mêmes
 * via les composants AccesNonAutorise pour une meilleure UX
 */
export async function middleware(request: NextRequest) {
  const path = request.nextUrl.pathname;

  // Ne pas intercepter les routes API FranceConnect
  if (PUBLIC_ROUTES.franceConnectApi.some((route) => path.startsWith(route))) {
    return NextResponse.next();
  }

  // Ne pas intercepter les routes API ProConnect
  if (PUBLIC_ROUTES.proConnectApi.some((route) => path.startsWith(route))) {
    return NextResponse.next();
  }

  // Vérifier le type de route
  const isProtected = isProtectedRoute(path);

  // Récupérer le cookie de session
  const session = request.cookies.get(COOKIE_NAMES.SESSION)?.value;

  // Si route protégée et pas de session -> rediriger vers connexion
  if (isProtected && !session) {
    return redirigerVersConnexion(request, path);
  }

  // Si on a une session, gérer les redirections
  if (session) {
    // Signature vérifiée : une session signée avec un ancien JWT_SECRET est effacée, pas gardée jusqu'à expiration.
    const payload = await verifierSessionEdge(session);
    if (!estSessionConforme(payload)) {
      return effacerSession(isProtected ? redirigerVersConnexion(request, path) : NextResponse.next());
    }

    // Récupérer le rôle depuis un cookie dédié, sinon depuis le JWT (rétrocompatibilité)
    const role = request.cookies.get(COOKIE_NAMES.SESSION_ROLE)?.value ?? payload?.role;

    if (!role && isProtected) {
      return effacerSession(NextResponse.redirect(new URL(DEFAULT_REDIRECTS.login, request.url)));
    }

    // Pas de renvoi d'une page de connexion vers l'espace ici : la page le décide en relisant l'agent en base.
  }

  return NextResponse.next();
}

function redirigerVersConnexion(request: NextRequest, path: string): NextResponse {
  const isBackofficeRoute =
    path.startsWith(ROUTES.backoffice.administration.root) || path.startsWith(ROUTES.backoffice.espaceAgent.root);
  const loginUrl = isBackofficeRoute ? ROUTES.connexion.agent : ROUTES.connexion.particulier;

  const response = NextResponse.redirect(new URL(loginUrl, request.url));

  // Sauvegarder l'URL demandée pour rediriger après connexion
  response.cookies.set(COOKIE_NAMES.REDIRECT_TO, path, getCookieOptions(SESSION_DURATION.redirectCookie));

  return response;
}

function effacerSession(response: NextResponse): NextResponse {
  response.cookies.delete(COOKIE_NAMES.SESSION);
  response.cookies.delete(COOKIE_NAMES.SESSION_ROLE);
  response.cookies.delete(COOKIE_NAMES.SESSION_AUTH);
  return response;
}

// Configuration du middleware
export const config = {
  matcher: [
    /*
     * Match toutes les routes SAUF :
     * - _next/static (fichiers statiques)
     * - _next/image (optimisation d'images)
     * - favicon.ico, sitemap.xml, robots.txt
     * - fichiers images et fonts
     */
    "/((?!_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|.*\\.(?:png|jpg|jpeg|svg|gif|ico|webp|woff|woff2)$).*)",
  ],
};
