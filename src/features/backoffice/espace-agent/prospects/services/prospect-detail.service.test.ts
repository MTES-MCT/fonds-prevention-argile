import { describe, it, expect, vi, beforeEach } from "vitest";
import { UserRole } from "@/shared/domain/value-objects";
import { SituationParticulier } from "@/shared/domain/value-objects/situation-particulier.enum";
import { Step } from "@/shared/domain/value-objects/step.enum";
import { createEnvConfigMock } from "@/shared/testing/mocks";

vi.mock("@/features/auth/services/user.service", () => ({ getCurrentUser: vi.fn() }));
vi.mock("@/features/auth/permissions/services/agent-scope.service", () => ({
  verifyProspectTerritoryAccess: vi.fn(),
}));
vi.mock("@/features/auth/permissions/services/responsable-permissions.service", () => ({
  assertCanActAsResponsable: vi.fn(),
}));
vi.mock("@/shared/database/client", () => ({ db: { select: vi.fn() } }));
vi.mock("@/shared/config/env.config", () => createEnvConfigMock());
vi.mock("@/features/parcours/amo/services/amo-couverture.service", () => ({
  listerAmosDuTerritoire: vi.fn().mockResolvedValue([]),
}));
vi.mock("@/features/backoffice/espace-agent/shared/services/agent-edit-info.service", () => ({
  buildAgentEditInfo: vi.fn().mockResolvedValue(null),
}));
vi.mock("@/features/backoffice/espace-agent/shared/services/parcours-creator.service", () => ({
  getParcoursCreator: vi.fn().mockResolvedValue(null),
}));
vi.mock("@/features/backoffice/espace-agent/shared/services/build-info-vulnerabilite.service", () => ({
  buildInfoVulnerabilite: vi.fn().mockResolvedValue(null),
}));

import { getProspectDetail } from "./prospect-detail.service";
import { getCurrentUser } from "@/features/auth/services/user.service";
import { verifyProspectTerritoryAccess } from "@/features/auth/permissions/services/agent-scope.service";
import { assertCanActAsResponsable } from "@/features/auth/permissions/services/responsable-permissions.service";
import { db } from "@/shared/database/client";

const PARCOURS_ID = "11111111-1111-4111-8111-111111111111";
const ALLERS_VERS_ID = "22222222-2222-4222-8222-222222222222";
const ARCHIVE_LE = new Date("2026-12-08T14:58:08.906Z");

const mockParcours = (archive: { archivedAt: Date | null; archiveReason: string | null }) => {
  const row = {
    parcours: {
      id: PARCOURS_ID,
      situationParticulier: archive.archivedAt ? SituationParticulier.ARCHIVE : SituationParticulier.PROSPECT,
      currentStep: Step.CHOIX_AMO,
      createdAt: new Date("2026-11-02T09:00:00Z"),
      updatedAt: new Date("2026-12-08T14:58:08.906Z"),
      rgaSimulationData: null,
      rgaSimulationDataAgent: null,
      createdByAgentId: null,
      vulnerabiliteSimulationId: null,
      ...archive,
    },
    user: { prenom: "Georges", nom: "Abitbol", nomFamille: null, email: null, telephone: null, fcId: "fc-1" },
  };
  vi.mocked(db.select).mockReturnValue({
    from: vi.fn().mockReturnValue({
      innerJoin: vi.fn().mockReturnValue({
        where: vi.fn().mockReturnValue({ limit: vi.fn().mockResolvedValue([row]) }),
      }),
    }),
  } as never);
};

describe("getProspectDetail — archivage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(getCurrentUser).mockResolvedValue({
      id: "user-1",
      role: UserRole.ALLERS_VERS,
      agentId: "agent-1",
      allersVersId: ALLERS_VERS_ID,
    } as never);
    vi.mocked(verifyProspectTerritoryAccess).mockResolvedValue(null);
  });

  it("expose la date et le motif d'archivage, pas la date de création", async () => {
    mockParcours({ archivedAt: ARCHIVE_LE, archiveReason: "Le demandeur ne donne pas de réponse" });
    vi.mocked(assertCanActAsResponsable).mockResolvedValue({ ok: true, responsable: {} } as never);

    const result = await getProspectDetail(PARCOURS_ID);

    expect(result.success && result.data.archivedAt).toEqual(ARCHIVE_LE);
    expect(result.success && result.data.archiveReason).toBe("Le demandeur ne donne pas de réponse");
  });

  it("autorise l'archivage à l'agent qui agit au titre du responsable", async () => {
    mockParcours({ archivedAt: ARCHIVE_LE, archiveReason: "Abandon" });
    vi.mocked(assertCanActAsResponsable).mockResolvedValue({ ok: true, responsable: {} } as never);

    const result = await getProspectDetail(PARCOURS_ID);

    expect(result.success && result.data.peutAgirCommeResponsable).toBe(true);
    expect(assertCanActAsResponsable).toHaveBeenCalledWith(PARCOURS_ID, {
      entrepriseAmoId: null,
      allersVersId: ALLERS_VERS_ID,
    });
  });

  // Aller-vers du département non retenu par l'EPCI, AMO du territoire, super-administrateur.
  it("le refuse à un agent du territoire qui n'est pas responsable", async () => {
    mockParcours({ archivedAt: ARCHIVE_LE, archiveReason: "Abandon" });
    vi.mocked(assertCanActAsResponsable).mockResolvedValue({
      ok: false,
      error: "Action réservée au responsable du dossier",
    });

    const result = await getProspectDetail(PARCOURS_ID);

    expect(result.success && result.data.peutAgirCommeResponsable).toBe(false);
  });

  it("hors territoire → refus avant toute lecture du dossier", async () => {
    vi.mocked(verifyProspectTerritoryAccess).mockResolvedValue("Ce prospect n'est pas dans votre territoire");

    const result = await getProspectDetail(PARCOURS_ID);

    expect(result.success).toBe(false);
    expect(db.select).not.toHaveBeenCalled();
    expect(assertCanActAsResponsable).not.toHaveBeenCalled();
  });
});
