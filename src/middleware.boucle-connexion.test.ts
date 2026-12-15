import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { NextRequest } from "next/server";

// Seuls les cookies côté page, la navigation et la base sont simulés : signature, middleware et gardes sont réels.
vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw Object.assign(new Error("NEXT_REDIRECT"), { digest: `NEXT_REDIRECT;replace;${url};307;` });
  }),
}));
const agentsRepo = vi.hoisted(() => ({ findById: vi.fn() }));
vi.mock("@/shared/database", () => ({ db: {}, agentsRepo }));
vi.mock("@/shared/database/client", () => ({ db: {} }));
vi.mock("@/shared/database/repositories", () => ({ agentsRepo, userRepo: {} }));
vi.mock("@/features/parcours/core/components/MonCompteClient", () => ({ default: () => null }));
vi.mock("@/features/parcours/dossiers-ds/services/pieces-justificatives.service", () => ({
  getPiecesJustificativesByStep: vi.fn(),
}));
vi.mock("@/app/(backoffice)/administration/tableau-de-bord/TableauDeBord", () => ({ TableauDeBord: () => null }));
vi.mock("@/app/(main)/connexion/agent/components/ConnexionProConnectClient", () => ({ default: () => null }));
vi.mock("@/app/(main)/connexion/(particulier)/components/ConnexionFranceConnectClient", () => ({
  default: () => null,
}));

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { middleware } from "./middleware";
import { createToken } from "@/features/auth/utils/jwt.utils";
import { AUTH_METHODS, COOKIE_NAMES, ROLES } from "@/features/auth/domain/value-objects/constants";
import MonComptePage from "@/app/(main)/mon-compte/page";
import AdminPage from "@/app/(backoffice)/administration/page";
import ConnexionPage from "@/app/(main)/connexion/(particulier)/page";
import ConnexionAgentPage from "@/app/(main)/connexion/agent/page";

const ANCIEN_SECRET = "ancien-secret-avant-rotation-32-caracteres";
const NOUVEAU_SECRET = "nouveau-secret-apres-rotation-32-caracteres";

const DEMANDEUR = { userId: "user-1", role: ROLES.PARTICULIER, authMethod: AUTH_METHODS.FRANCECONNECT };
const AGENT = { userId: "agent-1", role: ROLES.AMO, authMethod: AUTH_METHODS.PROCONNECT, proConnectAcr: "eidas1-mfa" };
const AGENT_ACTIF = { id: "agent-1", role: ROLES.AMO, desactiveAt: null, entrepriseAmoId: "amo-1" };

function session(charge: object): string {
  return createToken({ ...charge, exp: Date.now() + 3600000, iat: Date.now() } as never);
}

// Jeton émis avant la rotation, encore dans sa durée de vie : c'est ce que garde le navigateur.
function sessionAvantRotation(charge: object): string {
  vi.stubEnv("JWT_SECRET", ANCIEN_SECRET);
  const jeton = session(charge);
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

function poserCookiesPage(valeurs: Record<string, string>) {
  vi.mocked(cookies).mockResolvedValue({
    get: (nom: string) => (valeurs[nom] !== undefined ? { value: valeurs[nom] } : undefined),
  } as never);
}

async function redirectionDeLaPage(page: () => unknown): Promise<string | undefined> {
  await Promise.resolve()
    .then(page)
    .catch(() => undefined);
  return vi.mocked(redirect).mock.calls[0]?.[0];
}

describe("pas de boucle entre la connexion et l'espace", () => {
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => vi.unstubAllEnvs());

  describe.each([
    ["demandeur", DEMANDEUR, "/mon-compte", "/connexion", MonComptePage, ConnexionPage],
    ["agent", AGENT, "/administration", "/connexion/agent", AdminPage, ConnexionAgentPage],
  ])("rotation de JWT_SECRET — %s", (_profil, charge, espace, connexion, page, pageConnexion) => {
    beforeEach(() => vi.mocked(agentsRepo.findById).mockResolvedValue(AGENT_ACTIF as never));

    it(`la page ${espace} refuse la session et renvoie vers ${connexion}`, async () => {
      poserCookiesPage({ [COOKIE_NAMES.SESSION]: sessionAvantRotation(charge) });

      expect(await redirectionDeLaPage(page)).toBe(connexion);
    });

    it(`${connexion} efface la session au lieu de renvoyer vers l'espace`, async () => {
      const res = await middleware(requete(connexion, sessionAvantRotation(charge), charge.role));

      expect(res.headers.get("location")).toBeNull();
      expect(cookiesEffaces(res)).toEqual(
        expect.arrayContaining([COOKIE_NAMES.SESSION, COOKIE_NAMES.SESSION_ROLE, COOKIE_NAMES.SESSION_AUTH])
      );
    });

    it(`la page ${connexion} s'affiche`, async () => {
      poserCookiesPage({ [COOKIE_NAMES.SESSION]: sessionAvantRotation(charge) });

      expect(await redirectionDeLaPage(pageConnexion)).toBeUndefined();
    });

    it(`${espace} renvoie vers ${connexion} et efface la session`, async () => {
      const res = await middleware(requete(espace, sessionAvantRotation(charge), charge.role));

      expect(new URL(res.headers.get("location") ?? "").pathname).toBe(connexion);
      expect(cookiesEffaces(res)).toContain(COOKIE_NAMES.SESSION);
    });

    it(`une session signée avec le secret courant est renvoyée de ${connexion} vers l'espace`, async () => {
      const jeton = session(charge);
      poserCookiesPage({ [COOKIE_NAMES.SESSION]: jeton });

      const res = await middleware(requete(connexion, jeton, charge.role));

      expect(cookiesEffaces(res)).toEqual([]);
      expect(await redirectionDeLaPage(pageConnexion)).toBeDefined();
    });
  });

  describe.each([
    ["désactivé", { ...AGENT_ACTIF, desactiveAt: new Date() }],
    ["supprimé", null],
    ["sans rôle (structure sans habilitation)", { ...AGENT_ACTIF, role: null }],
  ])("agent %s, session bien signée", (_cas, agentEnBase) => {
    beforeEach(() => {
      vi.mocked(agentsRepo.findById).mockResolvedValue(agentEnBase as never);
      poserCookiesPage({ [COOKIE_NAMES.SESSION]: session(AGENT) });
    });

    it("la page /administration renvoie vers /connexion/agent", async () => {
      expect(await redirectionDeLaPage(AdminPage)).toBe("/connexion/agent");
    });

    it("le middleware laisse /connexion/agent s'afficher, sans renvoi vers l'espace", async () => {
      const res = await middleware(requete("/connexion/agent", session(AGENT), AGENT.role));

      expect(res.headers.get("location")).toBeNull();
    });

    it("la page /connexion/agent s'affiche", async () => {
      expect(await redirectionDeLaPage(ConnexionAgentPage)).toBeUndefined();
    });
  });
});
