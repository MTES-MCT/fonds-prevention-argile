"use client";

import { useState } from "react";

import { KIT_WEBINAIRE_URL } from "../domain/kit-routes";

export interface TextesBandeauWebinaire {
  title: string;
  text: string;
  lien_label: string;
  fermer: string;
}

export function BandeauWebinaire({ textes }: { textes: TextesBandeauWebinaire }) {
  const [masque, setMasque] = useState(false);

  if (masque) return null;

  return (
    <div className="fr-notice fr-notice--info">
      <div className="fr-container">
        <div className="fr-notice__body">
          <p>
            <span className="fr-notice__title">{textes.title}</span>{" "}
            <span className="fr-notice__desc">{textes.text}</span>{" "}
            <a
              className="fr-notice__link"
              href={KIT_WEBINAIRE_URL}
              target="_blank"
              rel="noopener noreferrer"
              title={`${textes.lien_label} – nouvelle fenêtre`}>
              {textes.lien_label}
            </a>
          </p>
          <button type="button" className="fr-btn--close fr-btn" title={textes.fermer} onClick={() => setMasque(true)}>
            {textes.fermer}
          </button>
        </div>
      </div>
    </div>
  );
}
