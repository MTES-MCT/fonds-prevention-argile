import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { ImageResponse } from "next/og";

import { OG_HAUTEUR, OG_LARGEUR } from "./site";

export const OG_TAILLE = { width: OG_LARGEUR, height: OG_HAUTEUR };
export const OG_TYPE_CONTENU = "image/png";

export interface OptionsImageOg {
  surtitre?: string;
  titre: string;
  /** Chemin d'une image de `public/`, en PNG ou JPEG : Satori ne lit pas le WebP. */
  illustration?: string;
  /** Photo plein cadre sur le panneau de droite, plutôt qu'un dessin détouré sur fond blanc. */
  pleinCadre?: boolean;
}

const ILLUSTRATION_PAR_DEFAUT = "/images/home/logement-concerne.png";
const BLEU_FRANCE = "#000091";
const BANDEAU = 16;
// Étroit à dessein : le PNG d'une photo pèse vite plus de 300 Ko, seuil usuel de WhatsApp pour afficher l'aperçu.
const PANNEAU_PHOTO = 280;
const TITRE_MAX = 110;

const lireRacine = (chemin: string) => readFile(join(process.cwd(), chemin));

// Lues une fois par processus : ces fichiers ne changent pas entre deux rendus.
const polices = Promise.all([
  lireRacine("src/shared/seo/fonts/Marianne-Regular.woff"),
  lireRacine("src/shared/seo/fonts/Marianne-Bold.woff"),
]);

function tailleTitre(titre: string): number {
  if (titre.length <= 40) return 72;
  if (titre.length <= 70) return 58;
  return 46;
}

function raccourcir(texte: string): string {
  return texte.length <= TITRE_MAX ? texte : `${texte.slice(0, TITRE_MAX - 1).trimEnd()}…`;
}

async function enDataUri(chemin: string): Promise<string> {
  const fichier = await lireRacine(join("public", chemin));
  const type = chemin.endsWith(".png") ? "image/png" : "image/jpeg";
  return `data:${type};base64,${fichier.toString("base64")}`;
}

export async function rendreImageOg({ surtitre, titre, illustration, pleinCadre = false }: OptionsImageOg) {
  const [[regulier, gras], image] = await Promise.all([polices, enDataUri(illustration ?? ILLUSTRATION_PAR_DEFAUT)]);
  const titreAffiche = raccourcir(titre);

  return new ImageResponse(
    <div
      style={{
        width: OG_LARGEUR,
        height: OG_HAUTEUR,
        display: "flex",
        background: "#ffffff",
        fontFamily: "Marianne",
        borderTop: `${BANDEAU}px solid ${BLEU_FRANCE}`,
      }}>
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          flex: 1,
          padding: "48px 24px 48px 64px",
        }}>
        <div style={{ display: "flex", fontSize: 30, fontWeight: 700, color: BLEU_FRANCE }}>
          Fonds Prévention Argile
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          {surtitre ? (
            <div
              style={{
                display: "flex",
                fontSize: 26,
                fontWeight: 700,
                color: "#6a6af4",
                textTransform: "uppercase",
                letterSpacing: 2,
                marginBottom: 20,
              }}>
              {surtitre}
            </div>
          ) : null}
          <div
            style={{
              display: "flex",
              fontSize: tailleTitre(titreAffiche),
              fontWeight: 700,
              color: "#161616",
              lineHeight: 1.15,
            }}>
            {titreAffiche}
          </div>
        </div>
        <div style={{ display: "flex", fontSize: 24, color: "#666666" }}>fonds-prevention-argile.beta.gouv.fr</div>
      </div>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          width: pleinCadre ? PANNEAU_PHOTO : 440,
          paddingRight: pleinCadre ? 0 : 40,
        }}>
        {/* eslint-disable-next-line @next/next/no-img-element -- rendu Satori, hors navigateur */}
        <img
          alt=""
          src={image}
          style={
            pleinCadre
              ? { width: PANNEAU_PHOTO, height: OG_HAUTEUR - BANDEAU, objectFit: "cover" }
              : { width: 400, height: 400, objectFit: "contain" }
          }
        />
      </div>
    </div>,
    {
      ...OG_TAILLE,
      fonts: [
        { name: "Marianne", data: regulier, weight: 400, style: "normal" },
        { name: "Marianne", data: gras, weight: 700, style: "normal" },
      ],
    }
  );
}
