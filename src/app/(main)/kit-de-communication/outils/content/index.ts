import type { ContenuOutil } from "@/features/kit-communication/components/PageOutil";

import bulletin from "./bulletin.json";
import campagne from "./campagne.json";
import panneaupocket from "./panneaupocket.json";
import reseaux from "./reseaux.json";

/** Contenu des outils dont la page est livrée, par identifiant. */
export const CONTENUS_OUTILS: Record<string, ContenuOutil> = { panneaupocket, reseaux, bulletin, campagne };
