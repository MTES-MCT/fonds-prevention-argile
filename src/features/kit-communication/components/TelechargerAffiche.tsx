"use client";

import { useState, type MouseEvent } from "react";

import type { BandeauAffiche } from "../domain/bandeau-affiche";

interface TelechargerAfficheProps {
  /** PDF déposé, au bandeau vide : ce que reçoit un navigateur sans JavaScript, et le repli en cas d'échec. */
  pdfSansBandeau: string;
  fond: string;
  bandeau: BandeauAffiche;
  nomFichier: string;
  titrePdf: string;
  libelles: { telecharger: string; preparation: string; erreur: string; sansBandeau: string };
}

function enregistrer(blob: Blob, nomFichier: string) {
  const url = URL.createObjectURL(blob);
  const lien = document.createElement("a");
  lien.href = url;
  lien.download = nomFichier;
  lien.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const absolue = (chemin: string) => new URL(chemin, window.location.origin).href;

/** Compose au clic l'affiche générique avec le bandeau de la structure du territoire, puis la télécharge. */
export function TelechargerAffiche({
  pdfSansBandeau,
  fond,
  bandeau,
  nomFichier,
  titrePdf,
  libelles,
}: TelechargerAfficheProps) {
  const [etat, setEtat] = useState<"repos" | "preparation" | "erreur">("repos");

  const telecharger = async (evenement: MouseEvent<HTMLAnchorElement>) => {
    evenement.preventDefault();
    if (etat === "preparation") return;
    setEtat("preparation");

    try {
      // Chargé au clic : le rendu PDF pèse plus lourd que le reste de la page.
      const { genererAffichePdf } = await import("./affiche-pdf/generer-affiche-pdf");
      const blob = await genererAffichePdf({
        fond: absolue(fond),
        bandeau: { ...bandeau, logo: bandeau.logo && { ...bandeau.logo, url: absolue(bandeau.logo.url) } },
        titre: titrePdf,
      });
      enregistrer(blob, nomFichier);
      setEtat("repos");
    } catch (erreur) {
      console.error("[kit] affiche PDF non générée", erreur);
      setEtat("erreur");
    }
  };

  return (
    <>
      <a
        className="fr-btn fr-btn--secondary fr-btn--icon-left fr-icon-file-pdf-line fr-mt-3w"
        aria-busy={etat === "preparation"}
        download={nomFichier}
        href={pdfSansBandeau}
        onClick={telecharger}>
        <span aria-live="polite">{etat === "preparation" ? libelles.preparation : libelles.telecharger}</span>
      </a>
      {etat === "erreur" && (
        <p className="fr-error-text" role="alert">
          {libelles.erreur}{" "}
          <a download={nomFichier} href={pdfSansBandeau}>
            {libelles.sansBandeau}
          </a>
        </p>
      )}
    </>
  );
}
