import { isEligibiliteArchiveReason } from "@/features/simulateur/domain/services";
import { formatDate } from "@/shared/utils";

interface CalloutProspectArchiveProps {
  /** Null sur un archivage ancien, antérieur à la colonne. */
  archivedAt: Date | null;
  archiveReason: string | null;
  /** L'agent connecté peut désarchiver : le bandeau lui dit où, sinon à qui s'adresser. */
  peutDesarchiver: boolean;
}

/**
 * Bandeau d'un prospect archivé : date, motif, et qui peut le remettre dans le suivi.
 */
export function CalloutProspectArchive({ archivedAt, archiveReason, peutDesarchiver }: CalloutProspectArchiveProps) {
  const nonEligible = isEligibiliteArchiveReason(archiveReason);
  const date = archivedAt ? ` le ${formatDate(archivedAt.toISOString())}` : "";

  return (
    <div className={`fr-callout fr-callout--${nonEligible ? "red-marianne" : "brown-caramel"} fr-mb-4w`}>
      <h3 className="fr-callout__title">
        {nonEligible ? `Dossier archivé${date} — non éligible` : `Dossier archivé${date}`}
      </h3>
      <p className="fr-callout__text">
        {nonEligible
          ? "Le logement a été jugé non éligible au dispositif."
          : archiveReason
            ? `Motif : ${archiveReason}`
            : "Aucun motif n'a été enregistré."}
      </p>
      <p className="fr-text--sm fr-text-mention--grey fr-mt-2w fr-mb-0">
        {peutDesarchiver
          ? "Utilisez « Désarchiver », en haut de page, pour le remettre dans le suivi actif."
          : "Seule la structure responsable du dossier peut le désarchiver."}
      </p>
    </div>
  );
}
