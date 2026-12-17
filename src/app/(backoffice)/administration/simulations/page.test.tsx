import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { redirect } from "next/navigation";
import { checkAgentAccess } from "@/features/auth";
import { UserRole } from "@/shared/domain/value-objects";
import SimulationsPage from "./page";

vi.mock("next/navigation", () => ({
  redirect: vi.fn(() => {
    throw new Error("REDIRECT");
  }),
}));
vi.mock("@/features/auth", () => ({
  checkAgentAccess: vi.fn(),
  ROUTES: { connexion: { agent: "/connexion/agent" } },
}));
vi.mock("@/shared/components", () => ({ AccesNonAutoriseAdmin: () => <p>Accès non autorisé</p> }));
vi.mock("./components/SimulationsPanel", () => ({
  default: ({ peutVoirCommunes }: { peutVoirCommunes: boolean }) => (
    <p>Panneau des simulations{peutVoirCommunes ? " avec les communes" : ""}</p>
  ),
}));

const acces = vi.mocked(checkAgentAccess);

describe("SimulationsPage", () => {
  beforeEach(() => vi.clearAllMocks());

  it("renvoie un visiteur non connecté vers la connexion agent", async () => {
    acces.mockResolvedValue({ hasAccess: false, errorCode: "NOT_AUTHENTICATED" } as never);

    await expect(SimulationsPage()).rejects.toThrow("REDIRECT");
    expect(redirect).toHaveBeenCalledWith("/connexion/agent");
  });

  it("refuse un demandeur sans rendre le panneau", async () => {
    acces.mockResolvedValue({ hasAccess: false, errorCode: "INSUFFICIENT_ROLE" } as never);

    render(await SimulationsPage());

    expect(screen.getByText("Accès non autorisé")).toBeInTheDocument();
    expect(screen.queryByText("Panneau des simulations")).not.toBeInTheDocument();
  });

  it.each([UserRole.AMO, UserRole.ALLERS_VERS, UserRole.AMO_ET_ALLERS_VERS, UserRole.ANALYSTE])(
    "ouvre l'onglet au rôle %s, sans le détail par commune",
    async (role) => {
      acces.mockResolvedValue({ hasAccess: true, user: { role } } as never);

      render(await SimulationsPage());

      expect(screen.getByText("Panneau des simulations")).toBeInTheDocument();
    }
  );

  it.each([UserRole.ADMINISTRATEUR, UserRole.SUPER_ADMINISTRATEUR])(
    "montre le détail par commune au rôle %s",
    async (role) => {
      acces.mockResolvedValue({ hasAccess: true, user: { role } } as never);

      render(await SimulationsPage());

      expect(screen.getByText("Panneau des simulations avec les communes")).toBeInTheDocument();
    }
  );
});
