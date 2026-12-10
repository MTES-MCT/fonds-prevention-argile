import { db } from "@/shared/database/client";
import { parcoursPrevention, users } from "@/shared/database/schema";
import { eq } from "drizzle-orm";
import { verifyProspectTerritoryAccess } from "@/features/auth/permissions/services/agent-scope.service";
import { assertCanActAsResponsable } from "@/features/auth/permissions/services/responsable-permissions.service";
import type { ProspectDetail, ProspectAmoInfo } from "../domain/types";
import type { ActionResult } from "@/shared/types/action-result.types";
import { unstable_rethrow } from "next/navigation";
import { getCurrentUser } from "@/features/auth/services/user.service";
import { UserRole } from "@/shared/domain/value-objects";
import { Step } from "@/shared/domain/value-objects/step.enum";
import { daysSince } from "@/shared/utils/date-diff";
import { parseCoordinatesString } from "@/shared/utils/geo.utils";
import { calculateNiveauRevenuFromRga } from "@/features/simulateur/domain/types/rga-revenus.types";
import { getEffectiveRGAData } from "@/features/parcours/core/services/rga-data.service";
import type { InfoLogement } from "@/features/backoffice/espace-agent/demandes/domain/types";
import type { RGASimulationData } from "@/shared/domain/types/rga-simulation.types";
import { listerAmosDuTerritoire } from "@/features/parcours/amo/services/amo-couverture.service";
import { territoireDuParcours, type TerritoireAmo } from "@/features/parcours/amo/domain/value-objects/couverture-amo";
import { buildAgentEditInfo } from "@/features/backoffice/espace-agent/shared/services/agent-edit-info.service";
import { getParcoursCreator } from "@/features/backoffice/espace-agent/shared/services/parcours-creator.service";
import { buildInfoVulnerabilite } from "@/features/backoffice/espace-agent/shared/services/build-info-vulnerabilite.service";

function buildAdresseComplete(logement: Partial<RGASimulationData["logement"]>): string {
  const parts = [logement.adresse, logement.commune].filter(Boolean);
  if (parts.length === 0) return "Adresse non renseignée";

  // commune est le code postal (ex: "36200"), commune_nom est le nom
  const rue = logement.adresse || "";
  const codePostal = logement.commune || "";
  const ville = logement.commune_nom || "";

  if (rue && codePostal && ville) {
    return `${rue}, ${codePostal} ${ville}`;
  }
  if (rue && ville) {
    return `${rue}, ${ville}`;
  }
  return rue || "Adresse non renseignée";
}

/**
 * AMO proposées pour le territoire du prospect : celles entre lesquelles l'Aller-vers choisit
 * quand il en existe plusieurs. Même source que la liste présentée au demandeur.
 */
async function resolveAmoInfo(territoire: TerritoireAmo | null): Promise<ProspectAmoInfo> {
  const amosDisponibles = territoire ? await listerAmosDuTerritoire(territoire) : [];
  return amosDisponibles.length > 0
    ? { status: "amo_disponibles", amosDisponibles }
    : { status: "aucun_amo_disponible" };
}

/**
 * Récupérer le détail d'un prospect par son ID de parcours
 * Vérifie que l'utilisateur connecté peut voir ce prospect (même territoire)
 */
