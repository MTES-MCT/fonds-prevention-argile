import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { getProspectDetail } from "@/features/backoffice/espace-agent/prospects/services/prospect-detail.service";
import { ROUTES } from "@/features/auth/domain/value-objects/configs/routes.config";
import { formatNomComplet, formatDateShort } from "@/shared/utils";
import { exigerAccesEspaceAgent } from "@/features/backoffice/espace-agent/shared/services/acces-espace-agent.service";
import { STEP_LABELS_NUMBERED } from "@/shared/domain/value-objects/step.enum";
import { InfoDemandeur, InfoLogement, ParcoursDemandeur, AFaire } from "../../shared";
import { PiecesJustificatives } from "@/features/parcours/dossiers-ds/components";
import { getPiecesJustificativesForStep } from "@/features/parcours/dossiers-ds/services/pieces-justificatives.service";
import { Status } from "@/shared/domain/value-objects/status.enum";
import { ActionsRealisees } from "../../shared";
import { VulnerabiliteDossier } from "../../shared/components/VulnerabiliteDossier";
import { SituationParticulier } from "@/shared/domain/value-objects/situation-particulier.enum";
import { ArchivageProspectActions } from "./components/ArchivageProspectActions";
import { CalloutProspectArchive } from "./components/CalloutProspectArchive";
import { CalloutSimulationAEffectuer } from "./components/CalloutSimulationAEffectuer";
import { RenvoyerInvitationButton } from "../../shared";
import { QualificationSection } from "./components/qualification/QualificationSection";
import { qualificationService } from "@/features/backoffice/espace-agent/prospects/services/qualification.service";
import { agentsRepository } from "@/shared/database/repositories/agents.repository";
import { allersVersRepository } from "@/shared/database/repositories/allers-vers.repository";
import type { QualificationDecision } from "@/features/backoffice/espace-agent/prospects/domain/types";
import { estAmoObligatoire } from "@/features/parcours/amo/domain/value-objects/departements-amo";
import type { AccompagnementSouhaite } from "@/shared/domain/value-objects/accompagnement-souhaite.enum";

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ action?: string }>;
}

// Force Next.js à ne pas cacher cette page (mode dynamique)
export const dynamic = "force-dynamic";

/**
 * Page détail d'un prospect (Espace Allers-Vers)
 */
