import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { BackofficeNavigation } from "./BackofficeNavigation";
import { UserRole } from "@/shared/domain/value-objects/user-role.enum";
import * as authHooks from "@/features/auth/hooks";
import { usePathname } from "next/navigation";

vi.mock("@/features/auth/hooks", () => ({
  useAgentRole: vi.fn(),
  useCanAccessAdministration: vi.fn(),
  useCanAccessEspaceAgent: vi.fn(),
}));
vi.mock("next/navigation", () => ({ usePathname: vi.fn() }));
// Le badge de comptage déclenche une server action au montage : on la neutralise.
vi.mock("@/features/backoffice/espace-agent/dossiers/actions", () => ({
  getNombreDossiersAction: vi.fn().mockResolvedValue(0),
}));

function setup(opts: { role: UserRole | null; admin: boolean; agent: boolean; path?: string }) {
  vi.mocked(authHooks.useAgentRole).mockReturnValue(opts.role as never);
  vi.mocked(authHooks.useCanAccessAdministration).mockReturnValue(opts.admin);
  vi.mocked(authHooks.useCanAccessEspaceAgent).mockReturnValue(opts.agent);
  vi.mocked(usePathname).mockReturnValue(opts.path ?? "/administration");
}

describe("BackofficeNavigation — matrice d'affichage par rôle (ADR-0015)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("garde de chemin : rien hors backoffice, même avec accès (Header partagé avec le site public)", () => {
    setup({ role: UserRole.SUPER_ADMINISTRATEUR, admin: true, agent: true, path: "/" });
    const { container } = render(<BackofficeNavigation />);
    expect(container).toBeEmptyDOMElement();
  });

  it("SUPER_ADMINISTRATEUR : pilotage complet + Dossiers", () => {
    setup({ role: UserRole.SUPER_ADMINISTRATEUR, admin: true, agent: true });
    render(<BackofficeNavigation />);
    // Rangée pilotage (onglets super-admin inclus)
    expect(screen.getByText("Tableau de bord")).toBeInTheDocument();
    expect(screen.getByText("Agents")).toBeInTheDocument();
    expect(screen.getByText("Structures")).toBeInTheDocument();
    expect(screen.getByText("Diagnostics DN")).toBeInTheDocument();
    expect(screen.getByText("Audit des pages")).toBeInTheDocument();
    // AMO, Aller-vers et experts se gèrent depuis la fiche de leur structure : plus d'onglet à part.
    const pilotage = within(screen.getByRole("navigation", { name: "Menu administration" }));
    expect(pilotage.queryByText("AMO")).not.toBeInTheDocument();
    expect(pilotage.queryByText("Allers Vers")).not.toBeInTheDocument();
    expect(pilotage.queryByText("Experts")).not.toBeInTheDocument();
    // Rangée dossiers : onglet unique (l'ancienne page Statistiques a été retirée, ADR-0017)
    expect(screen.getByText("Dossiers")).toBeInTheDocument();
    expect(screen.queryByText("Statistiques")).not.toBeInTheDocument();
  });

  it("ADMINISTRATEUR : pilotage restreint, pas d'onglets super-admin, pas de Dossiers", () => {
    setup({ role: UserRole.ADMINISTRATEUR, admin: true, agent: false });
    render(<BackofficeNavigation />);
    expect(screen.getByText("Tableau de bord")).toBeInTheDocument();
    expect(screen.getByText("Structures")).toBeInTheDocument();
    expect(screen.queryByText("Agents")).not.toBeInTheDocument();
    expect(screen.queryByText("Diagnostics DN")).not.toBeInTheDocument();
    expect(screen.queryByText("Audit des pages")).not.toBeInTheDocument();
    expect(screen.queryByText("Dossiers")).not.toBeInTheDocument();
  });

  it("ANALYSTE national : pilotage minimal, AUCUN Dossiers", () => {
    setup({ role: UserRole.ANALYSTE, admin: true, agent: false });
    render(<BackofficeNavigation />);
    expect(screen.getByText("Tableau de bord")).toBeInTheDocument();
    expect(screen.getByText("Demandeurs")).toBeInTheDocument();
    expect(screen.queryByText("Structures")).not.toBeInTheDocument();
    expect(screen.queryByText("Dossiers")).not.toBeInTheDocument();
  });

  it("ANALYSTE départemental : pilotage + Dossiers, mais PAS Statistiques", () => {
    setup({ role: UserRole.ANALYSTE, admin: true, agent: true });
    render(<BackofficeNavigation />);
    expect(screen.getByText("Tableau de bord")).toBeInTheDocument();
    expect(screen.getByText("Dossiers")).toBeInTheDocument();
    expect(screen.queryByText("Statistiques")).not.toBeInTheDocument();
  });

  it("AMO : pilotage limité aux stats (Tableau de bord/Acquisition/Demandeurs) + Dossiers, sans onglets sensibles ni Statistiques", () => {
    // Ouverture des stats nationales (ADR-0017) : l'AMO accède désormais à la
    // rangée pilotage (onglets stats uniquement), en plus de ses Dossiers.
    setup({ role: UserRole.AMO, admin: true, agent: true, path: "/espace-agent/dossiers" });
    render(<BackofficeNavigation />);
    // Rangée pilotage : onglets stats visibles, onglets sensibles masqués (minRoles)
    expect(screen.getByText("Tableau de bord")).toBeInTheDocument();
    expect(screen.getByText("Acquisition")).toBeInTheDocument();
    expect(screen.getByText("Demandeurs")).toBeInTheDocument();
    expect(screen.queryByText("Structures")).not.toBeInTheDocument();
    expect(screen.queryByText("Agents")).not.toBeInTheDocument();
    // Rangée dossiers : onglet unique, plus de Statistiques
    expect(screen.getByText("Dossiers")).toBeInTheDocument();
    expect(screen.queryByText("Statistiques")).not.toBeInTheDocument();
  });

  it("sans rôle : rien", () => {
    setup({ role: null, admin: false, agent: false });
    const { container } = render(<BackofficeNavigation />);
    expect(container).toBeEmptyDOMElement();
  });

  describe("menu « Outils » des onglets réservés", () => {
    const OUTILS = ["Notes", "Synchros", "Diagnostics DN", "Audit des pages"];

    it("SUPER_ADMINISTRATEUR : quatre onglets réservés sont dans le menu, les autres restent à plat", () => {
      setup({ role: UserRole.SUPER_ADMINISTRATEUR, admin: true, agent: true });
      render(<BackofficeNavigation />);

      const bouton = screen.getByRole("button", { name: "Outils" });
      const menu = document.getElementById(bouton.getAttribute("aria-controls") as string) as HTMLElement;
      expect(
        within(menu)
          .getAllByRole("link")
          .map((lien) => lien.textContent)
      ).toEqual(OUTILS);

      const pilotage = screen.getByRole("navigation", { name: "Menu administration" });
      const aPlat = within(pilotage)
        .getAllByRole("link")
        .filter((lien) => !menu.contains(lien))
        .map((lien) => lien.textContent);
      expect(aPlat).toContain("Satisfaction");
      // « Agents » sert trop souvent pour un sous-menu : à plat, juste après « Structures ».
      expect(aPlat[aPlat.indexOf("Structures") + 1]).toBe("Agents");
      OUTILS.forEach((outil) => expect(aPlat).not.toContain(outil));
    });

    it.each([UserRole.ADMINISTRATEUR, UserRole.ANALYSTE, UserRole.AMO, UserRole.ALLERS_VERS])(
      "%s : pas de menu, il serait vide",
      (role) => {
        setup({ role, admin: true, agent: false });
        render(<BackofficeNavigation />);
        expect(screen.queryByRole("button", { name: "Outils" })).not.toBeInTheDocument();
        [...OUTILS, "Agents"].forEach((outil) => expect(screen.queryByText(outil)).not.toBeInTheDocument());
      }
    );

    it("sur /administration/audit-pages : le lien est courant et le bouton du menu le signale", () => {
      setup({ role: UserRole.SUPER_ADMINISTRATEUR, admin: true, agent: true, path: "/administration/audit-pages" });
      render(<BackofficeNavigation />);

      const actifs = screen.getAllByRole("link", { current: "page" });
      expect(actifs.map((lien) => lien.textContent)).toEqual(["Audit des pages"]);
      expect(screen.getByRole("button", { name: "Outils" })).toHaveAttribute("aria-current", "true");
    });

    it("hors du menu : le bouton n'est pas marqué courant", () => {
      setup({ role: UserRole.SUPER_ADMINISTRATEUR, admin: true, agent: true, path: "/administration/acquisition" });
      render(<BackofficeNavigation />);
      expect(screen.getByRole("button", { name: "Outils" })).not.toHaveAttribute("aria-current");
    });
  });

  describe("exclusivité de l'onglet actif (union des deux rangées)", () => {
    it("sur /administration : seul « Tableau de bord » est actif, pas « Dossiers »", () => {
      setup({ role: UserRole.SUPER_ADMINISTRATEUR, admin: true, agent: true, path: "/administration" });
      render(<BackofficeNavigation />);

      const actifs = screen.getAllByRole("link", { current: "page" });
      expect(actifs).toHaveLength(1);
      expect(actifs[0]).toHaveTextContent("Tableau de bord");
    });

    it("sur /administration/acquisition : seul « Acquisition » est actif", () => {
      setup({ role: UserRole.SUPER_ADMINISTRATEUR, admin: true, agent: true, path: "/administration/acquisition" });
      render(<BackofficeNavigation />);

      const actifs = screen.getAllByRole("link", { current: "page" });
      expect(actifs).toHaveLength(1);
      expect(actifs[0]).toHaveTextContent("Acquisition");
    });

    it("sur /espace-agent/dossiers : seul « Dossiers » est actif, pas la rangée pilotage", () => {
      setup({
        role: UserRole.SUPER_ADMINISTRATEUR,
        admin: true,
        agent: true,
        path: "/espace-agent/dossiers",
      });
      render(<BackofficeNavigation />);

      const actifs = screen.getAllByRole("link", { current: "page" });
      expect(actifs).toHaveLength(1);
      expect(actifs[0]).toHaveTextContent("Dossiers");
    });
  });
});
