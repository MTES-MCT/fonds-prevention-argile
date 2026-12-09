import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { ArchivageProspectActions } from "./ArchivageProspectActions";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
// Les modales tirent les server actions d'archivage : on ne teste ici que le choix du bouton.
vi.mock("../../../shared/components/ArchiveModal", () => ({ ArchiveModal: () => null }));
vi.mock("../../../shared/components/UnarchiveModal", () => ({ UnarchiveModal: () => null }));

const PARCOURS_ID = "11111111-1111-4111-8111-111111111111";

describe("ArchivageProspectActions", () => {
  // Repro prod du 09/12/2026 : un prospect archivé n'offrait plus aucune action sur sa page.
  it("propose « Désarchiver » au responsable d'un prospect archivé", () => {
    render(<ArchivageProspectActions parcoursId={PARCOURS_ID} estArchive peutAgir />);

    expect(screen.getByRole("button", { name: "Désarchiver" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Archiver" })).not.toBeInTheDocument();
  });

  it("propose « Archiver » au responsable d'un prospect actif", () => {
    render(<ArchivageProspectActions parcoursId={PARCOURS_ID} estArchive={false} peutAgir />);

    expect(screen.getByRole("button", { name: "Archiver" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Désarchiver" })).not.toBeInTheDocument();
  });

  it.each([true, false])("n'offre rien à un agent qui n'est pas responsable (archivé : %s)", (estArchive) => {
    render(<ArchivageProspectActions parcoursId={PARCOURS_ID} estArchive={estArchive} peutAgir={false} />);

    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