export async function getProspectDetail(parcoursId: string): Promise<ActionResult<ProspectDetail>> {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return { success: false, error: "Non authentifié" };
    }

    // Contrôle d'accès aligné sur le listing : tout agent du territoire (AMO, AV,
    // hybride) peut consulter le prospect ; les admins ont un accès global.
    const territoryError = await verifyProspectTerritoryAccess(parcoursId, {
      id: user.agentId ?? "",
      role: user.role as UserRole,
      entrepriseAmoId: user.entrepriseAmoId ?? null,
      allersVersId: user.allersVersId ?? null,
    });
    if (territoryError) {
      return { success: false, error: territoryError };
    }

    // Récupérer les données du parcours avec l'utilisateur
    const [result] = await db
      .select({
        parcours: parcoursPrevention,
        user: users,
      })
      .from(parcoursPrevention)
      .innerJoin(users, eq(parcoursPrevention.userId, users.id))
      .where(eq(parcoursPrevention.id, parcoursId))
      .limit(1);

    if (!result) {
      return { success: false, error: "Prospect non trouvé" };
    }

    // Extraire les données de logement
    // Utiliser les données agent si disponibles, sinon les données initiales
    const rgaData = getEffectiveRGAData(result.parcours);
    const logement = rgaData?.logement;

    // Construire l'objet InfoLogement à partir de RGASimulationData
    const coords = parseCoordinatesString(rgaData?.logement?.coordonnees);
    const niveauRevenu = calculateNiveauRevenuFromRga(rgaData);
    const infoLogement: InfoLogement = {
      typeLogement: rgaData?.logement?.type ?? null,
      anneeConstruction: rgaData?.logement?.annee_de_construction || null,
      nombreNiveaux: rgaData?.logement?.niveaux?.toString() || null,
      mitoyen: rgaData?.logement?.mitoyen ?? null,
      assure: rgaData?.rga?.assure ?? null,
      proprietaireOccupant: rgaData?.logement?.proprietaire_occupant ?? null,
      etatMaison: rgaData?.rga?.sinistres || null,
      zoneExposition: rgaData?.logement?.zone_dexposition || null,
      indemnisationPasseeRGA: rgaData?.rga?.indemnise_indemnise_rga ?? null,
      demandeCatnatEnCours: rgaData?.rga?.demande_catnat_en_cours ?? null,
      indemnisationAvantJuillet2025: rgaData?.rga?.indemnise_avant_juillet_2025 ?? null,
      indemnisationAvantJuillet2015: rgaData?.rga?.indemnise_avant_juillet_2015 ?? null,
      montantIndemnisation: rgaData?.rga?.indemnise_montant_indemnite ?? null,
      nombreHabitants: rgaData?.menage?.personnes || null,
      niveauRevenu,
      codeInsee: rgaData?.logement?.commune || null,
      lat: coords?.lat ?? null,
      lon: coords?.lon ?? null,
      rnbId: rgaData?.logement?.rnb || null,
    };

    // Déterminer le statut AMO du prospect
    // USER-first comme l'attribution qui suivra la qualification, et non AGENT-first comme l'affichage.
    const amoInfo = await resolveAmoInfo(territoireDuParcours(result.parcours));

    // Construire les informations de diff agent + résolution agent invitant + vulnérabilité RGA
    // Même garde que les actions d'archivage : la page n'offre que ce qu'elles accepteront.
    const [agentEditInfo, creator, vulnerabilite, gardeResponsable] = await Promise.all([
      buildAgentEditInfo(result.parcours),
      getParcoursCreator(result.parcours.createdByAgentId),
      buildInfoVulnerabilite(result.parcours.vulnerabiliteSimulationId),
      assertCanActAsResponsable(parcoursId, {
        entrepriseAmoId: user.entrepriseAmoId ?? null,
        allersVersId: user.allersVersId ?? null,
      }),
    ]);

    const hasUserClaimed = result.user.fcId !== null && result.user.fcId !== undefined;
    const hasSimulation = result.parcours.rgaSimulationData !== null || result.parcours.rgaSimulationDataAgent !== null;

    // Construire l'objet ProspectDetail
    const prospectDetail: ProspectDetail = {
      parcoursId: result.parcours.id,
      situationParticulier: result.parcours.situationParticulier,
      particulier: {
        prenom: result.user.prenom || "",
        nom: result.user.nom || "",
        nomFamille: result.user.nomFamille,
        email: result.user.email || "",
        telephone: result.user.telephone || null,
        sourceAcquisition: result.user.sourceAcquisition,
        sourceAcquisitionPrecision: result.user.sourceAcquisitionPrecision,
      },
      logement: {
        adresse: logement ? buildAdresseComplete(logement) : "Adresse non renseignée",
        commune: logement?.commune_nom || logement?.commune || "Commune non renseignée",
        codePostal: logement?.commune || "",
        codeDepartement: logement?.code_departement || "",
        codeEpci: logement?.epci || undefined,
      },
      currentStep: result.parcours.currentStep as Step,
      createdAt: result.parcours.createdAt,
      updatedAt: result.parcours.updatedAt,
      daysSinceLastAction: daysSince(result.parcours.updatedAt),
      infoLogement,
      vulnerabilite,
      amoInfo,
      stepsHistory: [], // TODO: implémenter l'historique si nécessaire
      agentEditInfo,
      hasUserClaimed,
      hasSimulation,
      // Pas d'invitation envoyée si le parcours a été archivé direct à la
      // création (sim non éligible → on skip le mail dans creation-dossier).
      invitationSentAt:
        result.parcours.createdByAgentId && !result.parcours.archivedAt ? result.parcours.createdAt : null,
      invitationAcceptedAt: result.user.claimedAt,
      creator,
      archivedAt: result.parcours.archivedAt,
      archiveReason: result.parcours.archiveReason,
      peutAgirCommeResponsable: gardeResponsable.ok,
    };

    return { success: true, data: prospectDetail };
  } catch (error) {
    // Ne jamais masquer un signal Next (usage dynamique, redirect) derrière un ActionResult en échec.
    unstable_rethrow(error);
    console.error("Erreur getProspectDetail:", error);
    return {
      success: false,
      error: "Erreur lors de la récupération du prospect",
    };
  }
}
