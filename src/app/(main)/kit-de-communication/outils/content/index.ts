import { z } from "zod";

import { schemaContenuOutil, type ContenuOutil } from "@/features/kit-communication/domain/contenu-outil";

import bulletin from "./bulletin.json";
import campagne from "./campagne.json";
import panneaupocket from "./panneaupocket.json";
import reseaux from "./reseaux.json";

// Validés au chargement : une faute de frappe dans un fichier de contenu échoue au build, pas en silence à l'écran.
export const CONTENUS_OUTILS: Record<string, ContenuOutil> = z.record(z.string(), schemaContenuOutil).parse({
  panneaupocket,
  reseaux,
  bulletin,
  campagne,
});
