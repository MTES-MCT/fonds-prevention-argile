import { ArchiveProspectButton } from "./ArchiveProspectButton";
import { UnarchiveProspectButton } from "./UnarchiveProspectButton";

interface ArchivageProspectActionsProps {
  parcoursId: string;
  estArchive: boolean;
  /** Les deux actions refusent tout agent qui n'agit pas au titre du responsable. */
  peutAgir: boolean;
}

/**
 * « Archiver » ou « Désarchiver » selon l'état du prospect, pour le seul responsable.
 */
export function ArchivageProspectActions({ parcoursId, estArchive, peutAgir }: ArchivageProspectActionsProps) {
  if (!peutAgir) return null;
  return estArchive ? (
    <UnarchiveProspectButton parcoursId={parcoursId} />
  ) : (
    <ArchiveProspectButton parcoursId={parcoursId} />
  );
}
