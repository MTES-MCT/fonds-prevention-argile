"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import { UsersTable } from "./UsersTable";
import {
  filterUsersByDepartement,
  extractUniqueDepartements,
  countUsersByDepartement,
  countUsersWithoutDepartement,
  AUCUN_DEPARTEMENT,
} from "./filters/departements/departementFilter.utils";
import { ArchivageIneligibiliteTab } from "./archivage-ineligibilite/ArchivageIneligibiliteTab";
import { StatistiquesDemandesTab } from "./statistiques-demandes/StatistiquesDemandesTab";
import { DonneesEligibiliteTab } from "./donnees-eligibilite/DonneesEligibiliteTab";
import { CarteDemandeursTab } from "./carte/CarteDemandeursTab";
import Loading from "@/app/(main)/loading";
import { getUsersForStats, getUsersWithParcours, UserWithParcoursDetails } from "@/features/backoffice";
import { useHasPermission } from "@/features/auth/hooks/usePermissions";
import { useAuth } from "@/features/auth/client";
import { BackofficePermission } from "@/features/auth/permissions/domain/value-objects/rbac-permissions";
import { Step } from "@/shared/domain/value-objects/step.enum";
import { excludeArchivedUsers, keepOnlyArchivedUsers } from "./filters/archivage/archivageFilter.utils";
import { Pagination } from "@/shared/components/Pagination/Pagination";
import { formatNomComplet } from "@/shared/utils";
import { getDepartementName, toOfficialCodeDepartement } from "@/shared/constants/departements.constants";
import { PERIODES } from "@/features/backoffice/administration/tableau-de-bord/domain/types/tableau-de-bord.types";
import type { PeriodeId } from "@/features/backoffice/administration/tableau-de-bord/domain/types/tableau-de-bord.types";
import { getDepartementsDisponiblesAction } from "@/features/backoffice/administration/tableau-de-bord/actions/tableau-de-bord.actions";
import { getDepartementsNonCouvertsAction } from "@/features/backoffice/administration/demandeurs/actions";
import { estDepartementNonCouvert } from "@/features/backoffice/administration/demandeurs/domain";
import type { DepartementDisponible } from "@/features/backoffice/administration/acquisition/domain/types";
import { AdminBreadcrumb } from "../../shared/components/AdminBreadcrumb";
import {
  useAdministrationFiltersStore,
  selectPeriodeId,
  selectCodeDepartement,
} from "@/features/backoffice/administration/stores/administration-filters.store";

type DemandeursTab = "tous" | "archivage" | "statistiques" | "eligibilite" | "carte";

const SUB_TABS: { id: DemandeursTab; label: string }[] = [
  { id: "tous", label: "Tous les demandeurs" },
  { id: "archivage", label: "Archivage & inéligibilité" },
  { id: "statistiques", label: "Statistiques demandes" },
  { id: "eligibilite", label: "Données d'éligibilité" },
  { id: "carte", label: "Carte des demandeurs" },
];

// Onglets agrégés, filtrés par période et par département du référentiel.
const ONGLETS_STATS: DemandeursTab[] = ["archivage", "statistiques", "eligibilite", "carte"];

const STEP_LABELS: Record<Step, string> = {
  [Step.INVITATION]: "Invitation envoyée",
  [Step.CHOIX_AMO]: "1. Sélection d'un AMO",
  [Step.ELIGIBILITE]: "2. Formulaire d'éligibilité",
  [Step.DIAGNOSTIC]: "3. Diagnostic",
  [Step.DEVIS]: "4. Devis",
  [Step.FACTURES]: "5. Factures",
};