export default async function ProspectDetailPage({ params, searchParams }: PageProps) {
  await exigerAccesEspaceAgent();

  const { id } = await params;
  const { action } = await searchParams;

  // Récupérer les données du prospect
  const result = await getProspectDetail(id);

  if (!result.success || !result.data) {
    notFound();
  }

  // Redirection automatique vers le simulateur quand l'AV vient de créer le
  // dossier en ayant choisi "Faire une simulation d'éligibilité".
  if (action === "simulation" && !result.data.hasSimulation) {
    redirect(ROUTES.backoffice.espaceAgent.editionDonneesSimulation(id));
  }

  const prospect = result.data;
  const estArchive = prospect.situationParticulier === SituationParticulier.ARCHIVE;
  const nomComplet = formatNomComplet(prospect.particulier.prenom, prospect.particulier.nom);

  // Pièces à prévoir pour l'étape courante, tirées de la démarche DN correspondante.
  const piecesJustificatives = await getPiecesJustificativesForStep(prospect.currentStep);

  // Récupérer la dernière qualification
  const latestQualification = await qualificationService.getLatestQualification(prospect.parcoursId);

  // Récupérer les infos agent/structure pour le callout qualification
  let qualificationAgentNom = "";
  let qualificationStructureNom = "";
  if (latestQualification) {
    const agent = latestQualification.agentId ? await agentsRepository.findById(latestQualification.agentId) : null;
    if (agent) {
      qualificationAgentNom = formatNomComplet(agent.givenName, agent.usualName);
      if (agent.allersVersId) {
        const structure = await allersVersRepository.findById(agent.allersVersId);
        qualificationStructureNom = structure?.nom ?? "";
      }
    }
  }

  // Construire les objets pour les composants partagés
  const demandeur = {
    prenom: prospect.particulier.prenom,
    nom: prospect.particulier.nom,
    nomFamille: prospect.particulier.nomFamille,
    email: prospect.particulier.email,
    telephone: prospect.particulier.telephone,
    adresse: prospect.logement.adresse,
    sourceAcquisition: prospect.particulier.sourceAcquisition,
    sourceAcquisitionPrecision: prospect.particulier.sourceAcquisitionPrecision,
  };

  return (
    <>
      <div className="fr-container fr-py-4w">
        {/* Fil d'Ariane */}
        <nav role="navigation" className="fr-breadcrumb" aria-label="vous êtes ici :">
          <button className="fr-breadcrumb__button" aria-expanded="false" aria-controls="breadcrumb-1">
            Voir le fil d&apos;Ariane
          </button>
          <div className="fr-collapse" id="breadcrumb-1">
            <ol className="fr-breadcrumb__list">
              <li>
                <Link className="fr-breadcrumb__link" href={ROUTES.backoffice.espaceAgent.root}>
                  Accueil
                </Link>
              </li>
              <li>
                <Link className="fr-breadcrumb__link" href={ROUTES.backoffice.espaceAgent.prospects}>
                  Nouveau prospect
                </Link>
              </li>
              <li>
                <a className="fr-breadcrumb__link" aria-current="page">
                  {nomComplet}
                </a>
              </li>
            </ol>
          </div>
        </nav>

        {/* Titre de la page */}
        <div className="fr-mb-4w">
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
            <h1 className="fr-h2 fr-mb-2w">{nomComplet}</h1>
            <ArchivageProspectActions
              parcoursId={prospect.parcoursId}
              estArchive={estArchive}
              peutAgir={prospect.peutAgirCommeResponsable}
            />
          </div>
          <div className="fr-badges-group">
            {estArchive ? (
              // Dossier archivé : un seul badge "Archivé". Évite d'afficher
              // "Invitation envoyée" ou autres labels step trompeurs sur un
              // dossier qui n'a pas vocation à progresser.
              <p className="fr-badge fr-badge--error">
                {prospect.archivedAt ? `Archivé le ${formatDateShort(prospect.archivedAt.toISOString())}` : "Archivé"}
              </p>
            ) : (
              <>
                <p className="fr-badge fr-badge--new">
                  Nouveau prospect du {formatDateShort(prospect.createdAt.toISOString())}
                </p>
                <p className="fr-badge">
                  {prospect.hasSimulation
                    ? STEP_LABELS_NUMBERED[prospect.currentStep] || prospect.currentStep
                    : "Simulation à effectuer"}
                </p>
              </>
            )}
          </div>
        </div>

        {/* Section informations */}
        <div className="fr-grid-row fr-grid-row--gutters">
          <div className="fr-col-12 fr-col-md-8">
            {estArchive && (
              <CalloutProspectArchive
                archivedAt={prospect.archivedAt}
                archiveReason={prospect.archiveReason}
                peutDesarchiver={prospect.peutAgirCommeResponsable}
              />
            )}
            {/* Invitation envoyée mais compte pas encore réclamé → renvoi possible. */}
            {!prospect.hasUserClaimed && prospect.invitationSentAt && (
              <RenvoyerInvitationButton parcoursId={prospect.parcoursId} email={prospect.particulier.email} />
            )}
            {!prospect.hasSimulation && (
              <CalloutSimulationAEffectuer parcoursId={prospect.parcoursId} hasUserClaimed={prospect.hasUserClaimed} />
            )}
            <QualificationSection
              parcoursId={prospect.parcoursId}
              amoObligatoire={estAmoObligatoire(prospect.logement.codeDepartement)}
              amosTerritoire={
                prospect.amoInfo.status === "amo_disponibles"
                  ? prospect.amoInfo.amosDisponibles.map(({ id, nom }) => ({ id, nom }))
                  : []
              }
              qualification={
                latestQualification
                  ? {
                      decision: latestQualification.decision as QualificationDecision,
                      actionsRealisees: latestQualification.actionsRealisees,
                      raisonsIneligibilite: latestQualification.raisonsIneligibilite,
                      estMandataireFinancier: latestQualification.estMandataireFinancier,
                      accompagnementSouhaite:
                        latestQualification.accompagnementSouhaite as AccompagnementSouhaite | null,
                      note: latestQualification.note,
                      createdAt: latestQualification.createdAt.toISOString(),
                    }
                  : null
              }
              agentNom={qualificationAgentNom}
              structureNom={qualificationStructureNom}
            />
            <div className="fr-mt-4w">
              <ActionsRealisees parcoursId={prospect.parcoursId} />
            </div>
          </div>
          <div className="fr-col-12 fr-col-md-4">
            <InfoDemandeur
              demandeur={demandeur}
              editSimulationHref={ROUTES.backoffice.espaceAgent.editionDonneesSimulation(prospect.parcoursId)}
            />
          </div>
        </div>
      </div>

      {/* Panneau principal avec fond bleu */}
      <section className="fr-background-alt--blue-france fr-py-4w">
        <div className="fr-container">
          <div className="fr-grid-row fr-grid-row--gutters">
            {/* Colonne gauche */}
            <div className="fr-col-12 fr-col-md-8">
              <div className="fr-mb-4w">
                <InfoLogement
                  logement={prospect.infoLogement}
                  adresse={prospect.logement.adresse}
                  editSimulationHref={ROUTES.backoffice.espaceAgent.editionDonneesSimulation(prospect.parcoursId)}
                  agentEditInfo={prospect.agentEditInfo}
                />
              </div>
              <VulnerabiliteDossier id={prospect.parcoursId} vulnerabilite={prospect.vulnerabilite} />
              <div>
                <PiecesJustificatives
                  pieces={piecesJustificatives}
                  stepLabel={STEP_LABELS_NUMBERED[prospect.currentStep]}
                />
              </div>
            </div>

            {/* Colonne droite */}
            <div className="fr-col-12 fr-col-md-4">
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "2rem",
                }}>
                <ParcoursDemandeur
                  currentStep={prospect.currentStep}
                  currentStatus={Status.TODO}
                  dsStatus={null}
                  dates={{
                    compteCreatedAt: prospect.createdAt,
                    invitationSentAt: prospect.invitationSentAt ?? undefined,
                    invitationAcceptedAt: prospect.invitationAcceptedAt ?? undefined,
                  }}
                  lastUpdatedAt={prospect.updatedAt}
                  creator={prospect.creator}
                />
                <AFaire
                  items={[
                    "Contacter le demandeur",
                    "L'informer et répondre à ses questions",
                    "L'inciter à contacter et choisir un AMO",
                  ]}
                />
              </div>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

