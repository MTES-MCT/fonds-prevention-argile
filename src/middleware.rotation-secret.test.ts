import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";

// Seuls les cookies côté page et la navigation sont simulés : signature, middleware et gardes sont réels.
vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw Object.assign(new Error("NEXT_REDIRECT"), { digest: `NEXT_REDIRECT;replace;${url};307;` });
  }),
}));
// La session est refusée avant toute lecture en base : un accès au dépôt ferait échouer le test.
vi.mock("@/shared/database", () => ({ db: {} }));
vi.mock("@/shared/database/client", () => ({ db: {} }));
vi.mock("@/shared/database/repositories", () => ({ agentsRepo: {}, userRepo: {} }));
vi.mock("@/features/parcours/core/components/MonCompteClient", () => ({ default: () => null }));
vi.mock("@/features/parcours/dossiers-ds/services/pieces-justificatives.service", () => ({
  getPiecesJustificativesByStep: vi.fn(),
}));
vi.mock("@/app/(backoffice)/administration/tableau-de-bord/TableauDeBord", () => ({ TableauDeBord: () => null }));

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { middleware } from "./middleware";
import { createToken } from "@/features/auth/utils/jwt.utils";
import { AUTH_METHODS, COOKIE_NAMES, ROLES } from "@/features/auth/domain/value-objects/constants";
import MonComptePage from "@/app/(main)/mon-compte/page";
import AdminPage from "@/app/(backoffice)/administration/page";

const ANCIEN_SECRET = "ancien-secret-avant-rotation-32-caracteres";
const NOUVEAU_SECRET = "nouveau-secret-apres-rotation-32-caracteres";

const DEMANDEUR = { userId: "user-1", role: ROLES.PARTICULIER, authMethod: AUTH_METHODS.FRANCECONNECT };
const AGENT = { userId: "agent-1", role: ROLES.AMO, authMethod: AUTH_METHODS.PROCONNECT, proConnectAcr: "eidas1-mfa" };

// Jeton émis avant la rotation, encore dans sa durée de vie : c'est ce que garde le navigateur.
function sessionAvantRotation(charge: object): string {
  vi.stubEnv("JWT_SECRET", ANCIEN_SECRET);
  const jeton = createToken({ ...charge, exp: Date.now() + 3600000, iat: Date.now() } as never);
  vi.stubEnv("JWT_SECRET", NOUVEAU_SECRET);
  return jeton;
}

function requete(chemin: string, jeton: string, role: string): NextRequest {
  return new NextRequest(`https://app.test${chemin}`, {
    headers: { cookie: `${COOKIE_NAMES.SESSION}=${jeton}; ${COOKIE_NAMES.SESSION_ROLE}=${role}` },
  });
}

function cookiesEffaces(res: Response): string[] {
  return res.headers
    .getSetCookie()
    .filter((cookie) => /Expires=Thu, 01 Jan 1970/i.test(cookie) || /Max-Age=0/i.test(cookie))
    .map((cookie) => cookie.split("=")[0]);
}

function poserCookiePage(jeton: string) {
  vi.mocked(cookies).mockResolvedValue({
    get: (nom: string) => (nom === COOKIE_NAMES.SESSION ? { value: jeton } : undefined),
  } as never);
}

async function redirectionDeLaPage(page: () => Promise<unknown>): Promise<string | undefined> {
  await page().catch(() => undefined);
  return vi.mocked(redirect).mock.calls[0]?.[0];
}

describe("rotation de JWT_SECRET — session signée avec l'ancien secret", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => vi.unstubAllEnvs());

  describe.each([
    ["demandeur", DEMANDEUR, "/mon-compte", "/connexion", MonComptePage],
    ["agent", AGENT, "/administration", "/connexion/agent", AdminPage],
  ])("%s", (_profil, charge, espace, connexion, page) => {
    it(`la page ${espace} refuse la session et renvoie vers ${connexion}`, async () => {
      poserCookiePage(sessionAvantRotation(charge));

      expect(await redirectionDeLaPage(page)).toBe(connexion);
    });

    it(`${connexion} efface la session au lieu de renvoyer vers l'espace (pas de boucle)`, async () => {
      const res = await middleware(requete(connexion, sessionAvantRotation(charge), charge.role));

      expect(res.headers.get("location")).toBeNull();
      expect(cookiesEffaces(res)).toEqual(
        expect.arrayContaining([COOKIE_NAMES.SESSION, COOKIE_NAMES.SESSION_ROLE, COOKIE_NAMES.SESSION_AUTH])
      );
    });

    it(`${espace} renvoie vers ${connexion} et efface la session`, async () => {
      const res = await middleware(requete(espace, sessionAvantRotation(charge), charge.role));

      expect(new URL(res.headers.get("location") ?? "").pathname).toBe(connexion);
      expect(cookiesEffaces(res)).toContain(COOKIE_NAMES.SESSION);
    });

    it(`une session signée avec le secret courant est toujours renvoyée de ${connexion} vers son espace`, async () => {
      const jeton = createToken({ ...charge, exp: Date.now() + 3600000, iat: Date.now() } as never);

      const res = await middleware(requete(connexion, jeton, charge.role));

      expect(res.headers.get("location")).not.toBeNull();
      expect(cookiesEffaces(res)).toEqual([]);
    });
  });
});
