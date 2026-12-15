import { compactVerify } from "jose";
import type { JWTPayload } from "../domain/entities";
import { lireJwtSecret } from "./jwt-secret.utils";

const ENCODEUR = new TextEncoder();
const DECODEUR = new TextDecoder();

// Même verdict que verifyToken (HS256, `exp` en millisecondes), en WebCrypto : le middleware tourne en Edge.
export async function verifierSessionEdge(token: string): Promise<JWTPayload | null> {
  // Hors du try, comme verifyToken : un secret manquant doit casser bruyamment.
  const secret = ENCODEUR.encode(lireJwtSecret());
  try {
    const cle = await crypto.subtle.importKey("raw", secret, { name: "HMAC", hash: "SHA-256" }, false, ["verify"]);
    const { payload } = await compactVerify(token, cle, { algorithms: ["HS256"] });
    const decoded = JSON.parse(DECODEUR.decode(payload)) as JWTPayload;
    if (decoded.exp && decoded.exp < Date.now()) return null;

    return decoded;
  } catch {
    return null;
  }
}
