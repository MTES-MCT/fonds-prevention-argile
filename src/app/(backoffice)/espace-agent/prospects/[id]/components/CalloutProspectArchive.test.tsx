import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { CalloutProspectArchive } from "./CalloutProspectArchive";
import { RAISON_ARCHIVAGE_NON_ELIGIBLE } from "@/features/simulateur/domain/services";

const ARCHIVE_LE = new Date("2026-12-08T14:58:08.906Z");

describe("CalloutProspectArchive", () => {
  it("affiche la date d'archivage et le motif saisi par l'agent", () => {
    render(
      <CalloutProspectArchive
        archivedAt={ARCHIVE_LE}
        archiveReason="Le demandeur ne donne pas de réponse"
        peutDesarchiver
      />
    );

    expect(screen.getByRole("heading", { name: /Dossier archivé le .*2026/ })).toBeInTheDocument();
    expect(screen.getByText("Motif : Le demandeur ne donne pas de réponse")).toBeInTheDocument();
    expect(screen.getByText(/Utilisez « Désarchiver »/)).toBeInTheDocument();
  });

  it("dit à qui s'adresser quand l'agent ne peut pas désarchiver", () => {
    render(<CalloutProspectArchive archivedAt={ARCHIVE_LE} archiveReason="Abandon" peutDesarchiver={false} />);

    expect(screen.getByText("Seule la structure responsable du dossier peut le désarchiver.")).toBeInTheDocument();
    expect(screen.queryByText(/Utilisez « Désarchiver »/)).not.toBeInTheDocument();
  });

  it("distingue un archivage pour inéligibilité", () => {
    render(
      <CalloutProspectArchive archivedAt={ARCHIVE_LE} archiveReason={RAISON_ARCHIVAGE_NON_ELIGIBLE} peutDesarchiver />
    );

    expect(screen.getByRole("heading", { name: /non éligible/ })).toBeInTheDocument();
    expect(screen.queryByText(/^Motif :/)).not.toBeInTheDocument();
  });

  it("reste lisible sans date ni motif (archivage ancien)", () => {
    render(<CalloutProspectArchive archivedAt={null} archiveReason={null} peutDesarchiver />);

    expect(screen.getByRole("heading", { name: "Dossier archivé" })).toBeInTheDocument();
    expect(screen.getByText("Aucun motif n'a été enregistré.")).toBeInTheDocument();
  });
});
