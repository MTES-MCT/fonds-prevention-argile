"use client";

import { useState } from "react";

import contentCommon from "../content/common.json";

interface PartagerPageProps {
  /** Adresse complète de la page, telle qu'elle sera partagée. */
  url: string;
  titre: string;
}

const DUREE_CONFIRMATION_MS = 2000;

export default function PartagerPage({ url, titre }: PartagerPageProps) {
  const { partager } = contentCommon;
  const [copie, setCopie] = useState(false);

  const adresse = encodeURIComponent(url);
  const texte = encodeURIComponent(titre);
  const reseaux = [
    { cle: "facebook", label: partager.facebook, href: `https://www.facebook.com/sharer.php?u=${adresse}` },
    { cle: "twitter-x", label: partager.x, href: `https://twitter.com/intent/tweet?url=${adresse}&text=${texte}` },
    {
      cle: "linkedin",
      label: partager.linkedin,
      href: `https://www.linkedin.com/shareArticle?url=${adresse}&title=${texte}`,
    },
  ];

  const copier = async () => {
    await navigator.clipboard.writeText(url);
    setCopie(true);
    setTimeout(() => setCopie(false), DUREE_CONFIRMATION_MS);
  };

  return (
    <div className="fr-share fr-mt-6w">
      <p className="fr-share__title">{partager.title}</p>
      <ul className="fr-btns-group">
        {reseaux.map((reseau) => (
          <li key={reseau.cle}>
            <a
              className={`fr-btn fr-btn--${reseau.cle}`}
              href={reseau.href}
              target="_blank"
              rel="noopener external"
              title={`${reseau.label} - ${partager.nouvelle_fenetre}`}>
              {reseau.label}
            </a>
          </li>
        ))}
        <li>
          <a
            className="fr-btn fr-btn--mail"
            href={`mailto:?subject=${texte}&body=${adresse}`}
            title={partager.courriel}>
            {partager.courriel}
          </a>
        </li>
        <li>
          <button type="button" className="fr-btn fr-btn--copy" title={partager.copier} onClick={copier}>
            {partager.copier}
          </button>
          <span className="fr-sr-only" aria-live="polite">
            {copie ? partager.copie : ""}
          </span>
        </li>
      </ul>
    </div>
  );
}
