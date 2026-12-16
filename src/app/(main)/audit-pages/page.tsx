import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { ACCROCHE_AUDIT_PAGES, AuditPagesContenu } from "@/features/seo/components/AuditPagesContenu";
import { AUDIT_PAGES_URL, estAuditPagesActif } from "@/shared/seo/audit-disponibilite";
import { construireMetadata } from "@/shared/seo/metadata";

export const metadata: Metadata = construireMetadata({
  titre: "Audit des pages",
  description: "Outil interne : aperçu de partage et relevé de référencement de chaque page publique du site.",
  chemin: AUDIT_PAGES_URL,
  robots: "noindex, nofollow",
});

/** Outil de recette, absent de la production, où il vit dans l'administration. */
export default function AuditPagesPage() {
  if (!estAuditPagesActif()) notFound();

  return (
    <div className="fr-container fr-py-6w">
      <h1>Audit des pages</h1>
      <p className="fr-text--lead">{ACCROCHE_AUDIT_PAGES}</p>
      <AuditPagesContenu portee="Page réservée à la recette, absente de la production." />
    </div>
  );
}
