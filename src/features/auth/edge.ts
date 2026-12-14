/**
 * Exports pour Edge Runtime (middleware)
 * Ne contient AUCUN import de modules Node.js (crypto, fs, etc.)
 */

// Types et constantes (pas de dépendances Node.js)
export * from "./domain/types";
export * from "./domain/entities";
export * from "./domain/value-objects/constants";
export * from "./domain/value-objects/configs/routes.config";
export * from "./domain/value-objects/configs/session.config";
export * from "./domain/value-objects/session-mfa";

// JWT decode uniquement (sans crypto Node.js)
export { decodeToken, isTokenExpired, getRoleFromToken } from "./utils/jwt-decode.utils";

// Vérification de signature en WebCrypto (jose), sans crypto Node.js
export { verifierSessionEdge } from "./utils/jwt-edge.utils";

// Helpers de validation (sans crypto Node.js)
export { isValidRole, isValidAuthMethod, validateSessionCookies } from "./utils/validation.utils";

// Services de routes (compatible Edge Runtime)
export { isAdminRoute, isParticulierRoute, isProtectedRoute, canAccessRoute } from "./services/routes.service";

// Services de redirections (compatible Edge Runtime)
export { getDefaultRedirect, getUnauthorizedRedirect, getPostLoginRedirect } from "./services/redirects.service";

// Permissions (types uniquement pour typage côté client)
export type { AccessCheckResult, AccessCheckOptions } from "./permissions/domain/types";
export { AccessErrorCode } from "./permissions/domain/value-objects/constants";
