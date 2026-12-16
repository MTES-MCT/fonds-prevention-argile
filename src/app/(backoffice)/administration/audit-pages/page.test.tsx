import { describe, it, expect, vi, beforeEach } from "vitest";
import { UserRole } from "@/shared/domain/value-objects";

vi.mock("next/navigation", () => ({
  redirect: vi.fn((url: string) => {
    throw new Error(`REDIRECT:${url}`);
  }),
}));

vi.mock("@/features/auth", () => ({
  checkAgentAccess: vi.fn(),
  ROUTES: { connexion: { agent: "/connexion/agent" } },
}));

vi.mock("@/shared/components", () => ({
  AccesNonAutoriseSuperAdmin: function AccesNonAutoriseSuperAdmin() {
    return null;
  },
}));

vi.mock("@/features/seo/components/AuditPagesContenu", () => ({
  ACCROCHE_AUDIT_PAGES: "accroche",
  AuditPagesContenu: function AuditPagesContenu() {
    return null;
  },
}));

import { renderToStaticMarkup } from "react-dom/server";

import AuditPagesAdminPage from "./page";
import { checkAgentAccess } from "@/features/auth";
import { AccesNonAutoriseSuperAdmin } from "@/shared/components";

const grant = (role: UserRole) => ({ hasAccess: true, user: { role } }) as never;

describe("AuditPagesAdminPage — garde de route /administration/audit-pages", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("non authentifié → redirige vers la connexion agent", async () => {
    vi.mocked(checkAgentAccess).mockResolvedValue({ hasAccess: false, errorCode: "NOT_AUTHENTICATED" } as never);
    await expect(AuditPagesAdminPage()).rejects.toThrow("REDIRECT:/connexion/agent");
  });

  it("session refusée (agent désactivé, mauvaise méthode) → écran 403, pas l'outil", async () => {
    vi.mocked(checkAgentAccess).mockResolvedValue({ hasAccess: false, errorCode: "FORBIDDEN" } as never);
    const result = await AuditPagesAdminPage();
    expect(result.type).toBe(AccesNonAutoriseSuperAdmin);
  });

  it.each([
    UserRole.ADMINISTRATEUR,
    UserRole.ANALYSTE,
    UserRole.AMO,
    UserRole.ALLERS_VERS,
    UserRole.AMO_ET_ALLERS_VERS,
    UserRole.PARTICULIER,
  ])("%s → écran 403 qui nomme le rôle super-administrateur", async (role) => {
    vi.mocked(checkAgentAccess).mockResolvedValue(grant(role));
    const result = await AuditPagesAdminPage();
    expect(result.type).toBe(AccesNonAutoriseSuperAdmin);
  });

  it("super-administrateur → l'outil d'audit", async () => {
    vi.mocked(checkAgentAccess).mockResolvedValue(grant(UserRole.SUPER_ADMINISTRATEUR));
    const result = await AuditPagesAdminPage();
    expect(result.type).not.toBe(AccesNonAutoriseSuperAdmin);
    expect(renderToStaticMarkup(result)).toContain("Audit des pages");
  });
});
