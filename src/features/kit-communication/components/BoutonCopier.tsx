"use client";

import { useState } from "react";

interface BoutonCopierProps {
  /** Élément dont le texte est copié, tel qu'il s'affiche. */
  cibleId: string;
  label: string;
  labelCopie: string;
}

const DUREE_CONFIRMATION_MS = 2000;

export function BoutonCopier({ cibleId, label, labelCopie }: BoutonCopierProps) {
  const [copie, setCopie] = useState(false);

  const copier = async () => {
    const texte = document.getElementById(cibleId)?.innerText;
    if (!texte) return;
    await navigator.clipboard.writeText(texte);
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
