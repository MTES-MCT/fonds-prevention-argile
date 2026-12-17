"use client";

import { useEffect, useState } from "react";
import { AdminBreadcrumb } from "../../shared/components/AdminBreadcrumb";
import { FiltresTableauDeBord } from "../../tableau-de-bord/FiltresTableauDeBord";
import { DashboardStatCard } from "@/app/(backoffice)/administration/tableau-de-bord/shared/DashboardStatCard";
import { RepartitionReponseCard } from "../../shared/components/RepartitionReponseCard";
import { BarresCard } from "./BarresCard";
import { CommunesSimulationsTable } from "./CommunesSimulationsTable";
import { DepartementsSimulationsTable } from "./DepartementsSimulationsTable";
import { EliminationParEtapeTable } from "./EliminationParEtapeTable";
import { EvolutionVerdictsCard } from "./EvolutionVerdictsCard";
import { OrigineDonnees } from "./OrigineDonnees";
import { QualiteCollecteCard } from "./QualiteCollecteCard";
import {
  getSimulationsEligibiliteStatsAction,
  getSimulationsParCommuneAction,
} from "@/features/backoffice/administration/simulations/actions/simulations-stats.actions";
import type {
  SimulationsEligibiliteStats,
  SimulationsParCommune,
} from "@/features/backoffice/administration/simulations/domain/simulations-stats.types";
import {
  getDepartementsDisponiblesAction,
  getMatomoSimulationsStatsAction,
} from "@/features/backoffice/administration/tableau-de-bord/actions/tableau-de-bord.actions";
import type { DepartementDisponible } from "@/features/backoffice/administration/acquisition/domain/types";
import {
  useAdministrationFiltersStore,
  selectPeriodeId,
  selectCodeDepartement,
  selectPartner,
} from "@/features/backoffice/administration/stores/administration-filters.store";

const nombre = (n: number | undefined) => (n === undefined ? "…" : n.toLocaleString("fr-FR"));

interface SimulationsPanelProps {
  /** Détail par commune : administrateurs seulement, et l'action le revérifie. */
  peutVoirCommunes?: boolean;
}

