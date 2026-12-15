import { z } from "zod";

import { schemaContenuOutil, type ContenuOutil } from "@/features/kit-communication/domain/contenu-outil";

import affiche from "./affiche.json";
import article from "./article.json";
import banniere from "./banniere.json";
import bulletin from "./bulletin.json";
import campagne from "./campagne.json";
import integrer from "./integrer.json";
import langage from "./langage.json";
import panneaupocket from "./panneaupocket.json";
import presentation from "./presentation.json";
import qrcode from "./qrcode.json";
import reseaux from "./reseaux.json";
import reunion from "./reunion.json";
import temoignages from "./temoignages.json";
import videos from "./videos.json";
import webinaire from "./webinaire.json";

// Validés au chargement : une faute de frappe dans un fichier de contenu échoue au build, pas en silence à l'écran.
export const CONTENUS_OUTILS: Record<string, ContenuOutil> = z.record(z.string(), schemaContenuOutil).parse({
  panneaupocket,
  reseaux,
  bulletin,
  article,
  campagne,
  affiche,
  banniere,
  qrcode,
  videos,
  integrer,
  reunion,
  presentation,
  webinaire,
  langage,
  temoignages,
});
