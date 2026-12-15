import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("./user.service", () => ({ getCurrentUser: vi.fn() }));

import { cookies } from "next/headers";
import { getCurrentUser } from "./user.service";
import { destinationSiDejaConnecte } from "./deja-connecte.service";
import { COOKIE_NAMES } from "../domain/value-objects/constants";
import { UserRole } from "@/shared/domain/value-objects/user-role.enum";

function connecte(role: UserRole | null, redirectTo?: string) {
  vi.mocked(getCurrentUser).mockResolvedValue(role ? ({ id: "u", role } as never) : null);
  vi.mocked(cookies).mockResolvedValue({
    get: (nom: string) => (nom === COOKIE_NAMES.REDIRECT_TO && redirectTo ? { value: redirectTo } : undefined),
  } as never);
}

describe("destinationSiDejaConnecte — page de connexion visitée avec une session", () => {
  beforeEach(() => vi.clearAllMocks());

  it("session refusée (agent désactivé, supprimé, sans rôle, ou mal signée) → la page s'affiche", async () => {
    connecte(null, "/administration");

    expect(await destinationSiDejaConnecte()).toBeNull();
  });

  it.each([
    [UserRole.PARTICULIER, "/mon-compte"],
    [UserRole.AMO, "/espace-agent"],
    [UserRole.ADMINISTRATEUR, "/administration"],
  ])("%s connecté → son espace, selon le rôle relu en base", async (role, espace) => {
    connecte(role);

    expect(await destinationSiDejaConnecte()).toBe(espace);
  });

  it("adresse de retour interne → suivie", async () => {
    connecte(UserRole.PARTICULIER, "/mon-compte/simulation");

    expect(await destinationSiDejaConnecte()).toBe("/mon-compte/simulation");
  });

  it("AMO avec adresse de retour vers /administration → renvoyé vers l'espace agent", async () => {
    connecte(UserRole.AMO, "/administration");

    expect(await destinationSiDejaConnecte()).toBe("/espace-agent");
  });

  it.each(["https://site-pirate.example/", "//site-pirate.example", "/\\site-pirate.example"])(
    "adresse de retour hors du site (%s) → redirection par défaut, jamais vers l'extérieur",
    async (destination) => {
      connecte(UserRole.PARTICULIER, destination);

      expect(await destinationSiDejaConnecte()).toBe("/mon-compte");
    }
  );
});