/** Onglet « Simulations » : ce que répondent les visiteurs du simulateur d'éligibilité, avec ou sans compte. */
export default function SimulationsPanel({ peutVoirCommunes = false }: SimulationsPanelProps) {
  const periodeId = useAdministrationFiltersStore(selectPeriodeId);
  const codeDepartement = useAdministrationFiltersStore(selectCodeDepartement);
  const partner = useAdministrationFiltersStore(selectPartner);
  const setPeriodeId = useAdministrationFiltersStore((s) => s.setPeriodeId);
  const setCodeDepartement = useAdministrationFiltersStore((s) => s.setCodeDepartement);
  const setPartner = useAdministrationFiltersStore((s) => s.setPartner);

  const [departements, setDepartements] = useState<DepartementDisponible[]>([]);
  const [stats, setStats] = useState<SimulationsEligibiliteStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [matomo, setMatomo] = useState<number | null>(null);
  const [matomoCharge, setMatomoCharge] = useState(false);
  const [communes, setCommunes] = useState<SimulationsParCommune | null>(null);
  const [communesLoading, setCommunesLoading] = useState(peutVoirCommunes);
  const [communesErreur, setCommunesErreur] = useState<string | null>(null);

  useEffect(() => {
    getDepartementsDisponiblesAction().then((result) => {
      if (result.success) setDepartements(result.data);
    });
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    getSimulationsEligibiliteStatsAction(periodeId, codeDepartement || undefined, partner).then((result) => {
      if (cancelled) return;
      if (result.success) setStats(result.data);
      else setError(result.error);
      setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [periodeId, codeDepartement, partner]);

  useEffect(() => {
    if (!peutVoirCommunes) return;
    let cancelled = false;
    setCommunesLoading(true);
    setCommunesErreur(null);

    getSimulationsParCommuneAction(periodeId, codeDepartement || undefined, partner).then((result) => {
      if (cancelled) return;
      if (result.success) setCommunes(result.data);
      else setCommunesErreur(result.error);
      setCommunesLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [peutVoirCommunes, periodeId, codeDepartement, partner]);

  // Matomo est lent et peut échouer : chargé à part, il ne retarde pas les chiffres de la base.
  useEffect(() => {
    let cancelled = false;
    setMatomo(null);
    setMatomoCharge(false);

    getMatomoSimulationsStatsAction(periodeId, codeDepartement || undefined, partner).then((result) => {
      if (cancelled) return;
      setMatomo(result.success ? (result.data.simulationsMatomo?.valeur ?? null) : null);
      setMatomoCharge(true);
    });

    return () => {
      cancelled = true;
    };
  }, [periodeId, codeDepartement, partner]);

  const chiffres = stats?.chiffres;
  const cumuls = stats?.cumulsAdresse;
  const partSansCompte =
    chiffres && chiffres.total.valeur > 0 ? Math.round((chiffres.sansCompte / chiffres.total.valeur) * 100) : null;

  return (
    <>
      <section className="fr-container-fluid fr-pt-4w" style={{ borderBottom: "1px solid var(--border-default-grey)" }}>
        <div className="fr-container">
          <AdminBreadcrumb currentPageLabel="Simulations" />
          <div className="fr-grid-row fr-grid-row--middle fr-mb-4w">
            <div className="fr-col">
              <h1 className="fr-h2 fr-mb-1v">Simulations d&apos;éligibilité</h1>
              <p className="fr-mb-0 text-(--text-mention-grey)">
                Réponses et verdicts de toutes les simulations arrivées à un résultat, avec ou sans compte. Aucune
                identité n&apos;est enregistrée : de l&apos;adresse, seule la commune est conservée.
              </p>
            </div>
          </div>
          <OrigineDonnees
            collecteDepuis={loading ? undefined : stats?.collecteDepuis}
            totalPeriode={loading ? undefined : chiffres?.total.valeur}
          />
          <div className="fr-mb-4w">
            <FiltresTableauDeBord
              periodeId={periodeId}
              codeDepartement={codeDepartement}
              departements={departements}
              onPeriodeChange={setPeriodeId}
              onDepartementChange={setCodeDepartement}
              partner={partner}
              onPartnerChange={setPartner}
              showPartnerFilter
            />
          </div>

          {error && (
            <div className="fr-alert fr-alert--error fr-mb-4w" role="alert">
              <p>{error}</p>
            </div>
          )}
        </div>
      </section>

      <section className="fr-container-fluid fr-py-4w bg-(--background-alt-blue-france)">
        <div className="fr-container">
          <div className="fr-grid-row fr-grid-row--gutters">
            <DashboardStatCard
              value={nombre(chiffres?.total.valeur)}
              label="Simulations enregistrées"
              variation={chiffres?.total.variation ?? null}
              loading={loading}
              tooltip="Simulations du simulateur public arrivées à un résultat sur la période. Les corrections faites par un agent ou par un demandeur depuis son compte ne sont pas comptées."
            />
            <DashboardStatCard
              value={nombre(chiffres?.eligibles.valeur)}
              label="Simulations éligibles"
              variation={chiffres?.eligibles.variation ?? null}
              loading={loading}
              tooltip="Simulations dont toutes les réponses satisfont les critères du dispositif, selon les règles en vigueur le jour de la simulation."
            />
            <DashboardStatCard
              value={chiffres?.tauxEligibilite == null ? "—" : `${chiffres.tauxEligibilite} %`}
              label="Taux d'éligibilité"
              variation={null}
              loading={loading}
              tooltip="Part des simulations éligibles parmi les simulations enregistrées."
            />
            <DashboardStatCard
              value={partSansCompte === null ? "—" : `${partSansCompte} %`}
              label={`Faites sans compte (${nombre(chiffres?.sansCompte)})`}
              variation={null}
              loading={loading}
              tooltip="Part des simulations faites par un visiteur qui n'était pas connecté à un compte demandeur."
            />
          </div>

          <div className="fr-grid-row fr-grid-row--gutters fr-mt-4w">
            <div className="fr-col-12 fr-col-lg-6">
              <BarresCard
                titre="Motifs d'inéligibilité"
                description="Raison retenue pour chaque simulation non éligible : le premier critère éliminatoire rencontré, dans l'ordre des questions. Les questions suivantes ne sont pas posées. Le détail vient des réponses enregistrées."
                lignes={(stats?.motifs ?? []).map((m) => ({
                  cle: m.raison,
                  label: m.label,
                  nombre: m.nombre,
                  pourcentage: m.pourcentage,
                  details: m.details,
                }))}
                loading={loading}
                vide="Aucune simulation non éligible sur la période."
              />
            </div>
            <div className="fr-col-12 fr-col-lg-6">
              <BarresCard
                titre="Critères cumulés à l'adresse"
                description={
                  cumuls && cumuls.total > 0
                    ? `Type de logement, département et zone d'aléa sont tous connus à l'adresse. Sur ${nombre(cumuls.total)} simulations éliminées par l'un d'eux, ${nombre(cumuls.unSeulCritere)} (${Math.round((cumuls.unSeulCritere / cumuls.total) * 100)} %) ne le sont que par un seul.`
                    : "Type de logement, département et zone d'aléa sont tous connus à l'adresse : part des simulations qui en cumulent plusieurs."
                }
                lignes={cumuls?.lignes ?? []}
                loading={loading}
                vide="Aucune simulation éliminée à l'adresse sur la période."
                note={
                  cumuls && cumuls.indetermines > 0
                    ? `${nombre(cumuls.indetermines)} simulation${cumuls.indetermines > 1 ? "s" : ""} sans département ou sans zone connus, hors de la répartition.`
                    : undefined
                }
              />
            </div>
          </div>

          <div className="fr-mt-4w">
            <EliminationParEtapeTable etapes={stats?.etapesSortie ?? []} loading={loading} />
          </div>

          <div className="fr-mt-4w">
            <EvolutionVerdictsCard evolution={stats?.evolution ?? null} loading={loading} />
          </div>

          <div className="fr-mt-4w">
            <DepartementsSimulationsTable
              departements={stats?.departements ?? []}
              sansDepartement={stats?.sansDepartement ?? 0}
              periodeId={periodeId}
              loading={loading}
            />
          </div>

          {peutVoirCommunes && (
            <div className="fr-mt-4w">
              <CommunesSimulationsTable
                donnees={communes}
                periodeId={periodeId}
                loading={communesLoading}
                erreur={communesErreur}
              />
            </div>
          )}

          <h2 className="fr-h4 fr-mt-6w fr-mb-1v">Réponses par question</h2>
          <p className="fr-text--sm fr-mb-2w text-(--text-mention-grey)">
            Chaque part est rapportée aux simulations qui ont répondu à la question : les dernières questions ne sont
            posées qu&apos;à ceux qui ont passé les précédentes.
          </p>
          <div className="fr-grid-row fr-grid-row--gutters">
            {(stats?.reponses ?? []).map((stat) => (
              <div key={stat.critereId} className="fr-col-12 fr-col-md-6 fr-col-lg-4">
                <RepartitionReponseCard stats={stat} loading={loading} />
              </div>
            ))}
          </div>

          <div className="fr-mt-6w">
            <QualiteCollecteCard enBase={chiffres?.total.valeur ?? null} matomo={matomo} matomoCharge={matomoCharge} />
          </div>
        </div>
      </section>
    </>
  );
}
