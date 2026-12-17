"use server";

import { getSession, AUTH_METHODS } from "@/features/auth/server";
import { debitActionDepasse } from "@/shared/services/limitation-debit/limitation-debit";
import { simulationAnonymePayloadSchema } from "../domain/value-objects/simulation-anonyme-payload";
import { enregistrerSimulationAnonyme } from "../services/enregistrer-simulation-anonyme.service";

// Endpoint public appelé sans attendre par le simulateur : ne renvoie rien, n'échoue jamais (ADR-0059).
export async function enregistrerSimulationAnonymeAction(payload: unknown): Promise<void> {
  try {
    if (await debitActionDepasse("ecriturePublique")) return;

    const parsed = simulationAnonymePayloadSchema.safeParse(payload);
    if (!parsed.success) {
      // Jamais le contenu de la charge utile : elle porte un revenu.
      console.warn("[enregistrerSimulationAnonymeAction] charge utile invalide, simulation ignorée");
      return;
    }

    // La session ne sert qu'à dire « avec ou sans compte » : aucun identifiant n'est écrit.
    const session = await getSession();
    const connecte = session?.authMethod === AUTH_METHODS.FRANCECONNECT;

    await enregistrerSimulationAnonyme(parsed.data, { connecte });
  } catch (error) {
    console.error(
      "[enregistrerSimulationAnonymeAction] échec de l'enregistrement",
      error instanceof Error ? error.message : error
    );
  }
}
