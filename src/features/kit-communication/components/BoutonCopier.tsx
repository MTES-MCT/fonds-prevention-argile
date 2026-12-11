"use client";

import { useState } from "react";

import { htmlDepuisElement } from "./copie-html";

interface BoutonCopierProps {
  /** Élément dont le texte est copié, tel qu'il s'affiche. */
  cibleId: string;
  label: string;
  labelCopie: string;
}

const DUREE_CONFIRMATION_MS = 2000;

/** Texte brut et HTML ensemble : chaque application colle la version qu'elle sait lire, liens compris. */
async function copierTexteEtHtml(texte: string, html: string): Promise<void> {
  if (typeof ClipboardItem !== "undefined" && navigator.clipboard.write) {
    try {
      await navigator.clipboard.write([
        new ClipboardItem({
          "text/plain": new Blob([texte], { type: "text/plain" }),
          "text/html": new Blob([html], { type: "text/html" }),
        }),
      ]);
      return;
    } catch {
      // Navigateur qui refuse le HTML : le texte brut reste copiable.
    }
  }
  await navigator.clipboard.writeText(texte);
}

export function BoutonCopier({ cibleId, label, labelCopie }: BoutonCopierProps) {
  const [copie, setCopie] = useState(false);

  const copier = async () => {
    const cible = document.getElementById(cibleId);
    if (!cible?.innerText) return;
    await copierTexteEtHtml(cible.innerText, htmlDepuisElement(cible, window.location.origin));
    setCopie(true);
    setTimeout(() => setCopie(false), DUREE_CONFIRMATION_MS);
  };

  return (
    <button
      type="button"
      className={`fr-btn fr-btn--secondary fr-btn--icon-left ${copie ? "fr-icon-check-line" : "fr-icon-clipboard-line"}`}
      onClick={copier}>
      <span aria-live="polite">{copie ? labelCopie : label}</span>
    </button>
  );
}
