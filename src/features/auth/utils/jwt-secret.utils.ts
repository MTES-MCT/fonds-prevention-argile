// Sans crypto Node : lu aussi par le middleware, qui tourne en Edge.

// Même règle que JWT_SECRET dans env.config.ts, lue à part : getServerEnv exige tout le schéma serveur.
const LONGUEUR_MIN_JWT_SECRET = 32;

export function lireJwtSecret(): string {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < LONGUEUR_MIN_JWT_SECRET) {
    throw new Error(`JWT_SECRET absent ou trop court (${LONGUEUR_MIN_JWT_SECRET} caractères minimum)`);
  }
  return secret;
}
