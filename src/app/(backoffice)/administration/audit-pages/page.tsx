import { redirect } from "next/navigation";

import { checkAgentAccess, ROUTES } from "@/features/auth";
import { ACCROCHE_AUDIT_PAGES, AuditPagesContenu } from "@/features/seo/components/AuditPagesContenu";
import { AccesNonAutoriseSuperAdmin } from "@/shared/components";
import { isSuperAdminRole } from "@/shared/domain/value-objects/user-role.enum";

import { AdminBreadcrumb } from "../shared/components/AdminBreadcrumb";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/** Page super-admin : aperçu de partage et référencement de chaque page publique, production comprise. */
export default async function AuditPagesAdminPage() {
  const access = await checkAgentAccess();

  if (!access.hasAccess && access.errorCode === "NOT_AUTHENTICATED") {
    redirect(ROUTES.connexion.agent);
  }

  if (!access.hasAccess || !access.user?.role || !isSuperAdminRole(access.user.role)) {
    return <AccesNonAutoriseSuperAdmin />;
  }

  return (
    <>
      <section className="fr-container-fluid fr-pt-4w border-b border-(--border-default-grey)">
        <div className="fr-container">
          <AdminBreadcrumb currentPageLabel="Audit des pages" />
          <h1 className="fr-h2 fr-mb-1v">Audit des pages</h1>
          <p className="fr-mb-6w text-(--text-mention-grey)">{ACCROCHE_AUDIT_PAGES}</p>
        </div>
      </section>
      <section className="fr-container fr-py-4w">
        <AuditPagesContenu portee="Seules des pages publiques sont lues, sans la session de l'agent." />
      </section>
    </>
  );
}