export default function UsersTrackingPanel() {
  const searchParams = useSearchParams();
  const { isLoading: isAuthLoading } = useAuth();

  // Permissions
  const canViewUserDetails = useHasPermission(BackofficePermission.USERS_DETAIL_READ);
  const canViewStats = useHasPermission(BackofficePermission.USERS_STATS_READ);
  const canReadUsers = useHasPermission(BackofficePermission.USERS_READ);

  // Onglets visibles selon les permissions : "Tous les demandeurs" nécessite USERS_DETAIL_READ
  const visibleSubTabs = useMemo(
    () => SUB_TABS.filter((tab) => (tab.id === "tous" ? canViewUserDetails : true)),
    [canViewUserDetails]
  );

  const requestedTab = searchParams.get("tab");
  const initialTab: DemandeursTab = SUB_TABS.some((t) => t.id === requestedTab)
    ? (requestedTab as DemandeursTab)
    : "tous";

  const [users, setUsers] = useState<UserWithParcoursDetails[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Onglet actif
  const [activeTab, setActiveTab] = useState<DemandeursTab>(initialTab);

  // Si l'onglet actif n'est plus visible après chargement de l'auth basculer sur le premier onglet visible
  useEffect(() => {
    if (isAuthLoading) return;
    if (!visibleSubTabs.some((t) => t.id === activeTab)) {
      const fallback = visibleSubTabs[0]?.id;
      if (fallback) setActiveTab(fallback);
    }
  }, [isAuthLoading, visibleSubTabs, activeTab]);

  // Filtres "Tous les demandeurs"
  const [selectedStep, setSelectedStep] = useState<Step | "">("");
  const [selectedDepartement, setSelectedDepartement] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");

  // Filtres "Archivage & inéligibilité" — partagés via le store administration
  const periodeId = useAdministrationFiltersStore(selectPeriodeId);
  const setPeriodeId = useAdministrationFiltersStore((s) => s.setPeriodeId);
  const codeDepartementArchivage = useAdministrationFiltersStore(selectCodeDepartement);
  const setCodeDepartementArchivage = useAdministrationFiltersStore((s) => s.setCodeDepartement);
  const [departementsDisponibles, setDepartementsDisponibles] = useState<DepartementDisponible[]>([]);
  const [departementsNonCouverts, setDepartementsNonCouverts] = useState<string[]>([]);

  // Pagination par onglet
  const [pageActifs, setPageActifs] = useState(1);
  const [pageSizeActifs, setPageSizeActifs] = useState(20);
  const [pageArchives, setPageArchives] = useState(1);
  const [pageSizeArchives, setPageSizeArchives] = useState(20);

  const loadUsers = useCallback(async () => {
    setIsLoading(true);
    setError(null);

    try {
      const result = canReadUsers ? await getUsersWithParcours() : await getUsersForStats();

      if (result.success) {
        setUsers(result.data);
      } else {
        setError(result.error || "Erreur lors du chargement des demandeurs");
      }
    } catch (err) {
      console.error("Erreur loadUsers:", err);
      setError("Erreur inattendue lors du chargement");
    } finally {
      setIsLoading(false);
    }
  }, [canReadUsers]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  // Charger les départements disponibles pour l'onglet archivage
  useEffect(() => {
    async function loadDepartements() {
      const result = await getDepartementsDisponiblesAction();
      if (result.success) {
        setDepartementsDisponibles(result.data);
      }
    }
    loadDepartements();
  }, []);

  // Départements du dispositif sans AMO ni Aller-vers (signalés dans le listing)
  useEffect(() => {
    if (!canReadUsers) return;
    getDepartementsNonCouvertsAction().then((result) => {
      if (result.success) setDepartementsNonCouverts(result.data);
    });
  }, [canReadUsers]);

  // Pipeline de filtrage pour "Tous les demandeurs"
  const { activeUsers, archivedUsers } = useMemo(() => {
    const actifs = excludeArchivedUsers(users);
    const archives = keepOnlyArchivedUsers(users);

    const applyFilters = (list: UserWithParcoursDetails[]) => {
      let filtered = list;

      if (selectedDepartement) {
        filtered = filterUsersByDepartement(filtered, selectedDepartement);
      }

      if (selectedStep) {
        filtered = filtered.filter((u) => u.parcours?.currentStep === selectedStep);
      }

      if (searchQuery.trim()) {
        const query = searchQuery.trim().toLowerCase();
        filtered = filtered.filter((u) => {
          const nom = formatNomComplet(u.user.firstName, u.user.name).toLowerCase();
          return nom.includes(query);
        });
      }

      return filtered;
    };

    return {
      activeUsers: applyFilters(actifs),
      archivedUsers: applyFilters(archives),
    };
  }, [users, selectedDepartement, selectedStep, searchQuery]);

  // Pagination
  const paginatedActifs = useMemo(
    () => activeUsers.slice((pageActifs - 1) * pageSizeActifs, pageActifs * pageSizeActifs),
    [activeUsers, pageActifs, pageSizeActifs]
  );

  const paginatedArchives = useMemo(
    () => archivedUsers.slice((pageArchives - 1) * pageSizeArchives, pageArchives * pageSizeArchives),
    [archivedUsers, pageArchives, pageSizeArchives]
  );

  // Alerte de tête : demandeurs actifs qu'aucune structure ne couvre aujourd'hui.
  const nbActifsNonCouverts = useMemo(
    () =>
      activeUsers.filter((u) =>
        estDepartementNonCouvert(u.rgaSimulation?.logement?.code_departement, departementsNonCouverts)
      ).length,
    [activeUsers, departementsNonCouverts]
  );

  // Départements extraits des users (pour "Tous les demandeurs")
  const departements = useMemo(() => extractUniqueDepartements(users), [users]);
  const hasUsersWithoutDept = useMemo(() => countUsersWithoutDepartement(users) > 0, [users]);

  // Handlers
  const handleDepartementChange = (value: string) => {
    setSelectedDepartement(value);
    setPageActifs(1);
    setPageArchives(1);
  };

  const handleStepChange = (value: string) => {
    setSelectedStep(value as Step | "");
    setPageActifs(1);
    setPageArchives(1);
  };

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    setPageActifs(1);
    setPageArchives(1);
  };

  const handlePageSizeActifsChange = (size: number) => {
    setPageSizeActifs(size);
    setPageActifs(1);
  };

  const handlePageSizeArchivesChange = (size: number) => {
    setPageSizeArchives(size);
    setPageArchives(1);
  };

  if (isLoading || isAuthLoading) {
    return <Loading />;
  }

  return (
    <>
      {/* En-tete + sous-onglets — fond blanc */}
      <section className="fr-container-fluid fr-pt-4w" style={{ borderBottom: "1px solid var(--border-default-grey)" }}>
        <div className="fr-container">
          <AdminBreadcrumb currentPageLabel="Demandeurs" />
          <div className="fr-grid-row fr-grid-row--middle fr-mb-6w">
            <div className="fr-col">
              <h1 className="fr-h2 fr-mb-1v">Demandeurs</h1>
              <p className="fr-mb-0" style={{ color: "var(--text-mention-grey)" }}>
                {canViewUserDetails
                  ? "Visualisez les informations et le parcours des demandeurs inscrits sur la plateforme."
                  : "Consultez les statistiques agrégées des demandeurs inscrits sur la plateforme."}
              </p>
            </div>

            {/* Filtres contextuels selon l'onglet */}
            {(canViewUserDetails || canViewStats) && (
              <div className="fr-col-auto">
                <div className="flex items-end gap-4">
                  {((activeTab === "tous" && canViewUserDetails) ||
                    activeTab === "carte" ||
                    activeTab === "eligibilite") && (
                    <div className="fr-select-group fr-mb-0">
                      <select
                        className="fr-select"
                        id="filtre-etape"
                        value={selectedStep}
                        onChange={(e) => handleStepChange(e.target.value)}
                        aria-label="Filtre par étape">
                        <option value="">Toutes les étapes</option>
                        {Object.entries(STEP_LABELS).map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {ONGLETS_STATS.includes(activeTab) && (
                    <div className="fr-select-group fr-mb-0">
                      <select
                        className="fr-select"
                        id="filtre-periode"
                        value={periodeId}
                        onChange={(e) => setPeriodeId(e.target.value as PeriodeId)}
                        aria-label="Période d'analyse">
                        {PERIODES.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {activeTab === "tous" && canViewUserDetails && (
                    <div className="fr-select-group fr-mb-0">
                      <select
                        className="fr-select"
                        id="filtre-departement"
                        value={selectedDepartement}
                        onChange={(e) => handleDepartementChange(e.target.value)}
                        aria-label="Filtre par département">
                        <option value="">Tous les départements</option>
                        {departements.map((dept) => {
                          const officialCode = toOfficialCodeDepartement(dept);
                          const name = getDepartementName(dept);
                          const count = countUsersByDepartement(users, dept);
                          return (
                            <option key={dept} value={dept}>
                              {officialCode} - {name} ({count})
                            </option>
                          );
                        })}
                        {hasUsersWithoutDept && (
                          <option value={AUCUN_DEPARTEMENT}>
                            Aucun département ({countUsersWithoutDepartement(users)})
                          </option>
                        )}
                      </select>
                    </div>
                  )}

                  {ONGLETS_STATS.includes(activeTab) && (
                    <div className="fr-select-group fr-mb-0">
                      <select
                        className="fr-select"
                        id="filtre-departement-archivage"
                        value={codeDepartementArchivage}
                        onChange={(e) => setCodeDepartementArchivage(e.target.value)}
                        aria-label="Filtre par département">
                        <option value="">Tous les départements</option>
                        {departementsDisponibles.map((d) => (
                          <option key={d.code} value={d.code}>
                            {d.code.padStart(2, "0")} {d.nom}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Erreur */}
          {error && (
            <div className="fr-alert fr-alert--error fr-mt-2w">
              <p className="fr-alert__title">Erreur</p>
              <p>{error}</p>
            </div>
          )}

          {/* Sous-onglets (pattern Acquisition) */}
          {(canViewUserDetails || canViewStats) && (
            <div className="fr-tabs" style={{ borderBottom: "none" }}>
              <ul className="fr-tabs__list" role="tablist" aria-label="Sections demandeurs">
                {visibleSubTabs.map((tab) => (
                  <li key={tab.id} role="presentation">
                    <button
                      type="button"
                      className="fr-tabs__tab"
                      tabIndex={activeTab === tab.id ? 0 : -1}
                      role="tab"
                      aria-selected={activeTab === tab.id}
                      aria-controls={`tab-${tab.id}-panel`}
                      onClick={() => setActiveTab(tab.id)}>
                      {tab.label}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      {/* Contenu des onglets — fond bleu */}
      {!error && (canViewUserDetails || canViewStats) && (
        <section className="fr-container-fluid fr-py-4w bg-(--background-alt-blue-france)">
          <div className="fr-container">
            {activeTab === "tous" && canViewUserDetails && (
              <div id="tab-tous-panel" role="tabpanel">
                {/* Barre de recherche */}
                <div className="fr-search-bar fr-mb-4w" role="search" style={{ maxWidth: "400px" }}>
                  <label className="fr-label" htmlFor="search-demandeurs">
                    Rechercher
                  </label>
                  <input
                    className="fr-input"
                    placeholder="Rechercher"
                    type="search"
                    id="search-demandeurs"
                    value={searchQuery}
                    onChange={(e) => handleSearchChange(e.target.value)}
                  />
                  <button className="fr-btn" title="Rechercher">
                    Rechercher
                  </button>
                </div>

                {/* Demandeurs qu'aucune structure ne peut prendre en charge */}
                {nbActifsNonCouverts > 0 && (
                  <div className="fr-alert fr-alert--warning fr-alert--sm fr-mb-2w">
                    <p>
                      {nbActifsNonCouverts} demandeur{nbActifsNonCouverts > 1 ? "s" : ""} actif
                      {nbActifsNonCouverts > 1 ? "s" : ""} dans un département sans AMO ni Aller-vers (
                      {departementsNonCouverts.join(", ")}) : personne ne peut les prendre en charge aujourd'hui.
                    </p>
                  </div>
                )}

                {/* Onglets DSFR Actifs / Archivés */}
                <div className="fr-tabs">
                  <ul className="fr-tabs__list" role="tablist" aria-label="Demandeurs">
                    <li role="presentation">
                      <button
                        type="button"
                        id="tab-actifs"
                        className="fr-tabs__tab"
                        tabIndex={0}
                        role="tab"
                        aria-selected="true"
                        aria-controls="tab-actifs-panel">
                        <p className="fr-badge fr-badge--sm fr-mr-2v fr-badge--blue-cumulus">{activeUsers.length}</p>
                        <span className="fr-icon-play-circle-line fr-icon--sm fr-mr-1v" aria-hidden="true" />
                        Actifs
                      </button>
                    </li>
                    <li role="presentation">
                      <button
                        type="button"
                        id="tab-archives"
                        className="fr-tabs__tab"
                        tabIndex={-1}
                        role="tab"
                        aria-selected="false"
                        aria-controls="tab-archives-panel">
                        <p className="fr-badge fr-badge--sm fr-mr-2v fr-badge--blue-cumulus">{archivedUsers.length}</p>
                        <span className="fr-icon-folder-2-line fr-icon--sm fr-mr-1v" aria-hidden="true" />
                        Archivés
                      </button>
                    </li>
                  </ul>

                  {/* Panel Actifs */}
                  <div
                    id="tab-actifs-panel"
                    className="fr-tabs__panel fr-tabs__panel--selected"
                    role="tabpanel"
                    aria-labelledby="tab-actifs"
                    tabIndex={0}>
                    {activeUsers.length === 0 ? (
                      <div className="fr-callout fr-callout--info">
                        <p className="fr-callout__text">Aucun demandeur actif trouvé avec ces filtres.</p>
                      </div>
                    ) : (
                      <>
                        <UsersTable users={paginatedActifs} departementsNonCouverts={departementsNonCouverts} />
                        <Pagination
                          currentPage={pageActifs}
                          totalItems={activeUsers.length}
                          pageSize={pageSizeActifs}
                          onPageChange={setPageActifs}
                          onPageSizeChange={handlePageSizeActifsChange}
                        />
                      </>
                    )}
                  </div>

                  {/* Panel Archivés */}
                  <div
                    id="tab-archives-panel"
                    className="fr-tabs__panel"
                    role="tabpanel"
                    aria-labelledby="tab-archives"
                    tabIndex={0}>
                    {archivedUsers.length === 0 ? (
                      <div className="fr-callout fr-callout--info">
                        <p className="fr-callout__text">Aucun demandeur archivé trouvé avec ces filtres.</p>
                      </div>
                    ) : (
                      <>
                        <UsersTable users={paginatedArchives} departementsNonCouverts={departementsNonCouverts} />
                        <Pagination
                          currentPage={pageArchives}
                          totalItems={archivedUsers.length}
                          pageSize={pageSizeArchives}
                          onPageChange={setPageArchives}
                          onPageSizeChange={handlePageSizeArchivesChange}
                        />
                      </>
                    )}
                  </div>
                </div>
              </div>
            )}
            {activeTab === "archivage" && (
              <div id="tab-archivage-panel" role="tabpanel">
                <ArchivageIneligibiliteTab
                  users={users}
                  periodeId={periodeId}
                  codeDepartement={codeDepartementArchivage}
                />
              </div>
            )}
            {activeTab === "statistiques" && (
              <div id="tab-statistiques-panel" role="tabpanel">
                <StatistiquesDemandesTab
                  users={users}
                  periodeId={periodeId}
                  codeDepartement={codeDepartementArchivage}
                />
              </div>
            )}
            {activeTab === "eligibilite" && (
              <div id="tab-eligibilite-panel" role="tabpanel">
                <DonneesEligibiliteTab
                  users={users}
                  periodeId={periodeId}
                  codeDepartement={codeDepartementArchivage}
                  etape={selectedStep}
                />
              </div>
            )}
            {activeTab === "carte" && (
              <div id="tab-carte-panel" role="tabpanel">
                <CarteDemandeursTab
                  users={users}
                  periodeId={periodeId}
                  codeDepartement={codeDepartementArchivage}
                  etape={selectedStep}
                />
              </div>
            )}
          </div>
        </section>
      )}
    </>
  );
}