/**
 * Génération des métadonnées de la page
 */
export async function generateMetadata({ params }: PageProps) {
  // Rendue à part de la page : sans sa propre garde, le titre livrait le nom du demandeur.
  await exigerAccesEspaceAgent();
  const { id } = await params;
  const result = await getProspectDetail(id);

  if (!result.success || !result.data) {
    return {
      title: "Prospect non trouvé",
    };
  }

  const nomComplet = formatNomComplet(result.data.particulier.prenom, result.data.particulier.nom);

  return {
    title: `Prospect ${nomComplet} | Espace Agent`,
    description: `Détails du prospect ${nomComplet}`,
  };
}

/**
 * Callout dynamique affichant le statut AMO du prospect
 * Désactivé pour le moment, à réactiver si nécessaire (voir avec l'équipe)
 */

// function CalloutInfosProspect({ amoInfo }: { amoInfo: ProspectAmoInfo }) {
//   switch (amoInfo.status) {
//     case "aucun_amo_disponible":
//       return (
//         <div className="fr-callout fr-callout--blue-cumulus">
//           <h3 className="fr-callout__title">Aucun AMO disponible</h3>
//           <p className="fr-callout__text">
//             À ce jour, aucun Assistant à Maîtrise d&apos;Ouvrage n&apos;est disponible dans votre département.
//             N&apos;hésitez pas à contacter les demandeurs pour les informer et les faire patienter.
//           </p>
//         </div>
//       );

//     case "amo_disponibles":
//       return (
//         <div className="fr-callout fr-callout--yellow-moutarde">
//           <h3 className="fr-callout__title">Le demandeur doit contacter un AMO</h3>
//           <p className="fr-callout__text">
//             Le recours à un AMO (Assistant à Maîtrise d&apos;Ouvrage) est obligatoire pour bénéficier du Fonds
//             Prévention Argile. Accompagnez le demandeur afin qu&apos;il contacte et confirme la structure choisie dans
//             les propositions ci-dessous afin de passer à l&apos;étape suivante.
//           </p>
//           <h4 className="fr-h6 fr-mt-3w fr-mb-2w">Liste des AMO locaux certifiés pour le demandeur</h4>
//           <div className="fr-grid-row fr-grid-row--gutters">
//             {amoInfo.amosDisponibles.map((amo) => (
//               <ContactCard
//                 key={amo.id}
//                 id={amo.id}
//                 nom={amo.nom}
//                 emails={amo.emails}
//                 telephone={amo.telephone}
//                 adresse={amo.adresse}
//                 selectable={false}
//               />
//             ))}
//           </div>
//         </div>
//       );
//   }
// }
