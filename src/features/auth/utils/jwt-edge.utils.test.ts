import { describe, it, expect, vi, afterEach } from "vitest";
import { createToken, verifyToken } from "./jwt.utils";
import { verifierSessionEdge } from "./jwt-edge.utils";
import { AUTH_METHODS, ROLES } from "../domain/value-objects/constants";
import type { JWTPayload } from "../domain/entities";

const PAYLOAD: JWTPayload = {
  userId: "agent-123",
  role: ROLES.AMO,
  authMethod: AUTH_METHODS.PROCONNECT,
  proConnectAcr: "eidas1-mfa",
  exp: Date.now() + 3600000,
  iat: Date.now(),
};

function remplacerCharge(jeton: string, charge: object): string {
  const [entete, , signature] = jeton.split(".");
  return `${entete}.${Buffer.from(JSON.stringify(charge)).toString("base64url")}.${signature}`;
}

describe("verifierSessionEdge — même verdict que verifyToken, sans crypto Node", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("accepte un jeton signé avec le secret courant", async () => {
    expect(await verifierSessionEdge(createToken(PAYLOAD))).toMatchObject({ userId: "agent-123" });
  });

  it("refuse un jeton signé avant la rotation du secret", async () => {
    const jeton = createToken(PAYLOAD);
    vi.stubEnv("JWT_SECRET", "nouveau-secret-apres-rotation-de-32-car");

    expect(verifyToken(jeton)).toBeNull();
    expect(await verifierSessionEdge(jeton)).toBeNull();
  });

  it("refuse une charge utile modifiée après signature", async () => {
    const jeton = remplacerCharge(createToken(PAYLOAD), { ...PAYLOAD, role: ROLES.SUPER_ADMINISTRATEUR });

    expect(await verifierSessionEdge(jeton)).toBeNull();
  });

  it("refuse un jeton expiré (exp en millisecondes, comme à l'émission)", async () => {
    expect(await verifierSessionEdge(createToken({ ...PAYLOAD, exp: Date.now() - 1000 }))).toBeNull();
  });

  it("refuse un jeton non signé (alg none)", async () => {
    const entete = Buffer.from(JSON.stringify({ alg: "none", typ: "JWT" })).toString("base64url");
    const charge = Buffer.from(JSON.stringify(PAYLOAD)).toString("base64url");

    expect(await verifierSessionEdge(`${entete}.${charge}.`)).toBeNull();
  });

  it.each(["", "abc", "a.b.c"])("refuse un jeton illisible (%j) sans lever", async (jeton) => {
    expect(await verifierSessionEdge(jeton)).toBeNull();
  });

  it("lève quand JWT_SECRET manque, au lieu de déconnecter tout le monde en silence", async () => {
    const jeton = createToken(PAYLOAD);
    vi.stubEnv("JWT_SECRET", "");

    await expect(verifierSessionEdge(jeton)).rejects.toThrow(/JWT_SECRET absent ou trop court/);
  });
});
